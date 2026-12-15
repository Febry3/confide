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

  return (
    <main
      data-ready={hydrated ? "true" : "false"}
      style={{ maxWidth: 1080, margin: "0 auto", padding: "32px 24px 80px" }}
    >
      <header style={{ marginBottom: 20 }}>
        <p className="muted" style={{ margin: 0, letterSpacing: "0.08em", textTransform: "uppercase" }}>
          Contractor Claim Portal · Stellar Testnet
        </p>
        <h1 style={{ margin: "6px 0" }}>Private ZK Payout Claim</h1>
        <p className="muted" style={{ margin: 0 }}>
          No Freighter or seed phrase required. Your claim secret stays in this browser.
        </p>
      </header>

      {tokenError ? (
        <section className="card" role="alert">
          <h2 style={{ marginTop: 0 }}>Invalid Claim Link</h2>
          <p className="error-text">Invalid claim link: {tokenError}</p>
          <p className="muted">
            Ask your employer for a fresh private claim link. Claim links cannot be recovered from the chain.
          </p>
        </section>
      ) : null}

      {credential ? (
        <section className="card" aria-labelledby="claim-summary-heading">
          <h2 id="claim-summary-heading" style={{ marginTop: 0, fontSize: 18 }}>
            1. Verified Claim Summary
          </h2>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <p style={{ margin: "4px 0", fontSize: 24 }}>
                <strong>{amountUsdc} USDC</strong>
              </p>
              <p style={{ margin: "4px 0" }}>
                Recipient: <strong>{credential.recipientLabel}</strong> · Invoice{" "}
                <span className="mono">{credential.invoiceId}</span>
              </p>
              <p style={{ margin: "4px 0" }}>
                Batch reference: <span className="mono">{credential.batchId}</span>
              </p>
              <p style={{ margin: "4px 0" }}>
                Merkle Root: <span className="mono">{credential.merkleRoot}</span>
              </p>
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
          {batchError ? (
            <p className="error-text" role="alert">
              {batchError}
            </p>
          ) : null}
          {batch ? (
            <p className="muted" style={{ marginBottom: 0 }}>
              Escrow funded total: {batch.totalUsdc} USDC · Verifier{" "}
              <span className="mono">{batch.verifierContractId}</span>
            </p>
          ) : null}
        </section>
      ) : null}

      {credential && batch ? (
        <section className="card" aria-labelledby="passkey-heading">
          <h2 id="passkey-heading" style={{ marginTop: 0, fontSize: 18 }}>
            2. Passkey Smart Wallet
          </h2>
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
            ) : null}
          </div>
          {wallet ? (
            <p style={{ marginBottom: 0 }}>
              Fresh Passkey Smart Wallet:{" "}
              <span className="mono" data-testid="passkey-wallet-address">
                {wallet.address}
              </span>
            </p>
          ) : (
            <p className="muted" style={{ marginBottom: 0 }}>
              Use Face ID / Touch ID / Windows Hello via Stellar Passkey Kit to provision a fresh C… smart account.
            </p>
          )}
          {passkeyError ? (
            <p className="error-text" role="alert">
              {passkeyError}
            </p>
          ) : null}
        </section>
      ) : null}

      {credential && batch ? (
        <section className="card" aria-labelledby="proof-heading">
          <h2 id="proof-heading" style={{ marginTop: 0, fontSize: 18 }}>
            3. Generate ZK Proof &amp; Claim
          </h2>
          <div className="row">
            <button className="btn" onClick={handleGenerateProofAndClaim} disabled={!canClaim}>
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
          {claimError ? (
            <p className={alreadySpent ? "warning-text" : "error-text"} role="alert">
              {claimError}
            </p>
          ) : null}
          {claimResult ? (
            <div className="card" style={{ marginTop: 14, background: "#0e1b2c" }}>
              <h3 style={{ marginTop: 0, fontSize: 16 }}>Private Payout Confirmed</h3>
              <p style={{ margin: "4px 0" }}>
                <strong>{claimResult.amountUsdc} USDC</strong> released to{" "}
                <span className="mono">{claimResult.recipientAddress}</span>
              </p>
              <p style={{ margin: "4px 0" }}>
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
        <section className="card" aria-labelledby="inspector-heading">
          <h2 id="inspector-heading" style={{ marginTop: 0, fontSize: 18 }}>
            ZK Proof Inspector
          </h2>
          <p className="muted">
            Generated locally in this browser (256-byte BN254 Groth16 proof). The claim secret is never transmitted.
          </p>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <p style={{ margin: "4px 0" }}>
                <strong>Status:</strong>{" "}
                {stage === "claimed"
                  ? "Verified on-chain · USDC release triggered"
                  : stage === "already_claimed"
                    ? "Already claimed — nullifier already spent"
                    : stage === "error"
                      ? `Rejected — ${claimError ?? "verification failed"}`
                      : "Proof generated · submitting to Soroban verifier…"}
              </p>
              <p style={{ margin: "4px 0" }}>
                <strong>merkleRoot:</strong> <span className="mono">{proofBundle.publicSignals[0]}</span>
              </p>
              <p style={{ margin: "4px 0" }}>
                <strong>nullifierHash:</strong>{" "}
                <span className="mono" data-testid="inspector-nullifier">
                  {proofBundle.nullifierHash}
                </span>
              </p>
              <p style={{ margin: "4px 0" }}>
                <strong>recipientAddress (public input field):</strong>{" "}
                <span className="mono">{proofBundle.publicSignals[2]}</span>
              </p>
              <p style={{ margin: "4px 0" }}>
                <strong>recipientAddress (Passkey wallet):</strong>{" "}
                <span className="mono">{wallet.address}</span>
              </p>
              <p style={{ margin: "4px 0" }}>
                <strong>amountUsdc (stroops):</strong>{" "}
                <span className="mono" data-testid="inspector-amount">
                  {proofBundle.publicSignals[3]}
                </span>
              </p>
              <p style={{ margin: "4px 0" }}>
                <strong>Proof size:</strong> 256 bytes
              </p>
            </div>
          </div>
          <h3 style={{ fontSize: 14 }}>Proof payload (Groth16 JSON)</h3>
          <pre
            aria-label="Groth16 proof payload"
            className="mono"
            style={{
              background: "#0b1020",
              border: "1px solid #263356",
              borderRadius: 8,
              padding: 12,
              overflow: "auto",
              maxHeight: 320,
            }}
          >
            {JSON.stringify(proofBundle.proof, null, 2)}
          </pre>
          <h3 style={{ fontSize: 14 }}>256-byte Soroban proof hex</h3>
          <pre
            aria-label="Serialized 256-byte proof"
            className="mono"
            style={{
              background: "#0b1020",
              border: "1px solid #263356",
              borderRadius: 8,
              padding: 12,
              overflow: "auto",
            }}
          >
            {proofHex}
          </pre>
        </section>
      ) : null}
    </main>
  );
}
