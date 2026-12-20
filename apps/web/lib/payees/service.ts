import crypto from "node:crypto";
import { getDb } from "../db/client";
import { isUniqueViolation } from "../db/errors";
import { recordAuditEvent, getOrganizationById } from "../auth/service";
import {
  findPayeeById,
  insertPayeeRow,
  listPayeesForOrg,
  mapPayeeRow,
  updatePayeeRow,
} from "../db/repositories/payees";
import { payees } from "../db/schema";
import { validateAuditItems } from "../audit/validator";
import type { AuditedPayoutItem, ExtractedPayoutItem } from "../audit/schema";
import {
  PayeeCreateRequestSchema,
  PayeeImportRowErrorSchema,
  PayeeSchema,
  PayeeTaxProfileSchema,
  PayeeUpdateRequestSchema,
  StartPayrollRunResponseSchema,
  normalizeDecimalAmount,
} from "./schema";
import type {
  Payee,
  PayeeCreateRequest,
  PayeeImportRowError,
  PayeeUpdateRequest,
  StartPayrollRunResponse,
} from "./schema";

export class PayeeDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];
  readonly rowErrors?: PayeeImportRowError[];

  constructor(
    code: string,
    message: string,
    status = 400,
    details: string[] = [],
    rowErrors?: PayeeImportRowError[],
  ) {
    super(message);
    this.name = "PayeeDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
    this.rowErrors = rowErrors;
  }
}

export async function listPayees(
  orgId: string,
  options: { search?: string; active?: boolean } = {},
): Promise<Payee[]> {
  const db = await getDb();
  return listPayeesForOrg(db, orgId, options);
}

export async function getPayee(orgId: string, payeeId: string): Promise<Payee | null> {
  const db = await getDb();
  return findPayeeById(db, orgId, payeeId);
}

export async function createPayee(
  orgId: string,
  actorEmail: string,
  rawInput: unknown,
): Promise<Payee> {
  const input: PayeeCreateRequest = PayeeCreateRequestSchema.parse(rawInput);
  const db = await getDb();
  const now = new Date().toISOString();
  const id = `payee_${crypto.randomBytes(6).toString("hex")}`;
  const normalizedEmail = input.email.trim().toLowerCase();
  try {
    const payee = await insertPayeeRow(db, {
      id,
      orgId,
      name: input.name.trim(),
      email: normalizedEmail,
      type: input.type,
      taxId: input.taxId.trim(),
      kycVerified: input.kycVerified,
      payoutCurrency: input.payoutCurrency,
      defaultGrossAmount: normalizeDecimalAmount(input.defaultGrossAmount),
      taxProfile: input.taxProfile ? PayeeTaxProfileSchema.parse(input.taxProfile) : null,
      active: true,
      createdAt: now,
      updatedAt: now,
    });
    await recordAuditEvent({
      orgId,
      actorEmail,
      type: "PAYEE_CREATED",
      summary: `Added payee ${payee.name} (${payee.email})`,
      metadata: { payeeId: payee.id, email: payee.email, payoutCurrency: payee.payoutCurrency },
    });
    return payee;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new PayeeDomainError(
        "PAYEE_EMAIL_EXISTS",
        `A payee with email ${normalizedEmail} already exists in this organization`,
        409,
      );
    }
    throw error;
  }
}

export async function updatePayee(
  orgId: string,
  actorEmail: string,
  payeeId: string,
  rawInput: unknown,
): Promise<Payee> {
  const input: PayeeUpdateRequest = PayeeUpdateRequestSchema.parse(rawInput);
  const db = await getDb();
  const existing = await findPayeeById(db, orgId, payeeId);
  if (!existing) {
    throw new PayeeDomainError("PAYEE_NOT_FOUND", `Payee ${payeeId} was not found`, 404);
  }
  const patch: Parameters<typeof updatePayeeRow>[3] = {};
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.email !== undefined) patch.email = input.email.trim().toLowerCase();
  if (input.type !== undefined) patch.type = input.type;
  if (input.taxId !== undefined) patch.taxId = input.taxId.trim();
  if (input.kycVerified !== undefined) patch.kycVerified = input.kycVerified;
  if (input.payoutCurrency !== undefined) patch.payoutCurrency = input.payoutCurrency;
  if (input.defaultGrossAmount !== undefined) {
    patch.defaultGrossAmount = normalizeDecimalAmount(input.defaultGrossAmount);
  }
  if (input.taxProfile !== undefined) {
    patch.taxProfile = input.taxProfile === null ? null : PayeeTaxProfileSchema.parse(input.taxProfile);
  }
  if (input.active !== undefined) patch.active = input.active;
  patch.updatedAt = new Date().toISOString();
  try {
    const updated = await updatePayeeRow(db, orgId, payeeId, patch);
    if (!updated) {
      throw new PayeeDomainError("PAYEE_NOT_FOUND", `Payee ${payeeId} was not found`, 404);
    }
    const action =
      input.active === false && existing.active
        ? "PAYEE_DEACTIVATED"
        : input.active === true && !existing.active
          ? "PAYEE_REACTIVATED"
          : "PAYEE_UPDATED";
    await recordAuditEvent({
      orgId,
      actorEmail,
      type: action,
      summary:
        action === "PAYEE_DEACTIVATED"
          ? `Deactivated payee ${updated.name} (${updated.email})`
          : action === "PAYEE_REACTIVATED"
            ? `Reactivated payee ${updated.name} (${updated.email})`
            : `Updated payee ${updated.name} (${updated.email})`,
      metadata: {
        payeeId: updated.id,
        email: updated.email,
        changed: Object.keys(input).join(","),
      },
    });
    return updated;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new PayeeDomainError(
        "PAYEE_EMAIL_EXISTS",
        "A payee with this email already exists in this organization",
        409,
      );
    }
    throw error;
  }
}

export async function setPayeeActive(
  orgId: string,
  actorEmail: string,
  payeeId: string,
  active: boolean,
): Promise<Payee> {
  return updatePayee(orgId, actorEmail, payeeId, { active });
}

type CsvRecord = Record<string, string>;

function parseCsv(text: string): string[][] {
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
  return rows;
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function parseBooleanField(value: string): boolean {
  return ["true", "yes", "y", "1", "verified"].includes(value.trim().toLowerCase());
}

export async function importPayeesCsv(
  orgId: string,
  actorEmail: string,
  csvText: string,
): Promise<Payee[]> {
  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    throw new PayeeDomainError(
      "VALIDATION_FAILED",
      "CSV must contain a header row and at least one payee row",
      400,
      ["expected header row + data row"],
    );
  }
  const headers = (rows[0] ?? []).map(normalizeHeader);
  const requiredHeaders = [
    "name",
    "email",
    "type",
    "payout_currency",
    "default_gross_amount",
  ];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length > 0) {
    throw new PayeeDomainError(
      "VALIDATION_FAILED",
      `CSV is missing required columns: ${missingHeaders.join(", ")}`,
      400,
      missingHeaders.map((header) => `missing column ${header}`),
    );
  }
  const db = await getDb();
  const existingEmails = new Set(
    (await listPayeesForOrg(db, orgId)).map((payee) => payee.email.toLowerCase()),
  );
  const seenEmails = new Set<string>();
  const rowErrors: PayeeImportRowError[] = [];
  const validRows: Array<{
    name: string;
    email: string;
    type: string;
    taxId: string;
    kycVerified: boolean;
    payoutCurrency: string;
    defaultGrossAmount: string;
    taxProfile: Payee["taxProfile"];
  }> = [];

  rows.slice(1).forEach((cells, index) => {
    const rowNumber = index + 1;
    const record: CsvRecord = {};
    headers.forEach((header, cellIndex) => {
      record[header] = (cells[cellIndex] ?? "").trim();
    });
    const taxProfilePresent =
      record.resident_status !== undefined ||
      record.marital_status !== undefined ||
      record.dependents !== undefined ||
      record.npwp_present !== undefined ||
      record.employment_type !== undefined;
    const candidate = {
      name: record.name ?? "",
      email: record.email ?? "",
      type: record.type || "contractor",
      taxId: record.tax_id ?? "",
      kycVerified: parseBooleanField(record.kyc_verified ?? ""),
      payoutCurrency: (record.payout_currency ?? "").toUpperCase(),
      defaultGrossAmount: record.default_gross_amount ?? "",
      ...(taxProfilePresent
        ? {
            taxProfile: {
              residentStatus: record.resident_status || "resident",
              maritalStatus: record.marital_status || "single",
              dependents: record.dependents ? Number(record.dependents) : 0,
              npwpPresent: parseBooleanField(record.npwp_present ?? ""),
              employmentType: record.employment_type || "employee",
            },
          }
        : {}),
    };
    const parsed = PayeeCreateRequestSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        rowErrors.push(
          PayeeImportRowErrorSchema.parse({
            row: rowNumber,
            field: issue.path.join(".") || "row",
            message: issue.message,
          }),
        );
      }
      return;
    }
    const email = parsed.data.email.trim().toLowerCase();
    if (seenEmails.has(email)) {
      rowErrors.push({
        row: rowNumber,
        field: "email",
        message: `duplicate email ${email} within CSV import`,
      });
      return;
    }
    if (existingEmails.has(email)) {
      rowErrors.push({
        row: rowNumber,
        field: "email",
        message: `payee email ${email} already exists in this organization`,
      });
      return;
    }
    seenEmails.add(email);
    validRows.push({
      name: parsed.data.name.trim(),
      email,
      type: parsed.data.type,
      taxId: parsed.data.taxId.trim(),
      kycVerified: parsed.data.kycVerified,
      payoutCurrency: parsed.data.payoutCurrency,
      defaultGrossAmount: normalizeDecimalAmount(parsed.data.defaultGrossAmount),
      taxProfile: parsed.data.taxProfile ? PayeeTaxProfileSchema.parse(parsed.data.taxProfile) : null,
    });
  });

  if (rowErrors.length > 0) {
    throw new PayeeDomainError(
      "VALIDATION_FAILED",
      "CSV import failed validation; no payees were imported",
      400,
      rowErrors.map((error) => `row ${error.row} ${error.field}: ${error.message}`),
      rowErrors,
    );
  }
  if (validRows.length === 0) {
    throw new PayeeDomainError("VALIDATION_FAILED", "CSV import contained no payee rows", 400);
  }

  const now = new Date().toISOString();
  try {
    const imported = await db.transaction(async (tx) => {
      const created: Payee[] = [];
      for (const row of validRows) {
        const id = `payee_${crypto.randomBytes(6).toString("hex")}`;
        const [inserted] = await tx
          .insert(payees)
          .values({
            id,
            organizationId: orgId,
            name: row.name,
            email: row.email,
            type: row.type,
            taxId: row.taxId,
            kycVerified: row.kycVerified,
            payoutCurrency: row.payoutCurrency,
            defaultGrossAmount: row.defaultGrossAmount,
            taxProfile: row.taxProfile,
            active: true,
            createdAt: new Date(now),
            updatedAt: new Date(now),
          })
          .returning();
        if (!inserted) throw new Error(`Failed to insert payee ${id}`);
        created.push(mapPayeeRow(inserted));
      }
      return created;
    });
    await recordAuditEvent({
      orgId,
      actorEmail,
      type: "PAYEE_IMPORTED",
      summary: `Imported ${imported.length} payee(s) from CSV`,
      metadata: { count: imported.length.toString() },
    });
    return imported;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new PayeeDomainError(
        "PAYEE_EMAIL_EXISTS",
        "A payee with one of the imported emails already exists in this organization",
        409,
      );
    }
    throw error;
  }
}

function payeeToPayoutItem(payee: Payee): ExtractedPayoutItem {
  const amount = Number(payee.defaultGrossAmount);
  return {
    id: `PAY-${payee.id}`,
    recipientLabel: payee.name,
    recipientEmail: payee.email,
    localCurrency: payee.payoutCurrency,
    localAmount: Number.isFinite(amount) && amount > 0 ? amount : 0.01,
    kycVerified: payee.kycVerified,
    taxId: payee.taxId,
    milestone: "Payroll run",
  };
}

export async function startPayrollRunFromPayees(
  orgId: string,
  payeeIds: readonly string[],
): Promise<StartPayrollRunResponse> {
  const db = await getDb();
  const org = await getOrganizationById(orgId);
  const policyCapUsd = org?.defaultPolicyCapUsd ?? 10000;
  const uniqueIds = [...new Set(payeeIds)];
  const found: Payee[] = [];
  for (const id of uniqueIds) {
    const payee = await findPayeeById(db, orgId, id);
    if (!payee) {
      throw new PayeeDomainError("PAYEE_NOT_FOUND", `Payee ${id} was not found`, 404);
    }
    if (!payee.active) {
      throw new PayeeDomainError(
        "PAYEE_INACTIVE",
        `Payee ${payee.name} (${payee.id}) is inactive and cannot be included in a payroll run`,
        400,
      );
    }
    found.push(payee);
  }
  const extracted = found.map(payeeToPayoutItem);
  const audited = validateAuditItems(extracted, { policyCapUsd });
  let errorCount = 0;
  let warningCount = 0;
  for (const item of audited) {
    for (const anomaly of item.anomalies) {
      if (anomaly.severity === "error") errorCount += 1;
      else warningCount += 1;
    }
  }
  return StartPayrollRunResponseSchema.parse({
    items: audited.map((item: AuditedPayoutItem) => ({
      id: item.id,
      recipientLabel: item.recipientLabel,
      ...(item.recipientEmail ? { recipientEmail: item.recipientEmail } : {}),
      localCurrency: item.localCurrency,
      localAmount: item.localAmount,
      kycVerified: item.kycVerified,
      ...(item.taxId !== undefined ? { taxId: item.taxId } : {}),
      milestone: item.milestone,
      ...(item.dueDate ? { dueDate: item.dueDate } : {}),
      anomalies: item.anomalies,
    })),
    summary: {
      count: audited.length,
      errorCount,
      warningCount,
      policyCapUsd,
    },
  });
}

export function parsePayeeResponse(payload: unknown): Payee {
  return PayeeSchema.parse(payload);
}
