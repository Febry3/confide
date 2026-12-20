import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  PendingBatchLeaf,
  PendingBatchQuote,
} from "../batches/schema";
import type { InvoiceLineItem } from "../invoices/schema";
import type {
  StubTransferBehavior,
  StubTreasuryState,
} from "../fystack/schema";
import type { PayeeTaxProfile } from "../payees/schema";
import type {
  DraftActor,
  DraftAuditSummary,
  DraftPayoutItem,
  DraftSource,
  DraftStatus,
} from "../drafts/schema";
import type { CurrencyBreakdownEntry } from "../batches/schema";
import type { FxQuoteResponse } from "../fx/schema";
import type { DraftTaxSummary } from "../tax/schema";
import type {
  ScheduleCadence,
  SchedulePayee,
  ScheduleRunStatus,
  ScheduleRunTrigger,
  ScheduleStatus,
} from "../schedules/schema";

type StoredEscrow = {
  adapter: string;
  contractId: string;
  status: "funded";
  deployTxHash: string;
  fundTxHash: string;
  explorerUrl: string;
};

const createdAtColumn = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" }).notNull().defaultNow();

export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  legalName: text("legal_name").notNull().default(""),
  slug: text("slug").notNull(),
  regions: jsonb("regions")
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  policyCapUsd: integer("policy_cap_usd").notNull().default(10000),
  strictKyc: boolean("strict_kyc").notNull().default(false),
  taxEstimatorEnabled: boolean("tax_estimator_enabled").notNull().default(false),
  reminderDelayDays: integer("reminder_delay_days").notNull().default(7),
  reminderMaxCount: integer("reminder_max_count").notNull().default(3),
  taxId: text("tax_id").notNull().default(""),
  address: text("address").notNull().default(""),
  createdAt: createdAtColumn("created_at"),
}, (table) => [uniqueIndex("organizations_slug_unique").on(table.slug)]);

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull().default("finance_admin"),
  passwordHash: text("password_hash").notNull(),
  passwordSalt: text("password_salt").notNull(),
  createdAt: createdAtColumn("created_at"),
}, (table) => [uniqueIndex("users_email_unique").on(table.email)]);

export const organizationMembers = pgTable(
  "organization_members",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("finance_admin"),
    createdAt: createdAtColumn("created_at"),
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.userId] }),
    index("organization_members_user_idx").on(table.userId),
  ],
);

export const auditEvents = pgTable(
  "audit_events",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    actorEmail: text("actor_email").notNull().default(""),
    actorName: text("actor_name").notNull().default(""),
    entityType: text("entity_type").notNull().default(""),
    entityId: text("entity_id").notNull().default(""),
    summary: text("summary").notNull(),
    metadata: jsonb("metadata")
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: createdAtColumn("created_at"),
  },
  (table) => [
    index("audit_events_org_created_idx").on(table.organizationId, table.createdAt.desc()),
  ],
);

export const treasuryStubState = pgTable("treasury_stub_state", {
  id: text("id").primaryKey(),
  xlmBalanceStroops: text("xlm_balance_stroops").notNull().default("100000000000"),
  usdcBalanceStroops: text("usdc_balance_stroops").notNull().default("500000000000"),
  usdcTrustlineActive: boolean("usdc_trustline_active").notNull().default(true),
  transferBehavior: text("transfer_behavior")
    .$type<StubTransferBehavior>()
    .notNull()
    .default("auto"),
  pendingPollsBeforeExecuted: integer("pending_polls_before_executed").notNull().default(1),
  updatedAt: createdAtColumn("updated_at"),
});

export const fystackWallets = pgTable("fystack_wallets", {
  walletId: text("wallet_id").primaryKey(),
  organizationId: text("organization_id").references(() => organizations.id, {
    onDelete: "set null",
  }),
  workspaceId: text("workspace_id").notNull().default(""),
  stellarAddress: text("stellar_address").notNull(),
  xlmBalanceStroops: text("xlm_balance_stroops").notNull().default("0"),
  usdcBalanceStroops: text("usdc_balance_stroops").notNull().default("0"),
  usdcTrustlineActive: boolean("usdc_trustline_active").notNull().default(false),
  adapterMode: text("adapter_mode").notNull().default("stub-fystack-mpc-treasury"),
  stubConfig: jsonb("stub_config").$type<StubTreasuryState | null>(),
  provisionedAt: timestamp("provisioned_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: createdAtColumn("updated_at"),
});

export const fystackTransfers = pgTable(
  "fystack_transfers",
  {
    transferId: text("transfer_id").primaryKey(),
    idempotencyKey: text("idempotency_key").notNull(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    batchId: text("batch_id").notNull(),
    walletId: text("wallet_id").notNull(),
    adapter: text("adapter").notNull(),
    destinationAddress: text("destination_address").notNull(),
    amountStroops: text("amount_stroops").notNull(),
    assetId: text("asset_id").notNull(),
    status: text("status").notNull(),
    txHash: text("tx_hash"),
    explorerUrl: text("explorer_url"),
    failureReason: text("failure_reason"),
    pollCount: integer("poll_count").notNull().default(0),
    createdAt: createdAtColumn("created_at"),
    updatedAt: createdAtColumn("updated_at"),
  },
  (table) => [
    uniqueIndex("fystack_transfers_idempotency_key_unique").on(table.idempotencyKey),
    index("fystack_transfers_batch_idx").on(table.batchId),
    index("fystack_transfers_org_idx").on(table.organizationId),
  ],
);

export const batches = pgTable(
  "batches",
  {
    batchId: text("batch_id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    merkleRootDecimal: text("merkle_root_decimal").notNull(),
    merkleRootHex: text("merkle_root_hex").notNull(),
    totalUsdcStroops: text("total_usdc_stroops").notNull(),
    totalUsdc: text("total_usdc").notNull(),
    escrowAdapter: text("escrow_adapter").notNull(),
    escrowContractId: text("escrow_contract_id").notNull(),
    escrowStatus: text("escrow_status").notNull(),
    escrowDeployTxHash: text("escrow_deploy_tx_hash").notNull(),
    escrowFundTxHash: text("escrow_fund_tx_hash").notNull(),
    escrowExplorerUrl: text("escrow_explorer_url").notNull(),
    sorobanAdapter: text("soroban_adapter").notNull(),
    verifierContractId: text("verifier_contract_id").notNull(),
    commitTxHash: text("commit_tx_hash").notNull(),
    commitExplorerUrl: text("commit_explorer_url").notNull(),
    fystackTransferId: text("fystack_transfer_id").references(
      () => fystackTransfers.transferId,
      { onDelete: "set null" },
    ),
    currencyBreakdown: jsonb("currency_breakdown")
      .$type<CurrencyBreakdownEntry[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "date" }),
    cancelTxHash: text("cancel_tx_hash"),
    cancelExplorerUrl: text("cancel_explorer_url"),
    refundTxHash: text("refund_tx_hash"),
    refundExplorerUrl: text("refund_explorer_url"),
    refundAmountStroops: text("refund_amount_stroops"),
    refundStatus: text("refund_status").notNull().default("none"),
    refundFailureReason: text("refund_failure_reason"),
    createdAt: createdAtColumn("created_at"),
  },
  (table) => [
    index("batches_org_created_idx").on(table.organizationId, table.createdAt.desc()),
  ],
);

export const pendingBatches = pgTable(
  "pending_batches",
  {
    batchId: text("batch_id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    merkleRootDecimal: text("merkle_root_decimal").notNull(),
    merkleRootHex: text("merkle_root_hex").notNull(),
    totalUsdcStroops: text("total_usdc_stroops").notNull(),
    totalUsdc: text("total_usdc").notNull(),
    leaves: jsonb("leaves").$type<PendingBatchLeaf[]>().notNull(),
    quotes: jsonb("quotes").$type<PendingBatchQuote[]>().notNull(),
    escrow: jsonb("escrow").$type<StoredEscrow>().notNull(),
    fystackTransferId: text("fystack_transfer_id").notNull().references(
      () => fystackTransfers.transferId,
      { onDelete: "cascade" },
    ),
    currencyBreakdown: jsonb("currency_breakdown")
      .$type<CurrencyBreakdownEntry[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAtColumn("created_at"),
  },
  (table) => [
    index("pending_batches_org_created_idx").on(
      table.organizationId,
      table.createdAt.desc(),
    ),
  ],
);

export const batchClaims = pgTable(
  "batch_claims",
  {
    id: text("id").primaryKey(),
    batchId: text("batch_id")
      .notNull()
      .references(() => batches.batchId, { onDelete: "cascade" }),
    invoiceId: text("invoice_id").notNull(),
    recipientLabel: text("recipient_label").notNull(),
    recipientEmail: text("recipient_email"),
    amountUsdcStroops: text("amount_usdc_stroops").notNull(),
    amountUsdc: text("amount_usdc").notNull(),
    claimToken: text("claim_token").notNull(),
    claimLink: text("claim_link").notNull(),
    position: integer("position").notNull().default(0),
    reminderCount: integer("reminder_count").notNull().default(0),
    lastRemindedAt: timestamp("last_reminded_at", { withTimezone: true, mode: "date" }),
  },
  (table) => [
    uniqueIndex("batch_claims_batch_invoice_unique").on(
      table.batchId,
      table.invoiceId,
    ),
    index("batch_claims_batch_idx").on(table.batchId),
  ],
);

export const nullifiers = pgTable(
  "nullifiers",
  {
    nullifierHash: text("nullifier_hash").primaryKey(),
    batchId: text("batch_id").references(() => batches.batchId, {
      onDelete: "set null",
    }),
    spentAt: createdAtColumn("spent_at"),
  },
  (table) => [index("nullifiers_batch_idx").on(table.batchId)],
);

export const escrowReleases = pgTable("escrow_releases", {
  id: text("id").primaryKey(),
  escrowContractId: text("escrow_contract_id").notNull(),
  recipientAddress: text("recipient_address").notNull(),
  amountStroops: text("amount_stroops").notNull(),
  claimRefHex: text("claim_ref_hex").notNull(),
  txHash: text("tx_hash").notNull(),
  explorerUrl: text("explorer_url").notNull(),
  createdAt: createdAtColumn("created_at"),
});

export const payees = pgTable(
  "payees",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    type: text("type").notNull().default("contractor"),
    taxId: text("tax_id").notNull().default(""),
    kycVerified: boolean("kyc_verified").notNull().default(false),
    payoutCurrency: text("payout_currency").notNull(),
    defaultGrossAmount: numeric("default_gross_amount", { precision: 24, scale: 2 }).notNull(),
    taxProfile: jsonb("tax_profile").$type<PayeeTaxProfile | null>(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAtColumn("created_at"),
    updatedAt: createdAtColumn("updated_at"),
  },
  (table) => [
    uniqueIndex("payees_org_email_unique").on(table.organizationId, table.email),
    index("payees_org_idx").on(table.organizationId, table.createdAt.desc()),
  ],
);

export const payrollDrafts = pgTable(
  "payroll_drafts",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    source: text("source").$type<DraftSource>().notNull().default("manual"),
    status: text("status").$type<DraftStatus>().notNull().default("draft"),
    items: jsonb("items").$type<DraftPayoutItem[]>().notNull(),
    fundingTotalStroops: text("funding_total_stroops").notNull().default("0"),
    quoteSnapshot: jsonb("quote_snapshot").$type<FxQuoteResponse | null>(),
    auditSummary: jsonb("audit_summary").$type<DraftAuditSummary>().notNull(),
    taxSummary: jsonb("tax_summary").$type<DraftTaxSummary | null>(),
    contentHash: text("content_hash").notNull().default(""),
    approvedContentHash: text("approved_content_hash"),
    draftedBy: jsonb("drafted_by").$type<DraftActor>().notNull(),
    approver: jsonb("approver").$type<Omit<DraftActor, "name"> | null>(),
    rejectionReason: text("rejection_reason"),
    submittedAt: timestamp("submitted_at", { withTimezone: true, mode: "date" }),
    approvedAt: timestamp("approved_at", { withTimezone: true, mode: "date" }),
    rejectedAt: timestamp("rejected_at", { withTimezone: true, mode: "date" }),
    lockedAt: timestamp("locked_at", { withTimezone: true, mode: "date" }),
    batchId: text("batch_id"),
    createdAt: createdAtColumn("created_at"),
    updatedAt: createdAtColumn("updated_at"),
  },
  (table) => [
    index("payroll_drafts_org_created_idx").on(table.organizationId, table.createdAt.desc()),
    index("payroll_drafts_org_status_idx").on(table.organizationId, table.status),
  ],
);

export const organizationInvites = pgTable(
  "organization_invites",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name").notNull().default(""),
    role: text("role").notNull().default("finance_admin"),
    invitedByEmail: text("invited_by_email").notNull().default(""),
    status: text("status").notNull().default("invited"),
    createdAt: createdAtColumn("created_at"),
  },
  (table) => [
    uniqueIndex("organization_invites_org_email_unique").on(
      table.organizationId,
      table.email,
    ),
  ],
);

export const payrollSchedules = pgTable(
  "payroll_schedules",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    cadence: text("cadence").$type<ScheduleCadence>().notNull(),
    anchorDay: integer("anchor_day").notNull(),
    timeZone: text("time_zone").notNull().default("UTC"),
    payees: jsonb("payees").$type<SchedulePayee[]>().notNull(),
    status: text("status").$type<ScheduleStatus>().notNull().default("active"),
    nextRunAt: timestamp("next_run_at", { withTimezone: true, mode: "date" }).notNull(),
    createdBy: jsonb("created_by").$type<DraftActor>().notNull(),
    createdAt: createdAtColumn("created_at"),
    updatedAt: createdAtColumn("updated_at"),
  },
  (table) => [
    index("payroll_schedules_org_idx").on(table.organizationId, table.createdAt.desc()),
    index("payroll_schedules_due_idx").on(table.status, table.nextRunAt),
  ],
);

export const scheduleRuns = pgTable(
  "schedule_runs",
  {
    id: text("id").primaryKey(),
    scheduleId: text("schedule_id")
      .notNull()
      .references(() => payrollSchedules.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    periodKey: text("period_key").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    status: text("status").$type<ScheduleRunStatus>().notNull(),
    draftId: text("draft_id").references(() => payrollDrafts.id, { onDelete: "set null" }),
    failureReason: text("failure_reason"),
    trigger: text("trigger").$type<ScheduleRunTrigger>().notNull(),
    totalUsdcStroops: text("total_usdc_stroops"),
    createdAt: createdAtColumn("created_at"),
  },
  (table) => [
    uniqueIndex("schedule_runs_idempotency_key_unique").on(table.idempotencyKey),
    index("schedule_runs_schedule_created_idx").on(table.scheduleId, table.createdAt.desc()),
    index("schedule_runs_org_created_idx").on(table.organizationId, table.createdAt.desc()),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    link: text("link").notNull().default(""),
    metadata: jsonb("metadata")
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    readAt: timestamp("read_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAtColumn("created_at"),
  },
  (table) => [
    index("notifications_org_created_idx").on(table.organizationId, table.createdAt.desc()),
  ],
);

export const invoiceTemplates = pgTable(
  "invoice_templates",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    theme: text("theme").notNull(),
    accentColor: text("accent_color").notNull(),
    legalHeader: text("legal_header").notNull().default(""),
    paymentFooter: text("payment_footer").notNull().default(""),
    defaultNotes: text("default_notes").notNull().default(""),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAtColumn("created_at"),
    updatedAt: createdAtColumn("updated_at"),
  },
  (table) => [
    index("invoice_templates_org_idx").on(table.organizationId),
  ],
);

export const invoices = pgTable(
  "invoices",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    templateId: text("template_id").references(() => invoiceTemplates.id, {
      onDelete: "set null",
    }),
    invoiceNumber: text("invoice_number").notNull(),
    recipientName: text("recipient_name").notNull(),
    recipientEmail: text("recipient_email").notNull(),
    taxId: text("tax_id").notNull().default(""),
    kycVerified: boolean("kyc_verified").notNull().default(true),
    localCurrency: text("local_currency").notNull(),
    lineItems: jsonb("line_items").$type<InvoiceLineItem[]>().notNull(),
    localAmount: numeric("local_amount", { precision: 24, scale: 2 }).notNull(),
    milestone: text("milestone").notNull(),
    dueDate: text("due_date").notNull(),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("saved"),
    lastEmailedAt: timestamp("last_emailed_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAtColumn("created_at"),
    updatedAt: createdAtColumn("updated_at"),
  },
  (table) => [
    index("invoices_org_created_idx").on(table.organizationId, table.createdAt.desc()),
  ],
);

export const emails = pgTable(
  "emails",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    recipientEmail: text("recipient_email").notNull(),
    recipientName: text("recipient_name").notNull(),
    subject: text("subject").notNull(),
    htmlBody: text("html_body").notNull(),
    textPreview: text("text_preview").notNull().default(""),
    deliveryMode: text("delivery_mode").notNull(),
    status: text("status").notNull(),
    providerMessageId: text("provider_message_id"),
    batchId: text("batch_id").references(() => batches.batchId, {
      onDelete: "set null",
    }),
    invoiceId: text("invoice_id").references(() => invoices.id, {
      onDelete: "set null",
    }),
    invoiceRef: text("invoice_ref"),
    claimLink: text("claim_link"),
    sentAt: createdAtColumn("sent_at"),
  },
  (table) => [
    index("emails_org_sent_idx").on(table.organizationId, table.sentAt.desc()),
    index("emails_batch_idx").on(table.batchId),
  ],
);
