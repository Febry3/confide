import { computeLineItemTotal } from "./math";
import { InvoiceDraftSchema, InvoiceCurrencySchema } from "./schema";
import type { InvoiceDraft, InvoiceLineItem } from "./schema";

const CURRENCY_CODES = ["CLP", "TRY", "IDR", "USD"] as const;

function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[,$\s]/g, "");
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function detectCurrency(prompt: string): string {
  const match = /\b(CLP|TRY|IDR|USD)\b/i.exec(prompt);
  if (!match?.[1]) return "USD";
  return match[1].toUpperCase();
}

function detectEmail(prompt: string): string {
  const match = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.exec(prompt);
  return match?.[0]?.toLowerCase() ?? "recipient@example.com";
}

function detectAmount(prompt: string, currency: string): number {
  const codeGroup = CURRENCY_CODES.join("|");
  const numberFirst = new RegExp(
    `(?:^|[^A-Za-z0-9-])([0-9][0-9,]*(?:\\.[0-9]{1,2})?)\\s*(?:${codeGroup})\\b`,
    "i",
  ).exec(prompt);
  if (numberFirst?.[1]) {
    const parsed = parseAmount(numberFirst[1]);
    if (parsed > 0) return parsed;
  }
  const codeFirst = new RegExp(
    `\\b(?:${codeGroup})\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)`,
    "i",
  ).exec(prompt);
  if (codeFirst?.[1]) {
    const parsed = parseAmount(codeFirst[1]);
    if (parsed > 0) return parsed;
  }
  const labelled = new RegExp(
    `\\b(?:total|amount|for)\\s*[:=]?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)\\s*(?:${codeGroup})?`,
    "i",
  ).exec(prompt);
  if (labelled?.[1]) {
    const parsed = parseAmount(labelled[1]);
    if (parsed > 0) return parsed;
  }
  const withoutDates = prompt.replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ");
  const numbers = withoutDates.match(/(?<![\w-])(\d[\d,]*(?:\.\d{1,2})?)(?![\w-])/g) ?? [];
  for (const candidate of numbers) {
    const parsed = parseAmount(candidate);
    if (parsed > 0) return parsed;
  }
  void currency;
  return 1000;
}

function detectRecipientName(prompt: string, email: string): string {
  const patterns = [
    /(?:payslip|invoice|bill|payment)\s+for\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.'-]+(?:\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.'-]+){0,3})\s*(?:\(|,|for\b|at\b|with\b|$)/i,
    /(?:recipient|contractor|vendor|to)\s*[:=]?\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.'-]+(?:\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.'-]+){0,3})\s*(?:\(|,|for\b|at\b|with\b|$)/i,
    /for\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.'-]+(?:\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.'-]+){0,3})\s*(?:\(|,|for\b|at\b|with\b|$)/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(prompt);
    if (match?.[1]) {
      const candidate = match[1].trim();
      if (
        candidate.length >= 2 &&
        candidate.toLowerCase() !== "the" &&
        !/^(invoice|payslip|contractor|vendor)$/i.test(candidate)
      ) {
        return candidate;
      }
    }
  }
  const emailIndex = prompt.toLowerCase().indexOf(email.toLowerCase());
  if (emailIndex > 0) {
    const before = prompt.slice(0, emailIndex).replace(/[<(,]+$/, "").trim();
    const tail = before.split(/\s+/).slice(-3).join(" ");
    if (tail.length >= 2) return tail;
  }
  return "Contractor";
}

function detectTaxId(prompt: string): string {
  const match = /\b(?:tax\s*id|taxid|tin|rut)\s*[:=#]?\s*([A-Za-z0-9][A-Za-z0-9.-]{1,30})/i.exec(prompt);
  return match?.[1]?.trim() ?? "";
}

function detectKyc(prompt: string): boolean {
  if (
    /\b(?:kyc\s*(?:verified|verification|status)?\s*[:=]?\s*(?:no|false|missing|pending|unverified))\b/i.test(prompt) ||
    /\b(?:unverified|not\s+kyc|kyc\s+required|missing\s+kyc)\b/i.test(prompt)
  ) {
    return false;
  }
  return true;
}

function detectMilestone(prompt: string, recipientName: string): string {
  const explicit = /\bmilestone\s*[:=]\s*([^,.;\n]+)/i.exec(prompt);
  if (explicit?.[1]) return explicit[1].trim();
  const currencyPattern = new RegExp(`\\b(?:${CURRENCY_CODES.join("|")})\\b`, "i");
  const matches = [...prompt.matchAll(/\bfor\s+([^,.;\n()]+)/gi)];
  for (const match of matches) {
    const candidate = (match[1] ?? "").trim();
    if (!candidate || candidate.length < 3) continue;
    if (candidate.toLowerCase() === recipientName.toLowerCase()) continue;
    if (candidate.toLowerCase().startsWith(recipientName.toLowerCase())) continue;
    if (emailCandidate(candidate)) continue;
    if (currencyPattern.test(candidate)) continue;
    if (/^\d/.test(candidate)) continue;
    return candidate.replace(/\s+(?:due|starting|from)\b.*$/i, "").trim() || "Contractor services";
  }
  return "Contractor services";
}

function emailCandidate(value: string): boolean {
  return /@/.test(value);
}

function detectDueDate(prompt: string): string {
  const explicit = /\bdue(?:\s*date)?\s*[:=]?\s*(\d{4}-\d{2}-\d{2})\b/i.exec(prompt);
  if (explicit?.[1]) return explicit[1];
  const iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(prompt);
  if (iso?.[1]) return iso[1];
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 14);
  return date.toISOString().slice(0, 10);
}

function detectNotes(prompt: string): string {
  const explicit = /\bnotes?\s*[:=]\s*(.+)$/i.exec(prompt);
  return explicit?.[1]?.trim() ?? "";
}

function parseLineItems(prompt: string, fallbackDescription: string, fallbackAmount: number): InvoiceLineItem[] {
  const explicitMatch = /\bline\s*items?\s*[:=]\s*(.+?)(?:\n|$)/i.exec(prompt);
  if (!explicitMatch?.[1]) {
    return [{ description: fallbackDescription, amount: fallbackAmount }];
  }
  const segment = explicitMatch[1].replace(/\b(?:due|tax|kyc|milestone|notes?)\b.*$/i, "").replace(/[.\s]+$/, "");
  const parts = segment
    .split(/\s*;\s*|\s*\|\s*|,\s+(?=[A-Za-z])/)
    .filter((part) => /\d/.test(part));
  const items: InvoiceLineItem[] = [];
  for (const part of parts) {
    const itemMatch = /^(.*?)[\s:=-]*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*$/.exec(part.trim());
    if (!itemMatch) continue;
    const description = (itemMatch[1] ?? "").replace(/^line\s*item\s*[:=]?\s*/i, "").trim() || fallbackDescription;
    const amount = parseAmount(itemMatch[2] ?? "");
    if (amount > 0) {
      items.push({ description: description.slice(0, 240), amount });
    }
  }
  if (items.length === 0) {
    return [{ description: fallbackDescription, amount: fallbackAmount }];
  }
  return items;
}

export function parseInvoiceDraftFromPrompt(prompt: string): InvoiceDraft {
  const trimmed = prompt.trim();
  const currencyRaw = detectCurrency(trimmed);
  const currency = InvoiceCurrencySchema.parse(currencyRaw);
  const recipientEmail = detectEmail(trimmed);
  const recipientName = detectRecipientName(trimmed, recipientEmail);
  const mainAmount = detectAmount(trimmed, currency);
  const milestone = detectMilestone(trimmed, recipientName);
  const lineItems = parseLineItems(trimmed, milestone, mainAmount);
  const computedTotal = computeLineItemTotal(lineItems);
  const totalAmount =
    lineItems.length === 1 && Math.abs(computedTotal - mainAmount) < 0.005 ? mainAmount : computedTotal;

  return InvoiceDraftSchema.parse({
    recipientName,
    recipientEmail,
    taxId: detectTaxId(trimmed),
    kycVerified: detectKyc(trimmed),
    currency,
    lineItems,
    totalAmount,
    milestone,
    dueDate: detectDueDate(trimmed),
    notes: detectNotes(trimmed),
  });
}
