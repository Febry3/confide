import crypto from "node:crypto";
import { z } from "zod";
import { StroopsIntegerSchema } from "../fx/schema";
import {
  FystackStoreStateSchema,
  FystackTransferRecordSchema,
  createEmptyFystackStoreState,
} from "../fystack/schema";
import { AuthStoreStateSchema } from "../auth/schema";
import { InvoiceTemplateSchema, StoredInvoiceSchema } from "../invoices/schema";
import { StoredEmailSchema } from "../email/schema";
import {
  PendingBatchSchema,
  StoredBatchSchema,
  batchOrgId,
} from "../batches/schema";
import { getDb } from "./client";
import {
  auditEvents,
  batchClaims,
  batches,
  emails,
  escrowReleases,
  fystackTransfers,
  fystackWallets,
  invoiceTemplates,
  invoices,
  nullifiers,
  organizationMembers,
  organizations,
  pendingBatches,
  treasuryStubState,
  users,
} from "./schema";
import { seedDefaultTemplatesForOrg } from "./seed-templates";
import { slugifyOrganizationName } from "./slug";

const LegacyEscrowReleaseSchema = z.object({
  escrowContractId: z.string(),
  recipientAddress: z.string(),
  amountStroops: StroopsIntegerSchema,
  claimRefHex: z.string(),
  txHash: z.string(),
  explorerUrl: z.string().url(),
});

export const LegacyStoreSnapshotSchema = z.object({
  batches: z.record(z.string(), StoredBatchSchema).default({}),
  nullifiers: z.record(z.string(), z.boolean()).default({}),
  verifyCount: z.number().int().nonnegative().optional(),
  escrowReleases: z.array(LegacyEscrowReleaseSchema).default([]),
  fystack: FystackStoreStateSchema.default(() => createEmptyFystackStoreState()),
  pendingBatches: z.record(z.string(), PendingBatchSchema).default({}),
  auth: AuthStoreStateSchema.default(() => ({
    users: [],
    organizations: [],
    auditEvents: [],
  })),
  invoiceTemplates: z.array(InvoiceTemplateSchema).default([]),
  invoices: z.array(StoredInvoiceSchema).default([]),
  emails: z.array(StoredEmailSchema).default([]),
});

export type LegacyStoreSnapshot = z.infer<typeof LegacyStoreSnapshotSchema>;

export type LegacyImportSummary = {
  organizations: number;
  users: number;
  memberships: number;
  auditEvents: number;
  fystackWallets: number;
  fystackTransfers: number;
  stubState: number;
  batches: number;
  pendingBatches: number;
  batchClaims: number;
  nullifiers: number;
  escrowReleases: number;
  invoiceTemplates: number;
  invoices: number;
  emails: number;
};

function legacySlug(name: string, id: string): string {
  const idPart = id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slugifyOrganizationName(name)}-${idPart}`.slice(0, 120);
}

export async function importLegacyStoreSnapshot(
  raw: unknown,
): Promise<LegacyImportSummary> {
  const snapshot = LegacyStoreSnapshotSchema.parse(raw);
  const db = await getDb();
  return db.transaction(async (tx) => {
    const summary: LegacyImportSummary = {
      organizations: 0,
      users: 0,
      memberships: 0,
      auditEvents: 0,
      fystackWallets: 0,
      fystackTransfers: 0,
      stubState: 0,
      batches: 0,
      pendingBatches: 0,
      batchClaims: 0,
      nullifiers: 0,
      escrowReleases: 0,
      invoiceTemplates: 0,
      invoices: 0,
      emails: 0,
    };

    for (const org of snapshot.auth.organizations) {
      const inserted = await tx
        .insert(organizations)
        .values({
          id: org.id,
          name: org.name,
          legalName: org.legalName,
          slug: legacySlug(org.name, org.id),
          regions: [],
          policyCapUsd: Math.round(org.defaultPolicyCapUsd),
          strictKyc: false,
          taxId: org.taxId,
          address: org.address,
          createdAt: new Date(org.createdAt),
        })
        .onConflictDoNothing()
        .returning({ id: organizations.id });
      summary.organizations += inserted.length;
    }

    const existingOrgRows = await tx
      .select({ id: organizations.id, legalName: organizations.legalName })
      .from(organizations);
    const orgIds = new Set(existingOrgRows.map((row) => row.id));
    for (const orgId of orgIds) {
      const row = existingOrgRows.find((candidate) => candidate.id === orgId);
      await seedDefaultTemplatesForOrg(tx, orgId, row?.legalName);
    }

    for (const user of snapshot.auth.users) {
      const inserted = await tx
        .insert(users)
        .values({
          id: user.id,
          email: user.email.trim().toLowerCase(),
          name: user.name,
          role: "finance_admin",
          passwordHash: user.passwordHash,
          passwordSalt: user.passwordSalt,
          createdAt: new Date(user.createdAt),
        })
        .onConflictDoNothing()
        .returning({ id: users.id });
      summary.users += inserted.length;
      for (const orgId of user.organizationIds) {
        if (!orgIds.has(orgId)) continue;
        const membership = await tx
          .insert(organizationMembers)
          .values({
            organizationId: orgId,
            userId: user.id,
            role: "finance_admin",
            createdAt: new Date(user.createdAt),
          })
          .onConflictDoNothing()
          .returning({ userId: organizationMembers.userId });
        summary.memberships += membership.length;
      }
    }

    for (const event of snapshot.auth.auditEvents) {
      if (!orgIds.has(event.orgId)) continue;
      const inserted = await tx
        .insert(auditEvents)
        .values({
          id: event.id,
          organizationId: event.orgId,
          action: event.type,
          actorEmail: event.actorEmail,
          actorName: "",
          entityType: "",
          entityId: "",
          summary: event.summary,
          metadata: event.metadata,
          createdAt: new Date(event.createdAt),
        })
        .onConflictDoNothing()
        .returning({ id: auditEvents.id });
      summary.auditEvents += inserted.length;
    }

    for (const template of snapshot.invoiceTemplates) {
      if (!orgIds.has(template.orgId)) continue;
      const inserted = await tx
        .insert(invoiceTemplates)
        .values({
          id: template.id,
          organizationId: template.orgId,
          name: template.name,
          theme: template.theme,
          accentColor: template.accentColor,
          legalHeader: template.legalHeader,
          paymentFooter: template.footer,
          defaultNotes: "",
          isDefault: template.theme === "executive-minimal",
          createdAt: new Date(template.createdAt),
          updatedAt: new Date(template.createdAt),
        })
        .onConflictDoNothing()
        .returning({ id: invoiceTemplates.id });
      summary.invoiceTemplates += inserted.length;
    }

    const templateRows = await tx
      .select({ id: invoiceTemplates.id, organizationId: invoiceTemplates.organizationId })
      .from(invoiceTemplates);
    const templatesByOrg = new Set(
      templateRows.map((row) => `${row.organizationId}:${row.id}`),
    );
    const allTemplateIds = new Set(templateRows.map((row) => row.id));

    for (const invoice of snapshot.invoices) {
      if (!orgIds.has(invoice.orgId)) continue;
      const templateId =
        allTemplateIds.has(invoice.templateId) &&
        templatesByOrg.has(`${invoice.orgId}:${invoice.templateId}`)
          ? invoice.templateId
          : null;
      const inserted = await tx
        .insert(invoices)
        .values({
          id: invoice.id,
          organizationId: invoice.orgId,
          templateId,
          invoiceNumber: invoice.id,
          recipientName: invoice.recipientName,
          recipientEmail: invoice.recipientEmail,
          taxId: invoice.taxId,
          kycVerified: invoice.kycVerified,
          localCurrency: invoice.currency,
          lineItems: invoice.lineItems,
          localAmount: invoice.totalAmount.toFixed(2),
          milestone: invoice.milestone,
          dueDate: invoice.dueDate,
          notes: invoice.notes,
          status: invoice.status,
          lastEmailedAt: invoice.lastEmailedAt ? new Date(invoice.lastEmailedAt) : null,
          createdAt: new Date(invoice.createdAt),
          updatedAt: new Date(invoice.updatedAt),
        })
        .onConflictDoNothing()
        .returning({ id: invoices.id });
      summary.invoices += inserted.length;
    }

    const stubInserted = await tx
      .insert(treasuryStubState)
      .values({
        id: "default",
        xlmBalanceStroops: snapshot.fystack.stub.xlmBalanceStroops,
        usdcBalanceStroops: snapshot.fystack.stub.usdcBalanceStroops,
        usdcTrustlineActive: snapshot.fystack.stub.usdcTrustlineActive,
        transferBehavior: snapshot.fystack.stub.transferBehavior,
        pendingPollsBeforeExecuted: snapshot.fystack.stub.pendingPollsBeforeExecuted,
        updatedAt: new Date(),
      })
      .onConflictDoNothing()
      .returning({ id: treasuryStubState.id });
    summary.stubState += stubInserted.length;

    if (snapshot.fystack.wallet) {
      const wallet = snapshot.fystack.wallet;
      const inserted = await tx
        .insert(fystackWallets)
        .values({
          walletId: wallet.walletId,
          organizationId: null,
          workspaceId: "",
          stellarAddress: wallet.stellarAddress,
          xlmBalanceStroops: snapshot.fystack.stub.xlmBalanceStroops,
          usdcBalanceStroops: snapshot.fystack.stub.usdcBalanceStroops,
          usdcTrustlineActive: snapshot.fystack.stub.usdcTrustlineActive,
          adapterMode: wallet.walletId.includes("stub")
            ? "stub-fystack-mpc-treasury"
            : "fystack-sandbox-mpc",
          stubConfig: snapshot.fystack.stub,
          provisionedAt: new Date(wallet.provisionedAt),
          updatedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ walletId: fystackWallets.walletId });
      summary.fystackWallets += inserted.length;
    }

    const transferMap = new Map<string, z.infer<typeof FystackTransferRecordSchema>>(
      Object.entries(snapshot.fystack.transfers),
    );
    for (const batch of Object.values(snapshot.batches)) {
      if (batch.fystackFunding) {
        transferMap.set(batch.fystackFunding.transferId, batch.fystackFunding);
      }
    }
    for (const pending of Object.values(snapshot.pendingBatches)) {
      transferMap.set(pending.fystackFunding.transferId, pending.fystackFunding);
    }

    for (const transfer of transferMap.values()) {
      const batch = snapshot.batches[transfer.batchRef];
      const pending = snapshot.pendingBatches[transfer.batchRef];
      const organizationId = batch
        ? batchOrgId(batch)
        : pending
          ? batchOrgId(pending)
          : null;
      const inserted = await tx
        .insert(fystackTransfers)
        .values({
          transferId: transfer.transferId,
          idempotencyKey: transfer.idempotencyKey,
          organizationId:
            organizationId && orgIds.has(organizationId) ? organizationId : null,
          batchId: transfer.batchRef,
          walletId: transfer.walletId,
          adapter: transfer.adapter,
          destinationAddress: transfer.destinationAddress,
          amountStroops: transfer.amountStroops,
          assetId: transfer.assetId,
          status: transfer.status,
          txHash: transfer.txHash,
          explorerUrl: transfer.explorerUrl,
          failureReason: transfer.failureReason,
          pollCount: snapshot.fystack.stubTransferPolls[transfer.transferId] ?? 0,
          createdAt: new Date(transfer.createdAt),
          updatedAt: new Date(transfer.updatedAt),
        })
        .onConflictDoNothing()
        .returning({ transferId: fystackTransfers.transferId });
      summary.fystackTransfers += inserted.length;
    }

    for (const batch of Object.values(snapshot.batches)) {
      const orgId = batchOrgId(batch);
      if (!orgIds.has(orgId)) continue;
      const inserted = await tx
        .insert(batches)
        .values({
          batchId: batch.batchId,
          organizationId: orgId,
          merkleRootDecimal: batch.merkleRootDecimal,
          merkleRootHex: batch.merkleRootHex,
          totalUsdcStroops: batch.totalUsdcStroops,
          totalUsdc: batch.totalUsdc,
          escrowAdapter: batch.escrowAdapter,
          escrowContractId: batch.escrowContractId,
          escrowStatus: batch.escrowStatus,
          escrowDeployTxHash: batch.escrowDeployTxHash,
          escrowFundTxHash: batch.escrowFundTxHash,
          escrowExplorerUrl: batch.escrowExplorerUrl,
          sorobanAdapter: batch.sorobanAdapter,
          verifierContractId: batch.verifierContractId,
          commitTxHash: batch.commitTxHash,
          commitExplorerUrl: batch.commitExplorerUrl,
          fystackTransferId: batch.fystackFunding?.transferId ?? null,
          createdAt: new Date(batch.createdAt),
        })
        .onConflictDoNothing()
        .returning({ batchId: batches.batchId });
      summary.batches += inserted.length;
      for (const [index, claim] of batch.claims.entries()) {
        const claimInserted = await tx
          .insert(batchClaims)
          .values({
            id: `${batch.batchId}:${claim.invoiceId}`,
            batchId: batch.batchId,
            invoiceId: claim.invoiceId,
            recipientLabel: claim.recipientLabel,
            recipientEmail: claim.recipientEmail ?? null,
            amountUsdcStroops: claim.amountUsdcStroops,
            amountUsdc: claim.amountUsdc,
            claimToken: claim.claimToken,
            claimLink: claim.claimLink,
            position: index,
          })
          .onConflictDoNothing()
          .returning({ id: batchClaims.id });
        summary.batchClaims += claimInserted.length;
      }
    }

    for (const pending of Object.values(snapshot.pendingBatches)) {
      const orgId = batchOrgId(pending);
      if (!orgIds.has(orgId)) continue;
      const inserted = await tx
        .insert(pendingBatches)
        .values({
          batchId: pending.batchId,
          organizationId: orgId,
          merkleRootDecimal: pending.merkleRootDecimal,
          merkleRootHex: pending.merkleRootHex,
          totalUsdcStroops: pending.totalUsdcStroops,
          totalUsdc: pending.totalUsdc,
          leaves: pending.leaves,
          quotes: pending.quotes,
          escrow: pending.escrow,
          fystackTransferId: pending.fystackFunding.transferId,
          createdAt: new Date(pending.createdAt),
        })
        .onConflictDoNothing()
        .returning({ batchId: pendingBatches.batchId });
      summary.pendingBatches += inserted.length;
    }

    for (const [nullifierHash, spent] of Object.entries(snapshot.nullifiers)) {
      if (!spent) continue;
      const inserted = await tx
        .insert(nullifiers)
        .values({
          nullifierHash,
          batchId: null,
          spentAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ nullifierHash: nullifiers.nullifierHash });
      summary.nullifiers += inserted.length;
    }

    for (const release of snapshot.escrowReleases) {
      const digest = crypto
        .createHash("sha256")
        .update(
          `${release.escrowContractId}:${release.claimRefHex}:${release.txHash}`,
        )
        .digest("hex")
        .slice(0, 16);
      const inserted = await tx
        .insert(escrowReleases)
        .values({
          id: `rel_legacy_${digest}`,
          escrowContractId: release.escrowContractId,
          recipientAddress: release.recipientAddress,
          amountStroops: release.amountStroops,
          claimRefHex: release.claimRefHex,
          txHash: release.txHash,
          explorerUrl: release.explorerUrl,
          createdAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ id: escrowReleases.id });
      summary.escrowReleases += inserted.length;
    }

    const batchRows = await tx
      .select({ batchId: batches.batchId })
      .from(batches);
    const batchIds = new Set(batchRows.map((row) => row.batchId));
    const invoiceRows = await tx
      .select({ id: invoices.id })
      .from(invoices);
    const invoiceIds = new Set(invoiceRows.map((row) => row.id));

    for (const email of snapshot.emails) {
      if (!orgIds.has(email.orgId)) continue;
      const linkedBatchId =
        email.batchId && batchIds.has(email.batchId) ? email.batchId : null;
      const linkedInvoiceId =
        email.invoiceId && invoiceIds.has(email.invoiceId)
          ? email.invoiceId
          : null;
      const inserted = await tx
        .insert(emails)
        .values({
          id: email.id,
          organizationId: email.orgId,
          kind: email.type,
          recipientEmail: email.recipientEmail,
          recipientName: email.recipientName,
          subject: email.subject,
          htmlBody: email.html,
          textPreview: email.text,
          deliveryMode: email.deliveryMode,
          status: email.status,
          providerMessageId: email.providerMessageId,
          batchId: linkedBatchId,
          invoiceId: linkedInvoiceId,
          invoiceRef: email.invoiceId,
          claimLink: email.claimLink,
          sentAt: new Date(email.createdAt),
        })
        .onConflictDoNothing()
        .returning({ id: emails.id });
      summary.emails += inserted.length;
    }

    return summary;
  });
}

export async function importLegacyStoreFile(
  filePath: string,
): Promise<LegacyImportSummary> {
  const fs = await import("node:fs");
  const raw: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return importLegacyStoreSnapshot(raw);
}
