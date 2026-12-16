"use client";

import { useEffect, useMemo, useState } from "react";
import { ClaimCredentialError, parseClaimCredential } from "@payroll/zk-compliance/claim";
import type { ClaimCredential } from "@payroll/zk-compliance/claim";
import { computeNullifierHash } from "@payroll/zk-compliance/merkle";
import { generateClaimProof, serializeProofHex } from "@payroll/zk-compliance/proof";
import type { ClaimProofBundle } from "@payroll/zk-compliance/proof";
import { BatchDetailResponseSchema } from "@/lib/batches/schema";
import type { BatchDetailResponse } from "@/lib/batches/schema";
import { ClaimSubmitResponseSchema, ClaimStatusResponseSchema } from "@/lib/claims/schema";
import type { ClaimSubmitResponse } from "@/lib/claims/schema";
import { getPasskeyAdapter } from "@/lib/claim/passkey-adapter";
import type { PasskeyWallet } from "@/lib/claim/passkey-adapter";
import { formatStroops } from "@/lib/fx/math";

type ClaimStage = "idle" | "proving" | "submitting" | "claimed" | "already_claimed" | "error";

export default function ClaimPortal({ token }: { token: string }) {
  const [hydrated, setHydrated] = useState(false);
  const [credential, setCredential] = useState<ClaimCredential | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [batch, setBatch] = useState<BatchDetailResponse | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [wallet, setWallet] = useState<PasskeyWallet | null>(null);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [passkeyError, setPasskeyError] = useState<string | null>(null);
  const [stage, setStage] = useState<ClaimStage>("idle");
  const [proofBundle, setProofBundle] = useState<ClaimProofBundle | null>(null);
  const [claimResult, setClaimResult] = useState<ClaimSubmitResponse | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [alreadyClaimed, setAlreadyClaimed] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    try {
      const parsed = parseClaimCredential(token);
      setCredential(parsed);
      setTokenError(null);
    } catch (error) {
      setCredential(null);
      setTokenError(
        error instanceof ClaimCredentialError ? error.message : "Invalid or malformed claim link",
      );
      return;
    }
  }, [token]);

  useEffect(() => {
    if (!credential) return;
    let cancelled = false;
    async function loadBatch() {
      try {
        const response = await fetch(`/api/batches/${encodeURIComponent(credential?.batchId ?? "")}`);
        if (!response.ok) {
          setBatchError(`Batch reference not found (HTTP ${response.status})`);
          return;
        }
        const payload: unknown = await response.json();
        const parsed = BatchDetailResponseSchema.safeParse(payload);
        if (!parsed.success) {
          setBatchError("Batch metadata failed validation");
          return;
        }
        if (cancelled) return;
        const expectedRoot = BigInt(`0x${parsed.data.merkleRootHex}`).toString();
        if (expectedRoot !== credential?.merkleRoot) {
          setBatchError("Claim credential Merkle root does not match the committed batch root");
          return;
        }
        setBatch(parsed.data);
      } catch (error) {
        if (!cancelled) {
          setBatchError(error instanceof Error ? error.message : "Could not load batch reference");
        }
      }
    }
    void loadBatch();
    return () => {
      cancelled = true;
    };
  }, [credential]);

  useEffect(() => {
    if (!credential) return;
    let cancelled = false;
    async function checkUsed() {
      try {
        const nullifier = computeNullifierHash(credential?.secret ?? "0", credential?.batchIdField ?? "0");
        const nullifierHex = nullifier.toString(16).padStart(64, "0");
        const response = await fetch(
          `/api/claims/status?batchId=${encodeURIComponent(credential?.batchId ?? "")}&nullifierHex=${nullifierHex}`,
        );
        if (!response.ok) return;
        const parsed = ClaimStatusResponseSchema.safeParse(await response.json());
        if (!cancelled && parsed.success && parsed.data.used) {
          setAlreadyClaimed(true);
        }
      } catch {
        // Status pre-check is advisory; submission remains authoritative.
      }
    }
    void checkUsed();
    return () => {
      cancelled = true;
    };
  }, [credential]);

  const amountUsdc = useMemo(() => {
    if (!credential) return "";
    try {
      return formatStroops(BigInt(credential.amountUsdcStroops));
    } catch {
      return credential.amountUsdcStroops;
    }
  }, [credential]);

  const proofHex = useMemo(() => {
    if (!proofBundle) return "";
    try {
      return serializeProofHex(proofBundle.proof);
    } catch {
      return "";
    }
  }, [proofBundle]);

  const alreadySpent = alreadyClaimed || stage === "already_claimed";

  async function handlePasskey() {
    if (!credential) return;
    setPasskeyLoading(true);
    setPasskeyError(null);
    try {
      const adapter = await getPasskeyAdapter();
      const connected = await adapter.connectOrCreate({
        appName: "Confidential B2B Payroll",
        userName: `${credential.invoiceId}@payroll.local`,
        claimId: credential.invoiceId,
      });
      setWallet(connected);
    } catch (error) {
      setPasskeyError(error instanceof Error ? error.message : "Passkey authentication failed");
    } finally {
      setPasskeyLoading(false);
    }
  }

  async function handleGenerateProofAndClaim() {
    if (!credential || !wallet || !batch) return;
    setClaimError(null);
    setStage("proving");
    try {
      const bundle = await generateClaimProof({
        credential,
        recipientAddress: wallet.address,
        artifacts: {
          wasm: "/api/zk/artifacts/wasm",
          zkey: "/api/zk/artifacts/zkey",
        },
      });
      setProofBundle(bundle);
      setStage("submitting");
      const response = await fetch("/api/claims/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          batchId: credential.batchId,
          recipientAddress: wallet.address,
          proof: bundle.proof,
          publicSignals: bundle.publicSignals,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const code =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "code" in payload.error &&
          typeof payload.error.code === "string"
            ? payload.error.code
            : "CLAIM_FAILED";
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "message" in payload.error &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : `Claim failed with HTTP ${response.status}`;
        if (code === "ALREADY_CLAIMED") {
          setAlreadyClaimed(true);
          setStage("already_claimed");
          setClaimError("Already claimed — this nullifier has already been spent");
          return;
        }
        setClaimError(message);
        setStage("error");
        return;
      }
      const parsed = ClaimSubmitResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setClaimError("Claim response failed schema validation");
        setStage("error");
        return;
      }
      setClaimResult(parsed.data);
      setStage("claimed");
    } catch (error) {
      setClaimError(error instanceof Error ? error.message : "Proof generation or claim failed");
      setStage("error");
    }
  }

  const busy = stage === "proving" || stage === "submitting";
  const canClaim =
    Boolean(credential) &&
    Boolean(batch) &&
    Boolean(wallet) &&
    !busy &&
    !alreadySpent &&
    stage !== "claimed";

  const stepSummaryState = tokenError
    ? "idle"
    : batch
      ? "done"
      : "active";
  const stepPasskeyState = wallet ? "done" : credential && batch ? "active" : "idle";
  const stepProofState =
    stage === "claimed" ? "done" : stage === "proving" || stage === "submitting" ? "active" : "idle";

  return (
    <main data-ready={hydrated ? "true" : "false"} className="claim-shell">
      <div className="claim-top">
        <div>
          <p className="eyebrow">Contractor claim portal · Stellar Testnet</p>
          <h1 className="dashboard-title">Private ZK Payout Claim</h1>
          <p className="dashboard-sub">
            No Freighter or seed phrase required. Your claim secret stays in this browser and never
            touches a server or the chain.
          </p>
          <div className="claim-progress" aria-label="Claim progress">
            <span className={`claim-step-pill ${stepSummaryState}`}>01 Claim summary</span>
            <span className={`claim-step-pill ${stepPasskeyState}`}>02 Passkey wallet</span>
            <span className={`claim-step-pill ${stepProofState}`}>03 ZK proof &amp; payout</span>
          </div>
        </div>
        <div className="dashboard-chips">
          <span className="chip">Groth16 · BN254</span>
          <span className="chip">Client-side proving</span>
          <span className="chip chip-accent">Nullifier anti-replay</span>
        </div>
      </div>

      {tokenError ? (
        <section className="card claim-error-card" role="alert">
          <p className="eyebrow" style={{ color: "var(--red)" }}>
            Invalid credential
          </p>
          <h2 style={{ margin: "8px 0 8px", fontSize: 22 }}>Invalid Claim Link</h2>
          <p className="error-text">Invalid claim link: {tokenError}</p>
          <p className="muted" style={{ marginBottom: 0 }}>
            Ask your employer for a fresh private claim link. Claim links cannot be recovered from the
            chain.
          </p>
        </section>
      ) : null}

      {credential ? (
        <section className="card step-card" aria-labelledby="claim-summary-heading">
          <div className="section-head">
            <div className="section-head-left">
              <span className="step-index">01</span>
              <div>
                <h2 id="claim-summary-heading">Verified Claim Summary</h2>
                <p className="step-desc">
                  The claim credential is validated locally against the committed batch Merkle root.
                </p>
              </div>
            </div>
            <div>
              {alreadySpent ? (
                <span className="badge badge-error" role="status">
                  Already claimed
                </span>
              ) : batch ? (
                <span className="badge badge-ok" role="status">
                  Committed batch verified · KYC flag = 1
                </span>
              ) : (
                <span className="badge badge-warning">Loading batch commitment…</span>
              )}
            </div>
          </div>
          <div className="claim-hero">
            <div className="claim-amount-block">
              <span className="claim-amount-label">Payout amount</span>
              <div className="claim-amount-value">{amountUsdc} USDC</div>
              <div className="muted" style={{ marginTop: 9 }}>
                Exact on-chain amount bound into the Groth16 proof public inputs.
              </div>
            </div>
            <div className="claim-meta-list">
              <div className="claim-meta-row">
                <span className="claim-meta-key">Recipient</span>
                <span className="claim-meta-val cell-primary">{credential.recipientLabel}</span>
              </div>
              <div className="claim-meta-row">
                <span className="claim-meta-key">Invoice</span>
                <span className="claim-meta-val mono">{credential.invoiceId}</span>
              </div>
              <div className="claim-meta-row">
                <span className="claim-meta-key">Batch reference:</span>
                <span className="claim-meta-val mono">{credential.batchId}</span>
              </div>
              <div className="claim-meta-row">
                <span className="claim-meta-key">Merkle Root</span>
                <span className="claim-meta-val mono">{credential.merkleRoot}</span>
              </div>
            </div>
          </div>
          {batchError ? (
            <p className="error-text alert alert-error" role="alert">
              {batchError}
            </p>
          ) : null}
          {batch ? (
            <p className="muted" style={{ margin: "14px 0 0" }}>
              Escrow funded total: {batch.totalUsdc} USDC · Verifier{" "}
              <span className="mono">{batch.verifierContractId}</span>
            </p>
          ) : null}
        </section>
      ) : null}

      {credential && batch ? (
        <section className="card step-card" aria-labelledby="passkey-heading">
          <div className="section-head">
            <div className="section-head-left">
              <span className="step-index">02</span>
              <div>
                <h2 id="passkey-heading">Passkey Smart Wallet</h2>
                <p className="step-desc">
                  Register or sign in with device biometrics via Stellar Passkey Kit to provision a fresh
                  C… smart account.
                </p>
              </div>
            </div>
          </div>
          <div className="passkey-box">
            <div>
              <div className="row">
                <button
                  className="btn"
                  onClick={handlePasskey}
                  disabled={passkeyLoading || Boolean(wallet) || alreadySpent}
                >
                  {passkeyLoading
                    ? "Authenticating with Passkey…"
                    : wallet
                      ? "Passkey Connected"
                      : "Sign in with Passkey"}
                </button>
                {wallet ? (
                  <span className="badge badge-ok" role="status">
                    {wallet.label} provisioned
                  </span>
                ) : (
                  <span className="badge">WebAuthn · no seed phrase</span>
                )}
              </div>
              {wallet ? (
                <p className="passkey-address">
                  Fresh Passkey Smart Wallet:{" "}
                  <span data-testid="passkey-wallet-address">{wallet.address}</span>
                </p>
              ) : (
                <p className="muted" style={{ marginBottom: 0 }}>
                  Face ID / Touch ID / Windows Hello — no browser extension or seed backup.
                </p>
              )}
            </div>
          </div>
          {passkeyError ? (
            <p className="error-text alert alert-error" role="alert">
              {passkeyError}
            </p>
          ) : null}
        </section>
      ) : null}

      {credential && batch ? (
        <section className="card step-card" aria-labelledby="proof-heading">
          <div className="section-head">
            <div className="section-head-left">
              <span className="step-index">03</span>
              <div>
                <h2 id="proof-heading">Generate ZK Proof &amp; Claim</h2>
                <p className="step-desc">
                  Your browser proves Merkle membership, KYC flag = 1 and nullifier derivation without
                  revealing the secret.
                </p>
              </div>
            </div>
          </div>
          <div className="passkey-box">
            <div>
              <div className="row">
                <button className="btn btn-accent" onClick={handleGenerateProofAndClaim} disabled={!canClaim}>
                  {stage === "proving"
                    ? "Generating Groth16 proof locally…"
                    : stage === "submitting"
                      ? "Submitting proof on-chain…"
                      : alreadySpent
                        ? "Already claimed"
                        : "Generate ZK Proof & Claim"}
                </button>
                {stage === "claimed" ? (
                  <span className="badge badge-ok" role="status">
                    Payout complete
                  </span>
                ) : null}
                {alreadySpent ? (
                  <span className="badge badge-error" role="alert">
                    Already claimed
                  </span>
                ) : null}
              </div>
              <p className="muted" style={{ margin: "10px 0 0" }}>
                Public inputs bound into the proof: merkleRoot, nullifierHash, recipientAddress, exact
                amountUsdc.
              </p>
            </div>
          </div>
          {claimError ? (
            <p className={alreadySpent ? "warning-text alert alert-warning" : "error-text alert alert-error"} role="alert">
              {claimError}
            </p>
          ) : null}
          {claimResult ? (
            <div className="payout-card">
              <h3>Private Payout Confirmed</h3>
              <p>
                <strong>{claimResult.amountUsdc} USDC</strong> released to{" "}
                <span className="mono">{claimResult.recipientAddress}</span>
              </p>
              <p>
                Payout transaction: <span className="mono">{claimResult.payoutTxHash}</span>
              </p>
              <a href={claimResult.payoutExplorerUrl} target="_blank" rel="noreferrer">
                View payout on Stellar Explorer
              </a>
            </div>
          ) : null}
        </section>
      ) : null}

      {proofBundle && credential && wallet ? (
        <section className="card step-card" aria-labelledby="inspector-heading">
          <div className="section-head">
            <div className="section-head-left">
              <span className="step-index">04</span>
              <div>
                <h2 id="inspector-heading">ZK Proof Inspector</h2>
                <p className="step-desc">
                  Generated locally in this browser (256-byte BN254 Groth16 proof). The claim secret is
                  never transmitted.
                </p>
              </div>
            </div>
            {stage === "claimed" ? (
              <span className="badge badge-ok">Verified on-chain</span>
            ) : stage === "error" || stage === "already_claimed" ? (
              <span className="badge badge-error">Rejected</span>
            ) : (
              <span className="badge badge-warning">Submitting proof</span>
            )}
          </div>
          <div className="inspector-grid">
            <div className="inspector-panel">
              <h3 className="inspector-title">Public inputs &amp; status</h3>
              <div className="status-panel">
                <div className="status-row">
                  <span className="status-key">Status</span>
                  <span className="status-val">
                    {stage === "claimed"
                      ? "Verified on-chain · USDC release triggered"
                      : stage === "already_claimed"
                        ? "Already claimed — nullifier already spent"
                        : stage === "error"
                          ? `Rejected — ${claimError ?? "verification failed"}`
                          : "Proof generated · submitting to Soroban verifier…"}
                  </span>
                </div>
                <div className="status-row">
                  <span className="status-key">merkleRoot</span>
                  <span className="status-val mono">{proofBundle.publicSignals[0]}</span>
                </div>
                <div className="status-row">
                  <span className="status-key">nullifierHash</span>
                  <span className="status-val mono">
                    <span data-testid="inspector-nullifier">{proofBundle.nullifierHash}</span>
                  </span>
                </div>
                <div className="status-row">
                  <span className="status-key">recipient field</span>
                  <span className="status-val mono">{proofBundle.publicSignals[2]}</span>
                </div>
                <div className="status-row">
                  <span className="status-key">Passkey wallet</span>
                  <span className="status-val mono">{wallet.address}</span>
                </div>
                <div className="status-row">
                  <span className="status-key">amountUsdc</span>
                  <span className="status-val mono">
                    <span data-testid="inspector-amount">{proofBundle.publicSignals[3]}</span>
                  </span>
                </div>
                <div className="status-row">
                  <span className="status-key">Proof size</span>
                  <span className="status-val">256 bytes</span>
                </div>
              </div>
            </div>
            <div className="inspector-panel">
              <h3 className="inspector-title">Proof payload (Groth16 JSON)</h3>
              <pre aria-label="Groth16 proof payload" className="proof-pre">
                {JSON.stringify(proofBundle.proof, null, 2)}
              </pre>
              <h3 className="inspector-title" style={{ marginTop: 12 }}>
                256-byte Soroban proof hex
              </h3>
              <pre aria-label="Serialized 256-byte proof" className="proof-hex-pre">
                {proofHex}
              </pre>
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
