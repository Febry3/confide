import { expect, test } from "@playwright/test";
import {
  batchIdToField,
  computePayoutLeaf,
  parseClaimCredential,
  verifyMerkleProof,
} from "@payroll/zk-compliance";

const approvedItems = [
  {
    id: "INV-CLP-001",
    recipientLabel: "Ana Rojas",
    localCurrency: "CLP",
    localAmount: 1200000,
    kycVerified: true,
    taxId: "CL-771234",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
  {
    id: "INV-TRY-002",
    recipientLabel: "Emre Yilmaz",
    localCurrency: "TRY",
    localAmount: 42000,
    kycVerified: true,
    taxId: "TR-998812",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
  {
    id: "INV-IDR-003",
    recipientLabel: "Siti Pratama",
    localCurrency: "IDR",
    localAmount: 18500000,
    kycVerified: true,
    taxId: "VERIFIED-ON-FILE",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
];

const TOTAL_STROOPS = "36435000000";

test.describe("Trustless Work escrow lock, Merkle commit & claim links", () => {
  test("locks exact batch total, commits only Merkle root, and generates valid private claim links", async ({ request }) => {
    const response = await request.post("/api/batches/lock", {
      data: {
        items: approvedItems,
        fundingTotalStroops: TOTAL_STROOPS,
      },
    });
    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.batchId).toMatch(/^batch-/);
    expect(body.totalUsdcStroops).toBe(TOTAL_STROOPS);
    expect(body.totalUsdc).toBe("3643.5000000");
    expect(body.merkleRootHex).toMatch(/^[0-9a-f]{64}$/);
    expect(body.escrow).toMatchObject({
      adapter: "stub-trustless-work",
      status: "funded",
    });
    expect(body.escrow.explorerUrl).toContain("https://stellar.expert/explorer/testnet/tx/");
    expect(body.verifier).toMatchObject({ adapter: "stub-soroban-rpc" });
    expect(body.verifier.explorerUrl).toContain("https://stellar.expert/explorer/testnet/tx/");
    expect(body.claims).toHaveLength(3);

    const committedJson = JSON.stringify(body.verifier.committedData);
    expect(committedJson).not.toContain("Ana Rojas");
    expect(committedJson).not.toContain("Emre Yilmaz");
    expect(committedJson).not.toContain("Siti Pratama");
    expect(committedJson).not.toContain("INV-CLP-001");
    expect(committedJson).not.toContain("1200000");
    expect(body.verifier.committedData).toEqual({
      batchId: body.batchId,
      merkleRootHex: body.merkleRootHex,
      escrowContractId: body.escrow.contractId,
      verifierContractId: body.verifier.contractId,
      totalAmountStroops: TOTAL_STROOPS,
    });

    const expectedAmounts: Record<string, string> = {
      "INV-CLP-001": "12600000000",
      "INV-TRY-002": "12180000000",
      "INV-IDR-003": "11655000000",
    };
    const seenSecrets = new Set<string>();
    for (const claim of body.claims) {
      expect(claim.claimLink).toMatch(/\/claim\/[A-Za-z0-9_-]+$/);
      const token = claim.claimLink.split("/claim/")[1];
      expect(token).toBeTruthy();
      const credential = parseClaimCredential(token ?? "");
      expect(credential.batchId).toBe(body.batchId);
      expect(credential.invoiceId).toBe(claim.invoiceId);
      expect(credential.batchIdField).toBe(batchIdToField(body.batchId).toString());
      expect(credential.amountUsdcStroops).toBe(expectedAmounts[claim.invoiceId]);
      expect(credential.kycVerified).toBe(true);
      expect(credential.pathElements).toHaveLength(20);
      expect(credential.merkleRoot).toBe(BigInt(`0x${body.merkleRootHex}`).toString());
      const leaf = computePayoutLeaf({
        secret: credential.secret,
        amountUsdcStroops: credential.amountUsdcStroops,
        kycVerified: true,
        batchId: credential.batchIdField,
      });
      expect(
        verifyMerkleProof({
          leaf,
          root: credential.merkleRoot,
          pathElements: credential.pathElements,
          pathIndices: credential.pathIndices,
        }),
      ).toBe(true);
      expect(seenSecrets.has(credential.secret)).toBe(false);
      seenSecrets.add(credential.secret);
    }

    const detailResponse = await request.get(`/api/batches/${body.batchId}`);
    expect(detailResponse.status()).toBe(200);
    const detail = await detailResponse.json();
    expect(detail).toMatchObject({
      batchId: body.batchId,
      merkleRootHex: body.merkleRootHex,
      totalUsdcStroops: TOTAL_STROOPS,
      claimCount: 3,
    });
    expect(detail.claims).toBeUndefined();
    expect(JSON.stringify(detail)).not.toContain("Ana Rojas");
    expect(JSON.stringify(detail)).not.toContain("claimToken");
  });

  test("blocks batch lock on unresolved blocking errors", async ({ request }) => {
    const response = await request.post("/api/batches/lock", {
      data: {
        items: [{ ...approvedItems[0], id: "INV-BLOCKED", kycVerified: false, taxId: "" }],
        fundingTotalStroops: "12600000000",
      },
    });
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.error.code).toBe("BLOCKING_ANOMALIES");
    expect(body.error.details.join(" ")).toContain("MISSING_KYC");
  });

  test("blocks batch lock on solvency mismatch", async ({ request }) => {
    const response = await request.post("/api/batches/lock", {
      data: {
        items: approvedItems,
        fundingTotalStroops: "36434999999",
      },
    });
    expect(response.status()).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("SOLVENCY_MISMATCH");
  });

  test("blocks batch lock on stale oracle quote", async ({ request }) => {
    const response = await request.post("/api/batches/lock", {
      data: {
        items: [
          {
            id: "INV-STALE-LOCK",
            recipientLabel: "Stale Corp",
            localCurrency: "XST",
            localAmount: 100,
            kycVerified: true,
            taxId: "TX-STALE",
            milestone: "Stale lock test",
          },
        ],
        fundingTotalStroops: "1000000000",
      },
    });
    expect(response.status()).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("INVALID_FX_QUOTES");
    expect(body.error.details.join(" ")).toContain("QUOTE_STALE");
  });

  test("rejects duplicate batch commitment", async ({ request }) => {
    const batchId = `batch-dup-${Date.now()}`;
    const first = await request.post("/api/batches/lock", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(first.status()).toBe(201);
    const second = await request.post("/api/batches/lock", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(second.status()).toBe(409);
    expect((await second.json()).error.code).toBe("BATCH_EXISTS");
  });
});
