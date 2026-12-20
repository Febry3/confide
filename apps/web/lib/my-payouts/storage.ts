import {
  LOCAL_PAYOUTS_STORAGE_KEY,
  LocalPayoutHistorySchema,
  LocalPayoutSchema,
} from "./schema";
import type { LocalPayout } from "./schema";

function readRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LOCAL_PAYOUTS_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function readLocalPayouts(): LocalPayout[] {
  const raw = readRaw();
  if (!raw) return [];
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const parsed = LocalPayoutHistorySchema.safeParse(parsedJson);
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function appendLocalPayout(input: Omit<LocalPayout, "id" | "claimedAt"> & { claimedAt?: string }): LocalPayout[] {
  if (typeof window === "undefined") return [];
  const existing = readLocalPayouts();
  const entry = LocalPayoutSchema.parse({
    ...input,
    id:
      input.payoutTxHash !== ""
        ? `${input.batchId}:${input.invoiceId}:${input.payoutTxHash}`
        : `${input.batchId}:${input.invoiceId}:${Date.now()}`,
    claimedAt: input.claimedAt ?? new Date().toISOString(),
  });
  const next = [
    entry,
    ...existing.filter((item) => item.id !== entry.id),
  ];
  try {
    window.localStorage.setItem(LOCAL_PAYOUTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage may be unavailable in private browsing; history is best-effort local only.
  }
  return next;
}

export function clearLocalPayouts(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LOCAL_PAYOUTS_STORAGE_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}

export function exportLocalPayoutsCsv(entries: readonly LocalPayout[]): string {
  const header = [
    "claimed_at",
    "batch_id",
    "invoice_id",
    "recipient_label",
    "amount_usdc",
    "amount_usdc_stroops",
    "payout_tx_hash",
    "explorer_url",
  ];
  const escape = (value: string): string =>
    /[",\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
  const rows = entries.map((entry) =>
    [
      entry.claimedAt,
      entry.batchId,
      entry.invoiceId,
      entry.recipientLabel,
      entry.amountUsdc,
      entry.amountUsdcStroops,
      entry.payoutTxHash,
      entry.payoutExplorerUrl,
    ]
      .map((cell) => escape(cell))
      .join(","),
  );
  return `${[header.join(","), ...rows].join("\n")}\n`;
}
