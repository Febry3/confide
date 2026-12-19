import type { InvoiceLineItem } from "./schema";

export function amountToCents(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Line item amount must be a positive finite number");
  }
  const cents = Math.round(amount * 100);
  if (cents <= 0) throw new Error("Line item amount must be at least 0.01");
  return cents;
}

export function computeLineItemTotal(lineItems: readonly InvoiceLineItem[]): number {
  const totalCents = lineItems.reduce((sum, item) => sum + amountToCents(item.amount), 0);
  return totalCents / 100;
}

export function formatLocalAmount(currency: string, amount: number): string {
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
  return `${currency} ${formatted}`;
}

export function formatInvoiceId(now = new Date()): string {
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `INV-${datePart}-${random}`;
}
