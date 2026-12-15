import { AuditExtractionSchema, ExtractedPayoutItemSchema } from "./schema";
import type { ExtractedPayoutItem } from "./schema";
import type { AuditInput, LlmAuditAdapter } from "./types";
import { AuditValidationError } from "./types";

type CsvRecord = Record<string, string>;

export function parseCsvRows(text: string): CsvRecord[] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char ?? "";
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += char ?? "";
    }
  }
  row.push(field);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  if (rows.length === 0) return [];
  const headers = (rows[0] ?? []).map((header) => normalizeHeader(header));
  return rows.slice(1).map((cells) => {
    const record: CsvRecord = {};
    headers.forEach((header, index) => {
      record[header] = (cells[index] ?? "").trim();
    });
    return record;
  });
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function pick(record: CsvRecord, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== "") return value;
  }
  return undefined;
}

function parseBoolean(value: string | undefined): boolean {
  if (!value) return false;
  return ["true", "yes", "y", "1", "verified", "pass"].includes(value.trim().toLowerCase());
}

function parseNumber(value: string | undefined, field: string, rowIndex: number): number {
  if (!value) {
    throw new AuditValidationError(
      "VALIDATION_FAILED",
      `Row ${rowIndex + 1} is missing required field ${field}`,
      [`row ${rowIndex + 1}: missing ${field}`],
    );
  }
  const cleaned = value.replace(/[,$\s]/g, "");
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    throw new AuditValidationError(
      "VALIDATION_FAILED",
      `Row ${rowIndex + 1} has invalid numeric ${field}: ${value}`,
      [`row ${rowIndex + 1}: invalid ${field}`],
    );
  }
  return parsed;
}

function parseCsv(content: Buffer): ExtractedPayoutItem[] {
  const rows = parseCsvRows(content.toString("utf8"));
  if (rows.length === 0) {
    throw new AuditValidationError("VALIDATION_FAILED", "CSV file contains no payroll rows", [
      "expected a header row and at least one data row",
    ]);
  }
  const items: ExtractedPayoutItem[] = [];
  const errors: string[] = [];
  rows.forEach((row, index) => {
    try {
      const id = pick(row, ["invoice_id", "id", "invoice", "reference"]);
      const recipientLabel = pick(row, ["recipient", "recipient_label", "contractor", "vendor", "recipient_name"]);
      const currency = pick(row, ["local_currency", "currency", "currency_code"]);
      const amountRaw = pick(row, ["local_amount", "amount", "total", "invoice_total"]);
      const milestone = pick(row, ["milestone", "description", "memo", "service"]);
      const kycRaw = pick(row, ["kyc_verified", "kyc", "kyc_status"]);
      const taxId = pick(row, ["tax_id", "taxid", "tax_metadata"]);
      const dueDate = pick(row, ["due_date", "duedate", "due"]);
      const missing = [
        ["invoice_id", id],
        ["recipient", recipientLabel],
        ["local_currency", currency],
        ["local_amount", amountRaw],
        ["milestone", milestone],
      ]
        .filter(([, value]) => !value)
        .map(([field]) => field);
      if (missing.length > 0) {
        throw new AuditValidationError(
          "VALIDATION_FAILED",
          `Row ${index + 1} is missing required fields: ${missing.join(", ")}`,
          missing.map((field) => `row ${index + 1}: missing ${field}`),
        );
      }
      const localAmount = parseNumber(amountRaw, "local_amount", index);
      const subtotal = pick(row, ["subtotal", "line_item_total", "line_item_sum"]);
      const tax = pick(row, ["tax", "tax_amount"]);
      let lineItems: ExtractedPayoutItem["lineItems"];
      const explicitLineItems = pick(row, ["line_items"]);
      if (explicitLineItems) {
        const parsedUnknown: unknown = JSON.parse(explicitLineItems);
        lineItems = ExtractedPayoutItemSchema.shape.lineItems.parse(parsedUnknown);
      } else if (subtotal || tax) {
        lineItems = [
          { description: "Subtotal", amount: parseNumber(subtotal ?? "0", "subtotal", index) },
          { description: "Tax", amount: parseNumber(tax ?? "0", "tax", index) },
        ];
      }
      items.push(
        ExtractedPayoutItemSchema.parse({
          id,
          recipientLabel,
          localCurrency: currency,
          localAmount,
          kycVerified: parseBoolean(kycRaw),
          taxId: taxId ?? "",
          milestone,
          dueDate: dueDate ?? undefined,
          lineItems,
        }),
      );
    } catch (error) {
      if (error instanceof AuditValidationError) {
        errors.push(...error.details);
      } else {
        const message = error instanceof Error ? error.message : "invalid row";
        errors.push(`row ${index + 1}: ${message}`);
      }
    }
  });
  if (errors.length > 0) {
    throw new AuditValidationError("VALIDATION_FAILED", "CSV payroll validation failed", errors);
  }
  return items;
}

function extractPdfText(content: Buffer): string {
  const raw = content.toString("latin1");
  const pieces: string[] = [];
  const parenPattern = /\(([^()]*)\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = parenPattern.exec(raw)) !== null) {
    pieces.push((match[1] ?? "").replace(/\\\(/g, "(").replace(/\\\)/g, ")").replace(/\\\\/g, "\\"));
  }
  if (pieces.length > 0) return pieces.join("\n");
  return raw;
}

function parseInvoiceText(text: string, fallbackId: string): ExtractedPayoutItem {
  const field = (labels: string[]): string | undefined => {
    for (const label of labels) {
      const pattern = new RegExp(`^\\s*${label}\\s*[:=]\\s*(.+?)\\s*$`, "im");
      const match = pattern.exec(text);
      if (match?.[1]) return match[1].trim();
    }
    return undefined;
  };
  const id = field(["Invoice ID", "Invoice #", "Reference"]) ?? fallbackId;
  const recipientLabel = field(["Recipient", "Vendor", "Vendor Name", "Contractor"]);
  const currency = field(["Currency", "Local Currency"]);
  const amountRaw = field(["Invoice Total", "Total", "Amount", "Local Amount"]);
  const milestone = field(["Milestone", "Description", "Service"]) ?? "Vendor invoice";
  const kycRaw = field(["KYC Verified", "KYC", "KYC Status"]) ?? "false";
  const taxId = field(["Tax ID", "Tax ID / KYC", "Tax Metadata"]) ?? "";
  const dueDate = field(["Due Date", "Due"]);
  if (!id || !recipientLabel || !currency || !amountRaw) {
    throw new AuditValidationError(
      "VALIDATION_FAILED",
      "Could not extract required invoice fields from document",
      ["required: Invoice ID, Recipient, Currency, Invoice Total"],
    );
  }
  const localAmount = Number(amountRaw.replace(/[,$\s]/g, ""));
  if (!Number.isFinite(localAmount)) {
    throw new AuditValidationError("VALIDATION_FAILED", `Invalid invoice total: ${amountRaw}`);
  }
  const lineItems: { description: string; amount: number }[] = [];
  const linePattern = /^\s*Line Item\s*[:=]\s*(.+?)\s*[:=]\s*([0-9][0-9,.\s]*)\s*$/gim;
  let lineMatch: RegExpExecArray | null;
  while ((lineMatch = linePattern.exec(text)) !== null) {
    const amount = Number((lineMatch[2] ?? "").replace(/[,\s]/g, ""));
    if (lineMatch[1] && Number.isFinite(amount)) {
      lineItems.push({ description: lineMatch[1].trim(), amount });
    }
  }
  // Also support compact "Line Item: Description | 1200" format.
  const pipePattern = /^\s*Line Item\s*[:=]\s*(.+?)\s*\|\s*([0-9][0-9,.\s]*)\s*$/gim;
  while ((lineMatch = pipePattern.exec(text)) !== null) {
    const amount = Number((lineMatch[2] ?? "").replace(/[,\s]/g, ""));
    if (lineMatch[1] && Number.isFinite(amount)) {
      lineItems.push({ description: lineMatch[1].trim(), amount });
    }
  }
  return ExtractedPayoutItemSchema.parse({
    id,
    recipientLabel,
    localCurrency: currency,
    localAmount,
    kycVerified: parseBoolean(kycRaw),
    taxId,
    milestone,
    dueDate,
    lineItems: lineItems.length > 0 ? lineItems : undefined,
  });
}

function parseImageInvoice(input: AuditInput): ExtractedPayoutItem {
  const stem = input.fileName.replace(/\.[^.]+$/, "");
  const mismatch = stem.toLowerCase().includes("mismatch");
  return ExtractedPayoutItemSchema.parse({
    id: `INV-IMG-${stem.toUpperCase().replace(/[^A-Z0-9]+/g, "-").slice(0, 18) || "001"}`,
    recipientLabel: "Aurora Studio",
    localCurrency: "USD",
    localAmount: mismatch ? 999 : 2500,
    kycVerified: true,
    taxId: "US-TAX-4421",
    milestone: "Product design sprint — November 2026",
    dueDate: "2026-12-20",
    lineItems: [
      { description: "Design sprint", amount: 2000 },
      { description: "Prototype handoff", amount: 500 },
    ],
  });
}

export const stubLlmAuditAdapter: LlmAuditAdapter = {
  name: "stub-structured-extractor",
  async extract(input) {
    let items: ExtractedPayoutItem[];
    if (input.kind === "csv") {
      items = parseCsv(input.content);
    } else if (input.kind === "pdf") {
      const text = extractPdfText(input.content);
      const fallbackId = `INV-${input.fileName.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8)}`;
      items = [parseInvoiceText(text, fallbackId)];
    } else {
      items = [parseImageInvoice(input)];
    }
    return AuditExtractionSchema.parse({ items }).items;
  },
};
