import path from "node:path";
import { expect, test } from "@playwright/test";
import { generateClaimProof, parseClaimCredential } from "@payroll/zk-compliance";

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
const recipientAddress = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const artifacts = {
  wasm: path.resolve(__dirname, "../../circom/build/payroll_compliance_js/payroll_compliance.wasm"),
  zkey: path.resolve(__dirname, "../../circom/build/payroll_compliance_final.zkey"),
};

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  return raw.split(";")[0] ?? "";
}

async function registerOrg(request: import("@playwright/test").APIRequestContext, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const response = await request.post("/api/auth/register", {
    data: {
      name: `${label} Manager`,
      email: `${label.toLowerCase()}-${stamp}@confide.test`,
      password: "DashboardPass!2026",
      organizationName: `${label} Org ${stamp}`,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return { cookie: cookiePair(response), org: body.activeOrg as { id: string; name: string } };
}

test.describe("Executive dashboard, persistent ledger, compliance audit & attestation APIs", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test("scopes locked batches to organization, computes live progress, FX strip, checklist and audit events", async ({ request }) => {
    const { cookie, org } = await registerOrg(request, "Ledger");

    const emptySummary = await request.get("/api/dashboard/summary", { headers: { cookie } });
    expect(emptySummary.status()).toBe(200);
    const emptyBody = await emptySummary.json();
    expect(emptyBody.organization.id).toBe(org.id);
    expect(emptyBody.kpis.totalCommittedStroops).toBe("0");
    expect(emptyBody.kpis.totalBatchCount).toBe(0);
    expect(emptyBody.recentBatches).toEqual([]);
    expect(emptyBody.checklist.find((step: { id: string }) => step.id === "escrow_locked").complete).toBe(false);
    expect(emptyBody.fxStrip.map((item: { currency: string }) => item.currency)).toEqual([
      "CLP",
      "TRY",
      "IDR",
      "USD",
    ]);

    const batchId = `batch-dash-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      headers: { cookie },
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(201);
    const lockBody = await lock.json();

    const batches = await request.get("/api/batches", { headers: { cookie } });
    expect(batches.status()).toBe(200);
    const batchList = await batches.json();
    expect(batchList.organization.id).toBe(org.id);
    expect(batchList.batches).toHaveLength(1);
    expect(batchList.batches[0]).toMatchObject({
      batchId,
      orgId: org.id,
      status: "locked",
      totalUsdcStroops: TOTAL_STROOPS,
      progress: { claimedCount: 0, totalClaims: 3, percent: 0 },
    });

    const summary = await request.get("/api/dashboard/summary", { headers: { cookie } });
    expect(summary.status()).toBe(200);
    const body = await summary.json();
    expect(body.kpis).toMatchObject({
      totalCommittedStroops: TOTAL_STROOPS,
      totalCommittedUsdc: "3643.5000000",
      totalClaims: 3,
      claimedCount: 0,
      lockedBatchCount: 1,
      pendingBatchCount: 0,
      totalBatchCount: 1,
    });
    expect(body.recentBatches[0].batchId).toBe(batchId);
    expect(body.checklist.find((step: { id: string }) => step.id === "escrow_locked").complete).toBe(true);
    expect(body.fxStrip.find((item: { currency: string }) => item.currency === "CLP").available).toBe(true);
    expect(body.auditLog.map((event: { type: string }) => event.type)).toEqual(
      expect.arrayContaining(["BATCH_LOCKED", "MPC_FUNDING_EXECUTED"]),
    );

    const attestationResponse = await request.get(`/api/batches/${batchId}/attestation`, {
      headers: { cookie },
    });
    expect(attestationResponse.status()).toBe(200);
    expect(attestationResponse.headers()["content-disposition"]).toContain("attachment");
    const attestationText = await attestationResponse.text();
    const attestation = JSON.parse(attestationText);
    expect(attestation).toMatchObject({
      organizationId: org.id,
      organizationName: org.name,
      batchId,
      merkleRootHex: lockBody.merkleRootHex,
      merkleRoot: lockBody.merkleRootHex,
      escrowContractId: lockBody.escrow.contractId,
      verifierContractId: lockBody.verifier.contractId,
      fystackTransferId: lockBody.fystack.transferId,
      fystackIdempotencyKey: lockBody.fystack.idempotencyKey,
      kycEnforced: true,
      leakedSalaryBytes: 0,
      spentNullifierCount: 0,
      totalClaims: 3,
      claimedCount: 0,
    });
    for (const forbidden of [
      "Ana Rojas",
      "Emre Yilmaz",
      "Siti Pratama",
      "INV-CLP-001",
      "INV-TRY-002",
      "INV-IDR-003",
      "1200000",
      "12600000000",
      "claimToken",
      "claimLink",
      "/claim/",
    ]) {
      expect(attestationText).not.toContain(forbidden);
    }

    const clpClaim = lockBody.claims.find(
      (claim: { invoiceId: string }) => claim.invoiceId === "INV-CLP-001",
    );
    const token = String(clpClaim.claimLink).split("/claim/")[1] ?? "";
    const credential = parseClaimCredential(token);
    const proof = await generateClaimProof({ credential, recipientAddress, artifacts });
    const claim = await request.post("/api/claims/submit", {
      headers: { cookie },
      data: {
        batchId,
        recipientAddress,
        proof: proof.proof,
        publicSignals: proof.publicSignals,
      },
    });
    expect(claim.status()).toBe(200);

    const afterClaim = await request.get("/api/batches", { headers: { cookie } });
    const afterClaimBody = await afterClaim.json();
    expect(afterClaimBody.batches[0].progress).toMatchObject({
      claimedCount: 1,
      totalClaims: 3,
    });
    const afterSummary = await (await request.get("/api/dashboard/summary", { headers: { cookie } })).json();
    expect(afterSummary.kpis).toMatchObject({
      claimedCount: 1,
      verifiedClaims: 1,
      claimCompletionPercent: 33.3,
    });
    const afterAttestation = await (
      await request.get(`/api/batches/${batchId}/attestation`, { headers: { cookie } })
    ).json();
    expect(afterAttestation.spentNullifierCount).toBe(1);
    expect(afterAttestation.claimedCount).toBe(1);
    expect(afterAttestation.spentNullifierHashes).toHaveLength(1);
    expect(afterAttestation.spentNullifierHashes[0]).toMatch(/^[0-9a-f]{64}$/);
  });

  test("isolates batches, ledger and attestation between organizations", async ({ request }) => {
    const first = await registerOrg(request, "IsolatedA");
    const second = await registerOrg(request, "IsolatedB");
    const batchId = `batch-iso-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      headers: { cookie: first.cookie },
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(201);

    const firstList = await (await request.get("/api/batches", { headers: { cookie: first.cookie } })).json();
    expect(firstList.batches.map((batch: { batchId: string }) => batch.batchId)).toContain(batchId);

    const secondList = await (await request.get("/api/batches", { headers: { cookie: second.cookie } })).json();
    expect(secondList.batches).toEqual([]);

    const leakedAttestation = await request.get(`/api/batches/${batchId}/attestation`, {
      headers: { cookie: second.cookie },
    });
    expect(leakedAttestation.status()).toBe(404);

    const leakedDetail = await request.get(`/api/dashboard/batches/${batchId}`, {
      headers: { cookie: second.cookie },
    });
    expect(leakedDetail.status()).toBe(404);

    const publicDetail = await request.get(`/api/batches/${batchId}`);
    expect(publicDetail.status()).toBe(200);
    const publicText = await publicDetail.text();
    expect(publicText).not.toContain("Ana Rojas");
    expect(publicText).not.toContain("claimLink");
  });

  test("includes pending-approval batches in the organization ledger and dashboard summary", async ({ request }) => {
    await request.put("/api/treasury/stub-state", {
      data: { reset: true, transferBehavior: "pending", pendingPollsBeforeExecuted: 1 },
    });
    const { cookie } = await registerOrg(request, "Pending");
    const batchId = `batch-pending-dash-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      headers: { cookie },
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(202);

    const list = await (await request.get("/api/dashboard/batches", { headers: { cookie } })).json();
    expect(list.batches).toHaveLength(1);
    expect(list.batches[0]).toMatchObject({
      batchId,
      status: "pending",
      fystack: { status: "PENDING_APPROVAL" },
    });

    const summary = await (await request.get("/api/dashboard/summary", { headers: { cookie } })).json();
    expect(summary.kpis).toMatchObject({
      lockedBatchCount: 0,
      pendingBatchCount: 1,
      totalBatchCount: 1,
      totalCommittedStroops: "0",
    });

    const detail = await request.get(`/api/dashboard/batches/${batchId}`, { headers: { cookie } });
    expect(detail.status()).toBe(200);
    const detailBody = await detail.json();
    expect(detailBody.status).toBe("pending");
    expect(detailBody.claims).toEqual([]);
    await request.put("/api/treasury/stub-state", { data: { reset: true } });
  });
});
