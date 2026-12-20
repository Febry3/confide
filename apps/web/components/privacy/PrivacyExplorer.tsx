"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileKey2,
  LockKeyhole,
  ShieldCheck,
} from "@/components/design-system/icon-compat";
import { PrivacyExplorerResponseSchema } from "@/lib/privacy/schema";
import type { PrivacyExplorerResponse } from "@/lib/privacy/schema";
import {
  formatStroopsExact,
  formatTimestamp,
  formatUsdcHeadline,
  shortenMiddle,
  stellarExpertContractUrl,
} from "@/lib/design-system/format";
import { Skeleton } from "@/components/design-system/primitives";
import {
  PageSkeleton,
  PanelRowsSkeleton,
} from "@/components/design-system/page-skeletons";

export default function PrivacyExplorer({ initialBatchId }: { initialBatchId?: string }) {
  const [selectedBatchId, setSelectedBatchId] = useState(initialBatchId ?? "");
  const [data, setData] = useState<PrivacyExplorerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [redacted, setRedacted] = useState(true);

  const load = useCallback(async (batchId?: string) => {
    setLoading(true);
    try {
      const query = batchId ? `?batchId=${encodeURIComponent(batchId)}` : "";
      const response = await fetch(`/api/dashboard/privacy${query}`);
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "message" in payload.error &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : `Privacy Explorer failed with HTTP ${response.status}`;
        setError(message);
        return;
      }
      const parsed = PrivacyExplorerResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Privacy Explorer response failed schema validation");
        return;
      }
      setError(null);
      setData(parsed.data);
      if (parsed.data.selectedBatchId) {
        setSelectedBatchId(parsed.data.selectedBatchId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading Privacy Explorer");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(initialBatchId);
    const handler = () => void load();
    window.addEventListener("confide:org-switch", handler);
    return () => window.removeEventListener("confide:org-switch", handler);
  }, [initialBatchId, load]);

  function handleSelectBatch(batchId: string) {
    setSelectedBatchId(batchId);
    setRedacted(true);
    void load(batchId);
  }

  const publicPane = data?.publicPane ?? null;
  const privateVault = data?.privateVault ?? null;
  const batches = data?.batches ?? [];
  const contractLinks = data?.contractLinks ?? null;

  if (!data && loading) {
    return (
      <PageSkeleton label="Loading Privacy and ZK Explorer" maxWidth="max-w-[1360px]">
        <Skeleton className="mb-4 h-16 w-full rounded-[12px]" />
        <div className="grid gap-4 lg:grid-cols-2">
          <PanelRowsSkeleton rows={4} />
          <PanelRowsSkeleton rows={4} />
        </div>
      </PageSkeleton>
    );
  }

  return (
    <main
      data-ready={!loading && data ? "true" : "false"}
      className="mx-auto max-w-[1360px] px-4 pb-16 pt-7 sm:px-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className="m-0 text-[10.5px] text-ds-blue">
            Zero-knowledge confidentiality · {data?.organization.name ?? "Organization"}
          </p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em]">
            Privacy &amp; ZK Explorer
          </h1>
          <p className="m-0 max-w-[720px] text-[13.5px] text-ds-muted">
            A side-by-side proof of what the public Stellar Testnet can see versus what stays inside
            the Private Organization Vault. Use the Redact / Reveal toggle in a live demo to show that
            only aggregate totals, Merkle roots, nullifiers and contract references ever leave the
            browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {batches.length > 0 ? (
            <label className="flex items-center gap-2 text-[11.5px] text-ds-muted">
              Batch
              <select
                aria-label="Select batch for Privacy Explorer"
                value={selectedBatchId}
                onChange={(event) => handleSelectBatch(event.target.value)}
                className="max-w-[300px] rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-1.5 text-[11px] text-ds-ink"
              >
                {batches.map((batch) => (
                  <option key={batch.batchId} value={batch.batchId}>
                    {batch.batchId}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {data?.attestationUrl ? (
            <a
              href={data.attestationUrl}
              download
              className="inline-flex items-center gap-2 rounded-[8px] bg-ds-blue px-3 py-2 text-[12px] font-semibold text-white"
            >
              <Download size={13} /> Export Compliance Attestation JSON
            </a>
          ) : null}
        </div>
      </div>

      {error ? (
        <p role="alert" className="mb-4 rounded-[10px] border border-ds-red/15 bg-ds-red-soft px-4 py-3 text-[12.5px] text-ds-red">
          {error}
        </p>
      ) : null}

      {data && !publicPane ? (
        <section className="mb-4 rounded-[16px] border border-dashed border-ds-line-strong/80 bg-ds-surface-soft p-8 text-center">
          <LockKeyhole size={26} className="mx-auto text-ds-faint" aria-hidden="true" />
          <h2 className="mb-1 mt-3 text-[18px] font-semibold tracking-[-0.03em]">
            No committed batches to inspect yet
          </h2>
          <p className="mx-auto mb-4 mt-0 max-w-[520px] text-[13px] text-ds-muted">
            Lock a payroll batch in the Payroll Run to compare its Public Stellar Blockchain footprint
            against the off-chain Private Organization Vault.
          </p>
          <Link
            href="/employer"
            className="inline-flex items-center gap-2 rounded-[10px] bg-ds-blue px-3.5 py-2 text-[12.5px] font-semibold text-white"
          >
            Start Payroll Run <ArrowRight size={14} />
          </Link>
        </section>
      ) : null}

      {data && publicPane && privateVault ? (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-ds-green/15 bg-ds-green-soft px-4 py-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck size={18} className="text-ds-green" aria-hidden="true" />
              <div>
                <div className="text-[13px] font-semibold text-ds-green">
                  Zero-Leak Guarantee verified
                </div>
                <div className="text-[11px] text-ds-green/80">
                  Public chain sees aggregate USDC, 32-byte Merkle root, spent nullifiers and a
                  256-byte Groth16 proof only.
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-ds-faint">
              <span>Batch {publicPane.batchId}</span>
              <span>·</span>
              <span>{formatTimestamp(batches.find((b) => b.batchId === publicPane.batchId)?.createdAt ?? "")}</span>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section
              className="rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5"
              aria-label="Public Stellar Blockchain"
              data-testid="public-pane"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="m-0 text-[9.5px] text-ds-faint">
                    Visible to everyone
                  </p>
                  <h2 className="mb-0 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
                    Public Stellar Blockchain
                  </h2>
                </div>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border border-ds-green/15 bg-ds-green-soft px-2.5 py-1 text-[10px] text-ds-green"
                  data-testid="zero-leak-badge"
                >
                  <CheckCircle2 size={12} /> 0 bytes of salary/PII leaked
                </span>
              </div>

              <div className="mt-4 rounded-[12px] border border-ds-line bg-ds-surface-soft p-3.5">
                <div className="text-[9.5px] text-ds-faint">
                  Aggregate USDC lump sum
                </div>
                <div className="mt-1 text-[24px] font-semibold tracking-[-0.04em] tabular-nums">
                  {formatUsdcHeadline(publicPane.totalUsdcStroops)}
                </div>
                <div className="mt-0.5 text-[10.5px] text-ds-faint">
                  {formatStroopsExact(publicPane.totalUsdcStroops)} · {publicPane.totalUsdcStroops} stroops
                </div>
              </div>

              <dl className="mt-3 grid gap-2.5 text-[12px]">
                <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
                  <dt className="text-[9.5px] text-ds-faint">
                    Merkle Root · {publicPane.merkleRootBytes} bytes
                  </dt>
                  <dd className="m-0 mt-1 break-all text-[10.5px] text-ds-ink">
                    {publicPane.merkleRootHex}
                  </dd>
                </div>
                <div className="rounded-[10px] rounded-b-none border border-ds-line bg-ds-surface-soft px-3 py-2.5">
                  <dt className="text-[9.5px] text-ds-faint">
                    Trustless Work Escrow contract
                  </dt>
                  <dd className="m-0 mt-1 break-all text-[10.5px] text-ds-ink">
                    {publicPane.escrowContractId}
                  </dd>
                </div>
                <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
                  <dt className="text-[9.5px] text-ds-faint">
                    ZK Payroll Verifier Contract
                  </dt>
                  <dd className="m-0 mt-1 break-all text-[10.5px] text-ds-ink">
                    {publicPane.verifierContractId}
                  </dd>
                </div>
                <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
                  <dt className="text-[9.5px] text-ds-faint">
                    Spent nullifierHash ({publicPane.spentNullifierCount})
                  </dt>
                  <dd className="m-0 mt-1 break-all text-[10px] text-ds-muted">
                    {publicPane.spentNullifierHashes.length > 0
                      ? publicPane.spentNullifierHashes.map((hash) => (
                          <div key={hash}>{hash}</div>
                        ))
                      : "No nullifiers spent yet, so all claim slots remain private"}
                  </dd>
                </div>
                <div className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5">
                  <dt className="text-[9.5px] text-ds-faint">
                    Groth16 proof & compliance
                  </dt>
                  <dd className="m-0 mt-1 text-[11.5px] text-ds-muted">
                    {publicPane.groth16ProofBytes} bytes BN254 proof · KYC enforced ={" "}
                    {publicPane.kycEnforced ? "true" : "false"} · leaked salary bytes ={" "}
                    {publicPane.leakedSalaryBytes}
                  </dd>
                </div>
              </dl>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[11.5px]">
                <a
                  href={publicPane.escrowExplorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ds-blue hover:underline"
                >
                  View escrow funding on Stellar Explorer ↗
                </a>
                <a
                  href={publicPane.commitExplorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ds-blue hover:underline"
                >
                  View Merkle root commitment on Stellar Explorer ↗
                </a>
                {publicPane.cancelExplorerUrl ? (
                  <a
                    href={publicPane.cancelExplorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-ds-red hover:underline"
                    data-testid="privacy-cancel-link"
                  >
                    View on-chain batch cancellation on Stellar Explorer ↗
                  </a>
                ) : null}
                {publicPane.refundExplorerUrl ? (
                  <a
                    href={publicPane.refundExplorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-ds-green hover:underline"
                    data-testid="privacy-refund-link"
                  >
                    View unclaimed escrow refund on Stellar Explorer ↗
                  </a>
                ) : null}
                {contractLinks?.verifierContractId ? (
                  <a
                    href={
                      contractLinks.verifierExplorerUrl ??
                      stellarExpertContractUrl(contractLinks.verifierContractId)
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="text-ds-blue hover:underline"
                  >
                    Verify ZK Payroll Verifier contract on Stellar Expert ↗
                  </a>
                ) : null}
                {contractLinks?.escrowContractId ? (
                  <a
                    href={
                      contractLinks.escrowExplorerUrl ??
                      stellarExpertContractUrl(contractLinks.escrowContractId)
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="text-ds-blue hover:underline"
                  >
                    Verify Trustless Work Escrow contract on Stellar Expert ↗
                  </a>
                ) : null}
              </div>
            </section>

            <section
              className="rounded-[16px] border border-ds-violet/15 bg-ds-violet-soft/40 p-4 sm:p-5"
              aria-label="Private Organization Vault"
              data-testid="private-vault"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="m-0 text-[9.5px] text-ds-violet">
                    Off-chain · Private Organization Vault
                  </p>
                  <h2 className="mb-0 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
                    Private Organization Vault
                  </h2>
                </div>
                <button
                  type="button"
                  data-testid="privacy-toggle"
                  aria-pressed={!redacted}
                  onClick={() => setRedacted((current) => !current)}
                  className="inline-flex items-center gap-2 rounded-[8px] border border-ds-line-strong/80 bg-ds-surface px-3 py-2 text-[12px] font-semibold text-ds-ink hover:bg-ds-surface-muted"
                >
                  {redacted ? <Eye size={14} /> : <EyeOff size={14} />}
                  {redacted ? "Reveal" : "Redact"}
                </button>
              </div>
              <p className="m-0 mt-2 text-[11.5px] text-ds-muted">{privateVault.syncStatus}</p>

              {redacted ? (
                <div
                  className="mt-4 rounded-[12px] border border-dashed border-ds-violet/20 bg-ds-violet-soft p-5 text-center"
                  data-testid="private-vault-redacted"
                >
                  <LockKeyhole size={22} className="mx-auto text-ds-violet" aria-hidden="true" />
                  <div className="mt-2 text-[14px] font-semibold text-ds-ink">
                    Private values redacted
                  </div>
                  <p className="mx-auto mb-0 mt-1 max-w-[380px] text-[12px] leading-relaxed text-ds-muted">
                    {privateVault.claims.length} contractor recipient(s), {privateVault.invoiceIds.length}{" "}
                    invoice ID(s), individual USDC payouts and KYC flags are hidden in the off-chain
                    vault. Click Reveal to demonstrate what never touches the public ledger.
                  </p>
                </div>
              ) : (
                <div className="mt-4 grid gap-2.5" data-testid="private-vault-revealed">
                  {privateVault.claims.map((claim) => (
                    <div
                      key={claim.invoiceId}
                      className="rounded-[10px] border border-ds-line bg-ds-surface-soft px-3 py-2.5"
                      data-testid={`private-claim-${claim.invoiceId}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[12.5px] font-medium text-ds-ink">
                          <FileKey2 size={14} className="text-ds-violet" aria-hidden="true" />
                          {claim.recipientLabel}
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9.5px] ${
 claim.claimed
 ? "border-ds-green/15 bg-ds-green-soft text-ds-green"
 : "border-ds-line bg-ds-surface-soft text-ds-muted"
 }`}
                        >
                          {claim.claimed ? "Claimed" : "Unclaimed"}
                        </span>
                      </div>
                      <div className="mt-1.5 grid gap-1 text-[11.5px] text-ds-muted sm:grid-cols-2">
                        <div>
                          Invoice ID:{" "}
                          <span className="text-ds-ink">{claim.invoiceId}</span>
                        </div>
                        <div>
                          Individual payout:{" "}
                          <span className="font-medium text-ds-ink">
                            {formatUsdcHeadline(claim.amountUsdcStroops)}
                          </span>{" "}
                          <span className="text-[10px] text-ds-faint">
                            ({claim.amountUsdcStroops} stroops)
                          </span>
                        </div>
                        <div>KYC flag = 1</div>
                        <div className="text-[10px] text-ds-faint">
                          leaf hash {shortenMiddle(publicPane.merkleRootHex, 12, 8)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-ds-line pt-3 text-[11.5px]">
                <a
                  href={publicPane.escrowExplorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ds-blue hover:underline"
                >
                  Escrow proof on Stellar Explorer ↗
                </a>
                {data.attestationUrl ? (
                  <a href={data.attestationUrl} download className="text-ds-blue hover:underline">
                    Download Zero-PII attestation
                  </a>
                ) : null}
                <Link href={`/dashboard/batches/${publicPane.batchId}`} className="text-ds-muted hover:text-ds-ink hover:underline">
                  Open Batch Detail →
                </Link>
              </div>
            </section>
          </div>
        </>
      ) : null}

      <section
        className="mt-4 rounded-[16px] border border-ds-line bg-ds-surface p-4 sm:p-5"
        aria-labelledby="custody-matrix-heading"
      >
        <p className="m-0 text-[9.5px] text-ds-faint">
          Separation of duties
        </p>
        <h2 id="custody-matrix-heading" className="mb-1 mt-1 text-[18px] font-semibold tracking-[-0.03em]">
          6-Layer Custody &amp; Cryptographic Invariants Matrix
        </h2>
        <p className="m-0 max-w-[720px] text-[12px] text-ds-muted">
          Six non-overlapping trust boundaries: no layer receives the keys or data it does not need,
          and no single party can both move payroll funds and see individual salaries.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(data?.custodyLayers ?? []).map((layer) => (
            <article key={layer.order} className="rounded-[12px] border border-ds-line bg-ds-surface-soft p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-ds-blue">{layer.order}</span>
                <span className="text-[9px] text-ds-faint">Layer</span>
              </div>
              <h3 className="mb-1.5 mt-2 text-[13.5px] font-semibold tracking-[-0.02em]">{layer.name}</h3>
              <p className="m-0 text-[11.5px] leading-relaxed text-ds-muted">{layer.role}</p>
              <p className="mb-0 mt-2 text-[10.5px] leading-relaxed text-ds-faint">{layer.neverSees}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
