import { readStore } from "../store";
import { batchOrgId } from "../batches/schema";
import { getOrganizationById, getDemoOrganization } from "../auth/service";
import type { Organization } from "../auth/schema";
import { getTreasuryWallet } from "../fystack/service";
import type { TreasuryWalletSummary } from "../fystack/schema";
import { formatStroops } from "../fx/math";
import {
  TreasuryConsoleResponseSchema,
  FundingTransferLedgerItemSchema,
} from "./schema";
import type { TreasuryConsoleResponse } from "./schema";

async function resolveOrganization(orgId: string): Promise<Organization> {
  return (await getOrganizationById(orgId)) ?? (await getDemoOrganization());
}

export async function getTreasuryConsoleData(
  orgId: string,
  walletLoader: () => Promise<TreasuryWalletSummary> = getTreasuryWallet,
): Promise<TreasuryConsoleResponse> {
  const organization = await resolveOrganization(orgId);
  const store = readStore();
  let wallet: TreasuryWalletSummary | null = null;
  try {
    wallet = await walletLoader();
  } catch {
    wallet = null;
  }
  const transfers: import("./schema").FundingTransferLedgerItem[] = [];
  for (const batch of Object.values(store.batches)) {
    if (batchOrgId(batch) !== organization.id || !batch.fystackFunding) continue;
    const funding = batch.fystackFunding;
    transfers.push(
      FundingTransferLedgerItemSchema.parse({
        batchId: batch.batchId,
        batchStatus: "locked",
        transferId: funding.transferId,
        idempotencyKey: funding.idempotencyKey,
        amountStroops: funding.amountStroops,
        amountUsdc: formatStroops(BigInt(funding.amountStroops)),
        status: funding.status,
        txHash: funding.txHash,
        explorerUrl: funding.explorerUrl,
        destinationAddress: funding.destinationAddress,
        createdAt: funding.createdAt,
        updatedAt: funding.updatedAt,
      }),
    );
  }
  for (const batch of Object.values(store.pendingBatches)) {
    if (batchOrgId(batch) !== organization.id || !batch.fystackFunding) continue;
    const funding = batch.fystackFunding;
    transfers.push(
      FundingTransferLedgerItemSchema.parse({
        batchId: batch.batchId,
        batchStatus: "pending",
        transferId: funding.transferId,
        idempotencyKey: funding.idempotencyKey,
        amountStroops: funding.amountStroops,
        amountUsdc: formatStroops(BigInt(funding.amountStroops)),
        status: funding.status,
        txHash: funding.txHash,
        explorerUrl: funding.explorerUrl,
        destinationAddress: funding.destinationAddress,
        createdAt: funding.createdAt,
        updatedAt: funding.updatedAt,
      }),
    );
  }
  transfers.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  return TreasuryConsoleResponseSchema.parse({
    organization,
    wallet,
    transfers,
  });
}
