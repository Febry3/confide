"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ShieldCheck, Wallet } from "lucide-react";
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
import { connectFreighterWallet } from "@/lib/claim/freighter-adapter";
import { appendLocalPayout } from "@/lib/my-payouts/storage";
import { formatStroops } from "@/lib/fx/math";
import { formatUsdFromStroops } from "@/lib/design-system/format";
import { ui } from "@/lib/ui";

type ClaimStage = "idle" | "proving" | "submitting" | "claimed" | "already_claimed" | "error";

const stepPillBase =
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.05em]";
const stepPillIdle = `${stepPillBase} border-white/[0.08] bg-white/[0.025] text-dim`;
const stepPillActive = `${stepPillBase} border-white/15 bg-white/5 text-ink`;
const stepPillDone = `${stepPillBase} border-acid/25 bg-acid/[0.07] text-acid`;

export default function ClaimPortal({ token }: { token: string }) {
  const [hydrated, setHydrated] = useState(false);
  const [credential, setCredential] = useState<ClaimCredential | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [batch, setBatch] = useState<BatchDetailResponse | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [wallet, setWallet] = useState<PasskeyWallet | null>(null);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [freighterLoading, setFreighterLoading] = useState(false);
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

  async function handleFreighter() {
    if (!credential) return;
    setFreighterLoading(true);
    setPasskeyError(null);
    try {
      const connected = await connectFreighterWallet();
      setWallet(connected);
    } catch (error) {
      setPasskeyError(error instanceof Error ? error.message : "Freighter connection failed");
    } finally {
      setFreighterLoading(false);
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
      appendLocalPayout({
        batchId: parsed.data.batchId,
        invoiceId: credential.invoiceId,
        recipientLabel: credential.recipientLabel,
        amountUsdc: parsed.data.amountUsdc,
        amountUsdcStroops: parsed.data.amountUsdcStroops,
        payoutTxHash: parsed.data.payoutTxHash,
        payoutExplorerUrl: parsed.data.payoutExplorerUrl,
      });
      setStage("claimed");
    } catch (error) {
      setClaimError(error instanceof Error ? error.message : "Proof generation or claim failed");
      setStage("error");
    }
  }

  const busy = stage === "proving" || stage === "submitting";
  const batchCancelled = Boolean(batch?.cancelledAt || batch?.status === "cancelled");
  const canClaim =
    Boolean(credential) &&
    Boolean(batch) &&
    Boolean(wallet) &&
    !busy &&
    !alreadySpent &&
    !batchCancelled &&
    stage !== "claimed";

  const stepSummaryClass = tokenError
    ? stepPillIdle
    : batch
      ? stepPillDone
      : stepPillActive;
  const stepPasskeyClass = wallet
    ? stepPillDone
    : credential && batch
      ? stepPillActive
      : stepPillIdle;
  const stepProofClass =
    stage === "claimed"
      ? stepPillDone
      : stage === "proving" || stage === "submitting"
        ? stepPillActive
        : stepPillIdle;

  return (
    <main
      data-ready={hydrated ? "true" : "false"}
      className="mx-auto max-w-[1040px] px-4 pb-14 pt-[34px] sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-[18px] pb-[26px] pt-2.5">
        <div>
          <p className={ui.eyebrow}>Contractor claim portal · Stellar Testnet</p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
            Private ZK Payout Claim
          </h1>
          <p className="m-0 max-w-[620px] text-[13.5px] text-muted">
            No Freighter or seed phrase required. Your claim secret stays in this browser and never
            touches a server or the chain.
          </p>
          <div className="mt-5 flex flex-wrap gap-2" aria-label="Claim progress">
            <span className={stepSummaryClass}>01 Claim summary</span>
            <span className={stepPasskeyClass}>02 Passkey wallet</span>
            <span className={stepProofClass}>03 ZK proof &amp; payout</span>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-[7px]">
          <span className={ui.chip}>Groth16 · BN254</span>
          <span className={ui.chip}>Client-side proving</span>
          <span className={ui.chipAccent}>Nullifier anti-replay</span>
        </div>
      </div>

      {tokenError ? (
        <section
          className={`${ui.card} !border-red-glow/30 bg-[linear-gradient(180deg,rgba(255,107,122,0.07),transparent_55%),#0e1014]`}
          role="alert"
        >
          <p className={`${ui.eyebrow} !text-red-glow`}>Invalid credential</p>
          <h2 className="mb-2 mt-2 text-[22px] font-semibold tracking-[-0.03em]">Invalid Claim Link</h2>
          <p className="text-[13px] text-red-200">Invalid claim link: {tokenError}</p>
          <p className={`${ui.muted} mb-0`}>
            Ask your employer for a fresh private claim link. Claim links cannot be recovered from the
            chain.
          </p>
        </section>
      ) : null}

      {credential && batch && batchCancelled ? (
        <section
          role="alert"
          data-testid="claim-cancelled-message"
          className={`${ui.card} !border-red-glow/30 bg-[linear-gradient(180deg,rgba(255,107,122,0.08),transparent_55%),#0e1014]`}
        >
          <p className={`${ui.eyebrow} !text-red-glow`}>Batch cancelled</p>
          <h2 className="mb-2 mt-2 text-[22px] font-semibold tracking-[-0.03em]">
            This batch was cancelled by the employer
          </h2>
          <p className="m-0 text-[13px] text-red-200">
            This Private Claim Link is no longer valid for claims. Unclaimed escrow for batch{" "}
            <span className="font-mono">{batch.batchId}</span> has been returned to the employer;
            already-completed payouts remain final.
          </p>
        </section>
      ) : null}

      {credential && batch && !batchCancelled ? (
        <section
          className="mb-4 rounded-[15px] border border-emerald-glow/25 bg-[linear-gradient(135deg,rgba(57,230,162,0.1),rgba(255,255,255,0.02)_58%)] p-4 sm:p-5"
          aria-label="Escrow trust banner"
          data-testid="claim-trust-banner"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck size={19} className="mt-0.5 shrink-0 text-emerald-glow" aria-hidden="true" />
              <div>
                <h2 className="m-0 text-[17px] font-semibold tracking-[-0.03em] text-emerald-100">
                  Escrow Verified · Funds Locked on Stellar
                </h2>
                <p className="m-0 mt-1 text-[12.5px] leading-relaxed text-emerald-200/85">
                  Your payout is already deposited in a non-custodial Trustless Work Escrow contract on
                  Stellar Testnet and verified against the committed batch Merkle root.
                </p>
              </div>
            </div>
            <a
              href={batch.escrowExplorerUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-acid/30 bg-acid/[0.09] px-2.5 py-1.5 text-[11.5px] font-medium text-acid hover:bg-acid/[0.15]"
            >
              Verify escrow proof on Stellar Explorer ↗
            </a>
          </div>
          <div className="mt-4 grid gap-2 border-t border-white/[0.08] pt-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["No browser extension", "No Freighter or wallet plugin needed"],
              ["No seed phrase", "Face ID / Touch ID / Windows Hello"],
              ["$0 gas fees", "Sponsored by OpenZeppelin Relayer"],
              ["Unlinkable fresh Passkey Smart Wallet", "Created just for this private claim"],
            ].map(([title, detail]) => (
              <div key={title} className="rounded-[10px] border border-white/[0.08] bg-white/[0.025] px-3 py-2.5">
                <div className="text-[12px] font-semibold text-ink">{title}</div>
                <div className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{detail}</div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {credential ? (
        <section className={ui.card} aria-labelledby="claim-summary-heading">
          <div className={ui.sectionHead}>
            <div className={ui.sectionHeadLeft}>
              <span className={ui.stepIndex}>01</span>
              <div>
                <h2 id="claim-summary-heading" className={ui.stepTitle}>
                  Verified Claim Summary
                </h2>
                <p className={ui.stepDesc}>
                  The claim credential is validated locally against the committed batch Merkle root.
                </p>
              </div>
            </div>
            <div>
              {batchCancelled ? (
                <span className={ui.badgeError} role="alert">
                  Batch cancelled
                </span>
              ) : alreadySpent ? (
                <span className={ui.badgeError} role="status">
                  Already claimed
                </span>
              ) : batch ? (
                <span className={ui.badgeOk} role="status">
                  Committed batch verified · KYC flag = 1
                </span>
              ) : (
                <span className={ui.badgeWarn}>Loading batch commitment…</span>
              )}
            </div>
          </div>
          <div className="grid items-stretch gap-[18px] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="flex flex-col justify-center rounded-xl border border-white/[0.08] bg-[linear-gradient(135deg,rgba(200,241,105,0.09),rgba(255,255,255,0.015)_48%)] p-[18px]">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
                Payout amount
              </span>
              <div className="mt-1.5 text-[clamp(28px,4vw,40px)] font-[620] leading-none tracking-[-0.05em] tabular-nums">
                {credential ? formatUsdFromStroops(credential.amountUsdcStroops) : "$0.00"}{" "}
                <span className="text-[17px] font-normal tracking-[-0.02em] text-muted">USDC</span>
              </div>
              <div className="mt-2 font-mono text-[11.5px] text-muted" data-testid="claim-exact-amount">
                {amountUsdc} USDC · {credential.amountUsdcStroops} stroops
              </div>
              <div className={`${ui.muted} mt-1.5`}>
                Exact on-chain amount bound into the Groth16 proof public inputs.
              </div>
            </div>
            <div className="grid gap-2.5">
              <div className="flex items-start justify-between gap-3.5 border-b border-white/[0.08] pb-2.5 text-xs">
                <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.05em] text-dim">
                  Recipient
                </span>
                <span className="min-w-0 break-all text-right font-medium text-ink">
                  {credential.recipientLabel}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3.5 border-b border-white/[0.08] pb-2.5 text-xs">
                <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.05em] text-dim">
                  Invoice
                </span>
                <span className="min-w-0 break-all text-right font-mono text-ink">
                  {credential.invoiceId}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3.5 border-b border-white/[0.08] pb-2.5 text-xs">
                <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.05em] text-dim">
                  Batch reference:
                </span>
                <span className="min-w-0 break-all text-right font-mono text-ink">
                  {credential.batchId}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3.5 text-xs">
                <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.05em] text-dim">
                  Merkle Root
                </span>
                <span className="min-w-0 break-all text-right font-mono text-ink">
                  {credential.merkleRoot}
                </span>
              </div>
            </div>
          </div>
          {batchError ? (
            <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
              {batchError}
            </p>
          ) : null}
          {batch ? (
            <p className={`${ui.muted} mb-0 mt-3.5`}>
              Escrow funded total: {batch.totalUsdc} USDC · Verifier{" "}
              <span className="font-mono">{batch.verifierContractId}</span>
            </p>
          ) : null}
        </section>
      ) : null}

      {credential && batch ? (
        <section className={ui.card} aria-labelledby="passkey-heading">
          <div className={ui.sectionHead}>
            <div className={ui.sectionHeadLeft}>
              <span className={ui.stepIndex}>02</span>
              <div>
                <h2 id="passkey-heading" className={ui.stepTitle}>
                  Choose Claim Destination
                </h2>
                <p className={ui.stepDesc}>
                  Pick one wallet option. Your payout will be sent directly to the connected wallet.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div
              className={`rounded-[12px] border p-4 transition-colors ${
                wallet && wallet.adapter !== "freighter"
                  ? "border-ds-blue/40 bg-ds-blue-soft/40 ring-2 ring-ds-blue/10"
                  : "border-ds-line bg-ds-surface-soft"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-ds-line bg-ds-surface text-ds-ink">
                    <Wallet size={17} />
                  </span>
                  <div>
                    <h3 className="m-0 text-[13.5px] font-semibold text-ds-ink">Passkey Smart Wallet</h3>
                    <p className="m-0 mt-0.5 text-[11.5px] leading-relaxed text-ds-muted">
                      Face ID / Touch ID · new smart account · no extension or seed phrase.
                    </p>
                  </div>
                </div>
                {wallet && wallet.adapter !== "freighter" ? (
                  <span className={`${ui.badgeOk} shrink-0`} role="status">
                    Selected
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                className={`${ui.btn} mt-4 w-full justify-center`}
                onClick={handlePasskey}
                disabled={passkeyLoading || freighterLoading || Boolean(wallet) || alreadySpent}
              >
                <Wallet size={14} />{" "}
                {passkeyLoading ? "Authenticating with Passkey…" : "Sign in with Passkey"}
              </button>
            </div>

            <div
              className={`rounded-[12px] border p-4 transition-colors ${
                wallet?.adapter === "freighter"
                  ? "border-[#533ABB]/40 bg-[#533ABB]/5 ring-2 ring-[#533ABB]/10"
                  : "border-ds-line bg-ds-surface-soft"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <img
                    src="/freighter-logo.svg"
                    alt="Freighter logo"
                    width={36}
                    height={36}
                    className="h-9 w-9 shrink-0 rounded-[10px]"
                  />
                  <div>
                    <h3 className="m-0 text-[13.5px] font-semibold text-ds-ink">Freighter Wallet</h3>
                    <p className="m-0 mt-0.5 text-[11.5px] leading-relaxed text-ds-muted">
                      Browser extension · Stellar Testnet · USDC trustline required.
                    </p>
                  </div>
                </div>
                {wallet?.adapter === "freighter" ? (
                  <span className={`${ui.badgeOk} shrink-0`} role="status">
                    Selected
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-transparent bg-[#533ABB] px-3.5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#432f9c] disabled:cursor-not-allowed disabled:opacity-45"
                onClick={() => void handleFreighter()}
                disabled={freighterLoading || passkeyLoading || Boolean(wallet) || alreadySpent}
                data-testid="connect-freighter"
              >
                <img
                  src="/freighter-logo.svg"
                  alt=""
                  width={18}
                  height={18}
                  className="h-[18px] w-[18px] rounded-[4px]"
                />
                {freighterLoading ? "Connecting Freighter…" : "Connect Freighter"}
              </button>
            </div>
          </div>

          {wallet ? (
            <div
              className="mt-3 flex flex-wrap items-start gap-2.5 rounded-[12px] border border-ds-green/20 bg-ds-green-soft px-3.5 py-3 text-[12px] text-ds-green"
              role="status"
            >
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold">
                  {wallet.adapter === "freighter"
                    ? "Claim destination: Freighter Testnet Wallet"
                    : "Claim destination: Passkey Smart Wallet"}
                </div>
                <div className="mt-0.5 break-all tabular-nums" data-testid="passkey-wallet-address">
                  {wallet.address}
                </div>
              </div>
            </div>
          ) : (
            <p className={`${ui.muted} mb-0 mt-3`}>
              Connect either option above before generating your proof. Only one destination can be
              selected per claim.
            </p>
          )}

          {passkeyError ? (
            <p className={`${ui.alertBase} ${ui.alertError} mt-3`} role="alert">
              {passkeyError}
            </p>
          ) : null}
        </section>
      ) : null}

      {credential && batch ? (
        <section className={ui.card} aria-labelledby="proof-heading">
          <div className={ui.sectionHead}>
            <div className={ui.sectionHeadLeft}>
              <span className={ui.stepIndex}>03</span>
              <div>
                <h2 id="proof-heading" className={ui.stepTitle}>
                  Generate ZK Proof &amp; Claim
                </h2>
                <p className={ui.stepDesc}>
                  Your browser proves Merkle membership, KYC flag = 1 and nullifier derivation without
                  revealing the secret.
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3.5 rounded-[11px] border border-white/[0.08] bg-white/5 p-[15px]">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button className={ui.btnAccent} onClick={handleGenerateProofAndClaim} disabled={!canClaim}>
                  {stage === "proving"
                    ? "Generating Groth16 proof locally…"
                    : stage === "submitting"
                      ? "Submitting proof on-chain…"
                      : alreadySpent
                        ? "Already claimed"
                        : "Generate ZK Proof & Claim"}
                </button>
                {stage === "claimed" ? (
                  <span className={ui.badgeOk} role="status">
                    Payout complete
                  </span>
                ) : null}
                {alreadySpent ? (
                  <span className={ui.badgeError} role="alert">
                    Already claimed
                  </span>
                ) : null}
              </div>
              <p className={`${ui.muted} mb-0 mt-2.5`}>
                Public inputs bound into the proof: merkleRoot, nullifierHash, recipientAddress, exact
                amountUsdc.
              </p>
            </div>
          </div>
          {claimError ? (
            <p
              className={`${ui.alertBase} mt-3 ${alreadySpent ? ui.alertWarning : ui.alertError}`}
              role="alert"
            >
              {claimError}
            </p>
          ) : null}
          {claimResult ? (
            <div className="mt-3.5 rounded-xl border border-emerald-glow/25 bg-[linear-gradient(135deg,rgba(57,230,162,0.1),rgba(255,255,255,0.02))] p-4">
              <h3 className="mb-2 mt-0 text-[15px] font-semibold text-emerald-100">
                Private Payout Confirmed
              </h3>
              <p className="my-1 text-[12.5px] text-[#d9e5df]">
                <strong>{claimResult.amountUsdc} USDC</strong> released to{" "}
                <span className="font-mono">{claimResult.recipientAddress}</span>
              </p>
              <p className="my-1 text-[12.5px] text-[#d9e5df]">
                Payout transaction: <span className="font-mono">{claimResult.payoutTxHash}</span>
              </p>
              <a
                href={claimResult.payoutExplorerUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block border-b border-acid/25 text-[12.5px] text-acid hover:border-acid"
              >
                View payout on Stellar Explorer
              </a>
              <div className="mt-2">
                <Link
                  href="/my-payouts"
                  className="text-[12.5px] text-emerald-200 underline decoration-emerald-200/40 hover:decoration-emerald-200"
                >
                  View this payout in My Payouts (stored only on this device) →
                </Link>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {proofBundle && credential && wallet ? (
        <section className={ui.card} aria-labelledby="inspector-heading">
          <div className={ui.sectionHead}>
            <div className={ui.sectionHeadLeft}>
              <span className={ui.stepIndex}>04</span>
              <div>
                <h2 id="inspector-heading" className={ui.stepTitle}>
                  ZK Proof Inspector
                </h2>
                <p className={ui.stepDesc}>
                  Generated locally in this browser (256-byte BN254 Groth16 proof). The claim secret is
                  never transmitted.
                </p>
              </div>
            </div>
            {stage === "claimed" ? (
              <span className={ui.badgeOk}>Verified on-chain</span>
            ) : stage === "error" || stage === "already_claimed" ? (
              <span className={ui.badgeError}>Rejected</span>
            ) : (
              <span className={ui.badgeWarn}>Submitting proof</span>
            )}
          </div>
          <div className="mt-3.5 grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <div className={ui.inspectorPanel}>
              <h3 className={ui.inspectorTitle}>Public inputs &amp; status</h3>
              <div className={ui.statusPanel}>
                <div className={ui.statusRow}>
                  <span className={ui.statusKey}>Status</span>
                  <span className={ui.statusVal}>
                    {stage === "claimed"
                      ? "Verified on-chain · USDC release triggered"
                      : stage === "already_claimed"
                        ? "Already claimed — nullifier already spent"
                        : stage === "error"
                          ? `Rejected — ${claimError ?? "verification failed"}`
                          : "Proof generated · submitting to Soroban verifier…"}
                  </span>
                </div>
                <div className={ui.statusRow}>
                  <span className={ui.statusKey}>merkleRoot</span>
                  <span className={`${ui.statusVal} font-mono`}>{proofBundle.publicSignals[0]}</span>
                </div>
                <div className={ui.statusRow}>
                  <span className={ui.statusKey}>nullifierHash</span>
                  <span className={`${ui.statusVal} font-mono`}>
                    <span data-testid="inspector-nullifier">{proofBundle.nullifierHash}</span>
                  </span>
                </div>
                <div className={ui.statusRow}>
                  <span className={ui.statusKey}>recipient field</span>
                  <span className={`${ui.statusVal} font-mono`}>{proofBundle.publicSignals[2]}</span>
                </div>
                <div className={ui.statusRow}>
                  <span className={ui.statusKey}>Passkey wallet</span>
                  <span className={`${ui.statusVal} font-mono`}>{wallet.address}</span>
                </div>
                <div className={ui.statusRow}>
                  <span className={ui.statusKey}>amountUsdc</span>
                  <span className={`${ui.statusVal} font-mono`}>
                    <span data-testid="inspector-amount">{proofBundle.publicSignals[3]}</span>
                  </span>
                </div>
                <div className={ui.statusRow}>
                  <span className={ui.statusKey}>Proof size</span>
                  <span className={ui.statusVal}>256 bytes</span>
                </div>
              </div>
            </div>
            <div className={ui.inspectorPanel}>
              <h3 className={ui.inspectorTitle}>Proof payload (Groth16 JSON)</h3>
              <pre
                aria-label="Groth16 proof payload"
                className="m-0 max-h-[300px] overflow-auto rounded-[10px] border border-white/[0.08] bg-elevated p-[13px] font-mono text-[10.5px] leading-[1.65] text-[#c7d0e0]"
              >
                {JSON.stringify(proofBundle.proof, null, 2)}
              </pre>
              <h3 className={`${ui.inspectorTitle} mt-3`}>256-byte Soroban proof hex</h3>
              <pre
                aria-label="Serialized 256-byte proof"
                className="my-0 mt-3 overflow-auto break-all rounded-[10px] border border-white/[0.08] bg-elevated px-[13px] py-3 font-mono text-[10px] leading-[1.6] text-muted"
              >
                {proofHex}
              </pre>
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
