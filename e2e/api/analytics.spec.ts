import path from "node:path";
import { expect, test } from "@playwright/test";
import { generateClaimProof, parseClaimCredential } from "@payroll/zk-compliance";

const batchItems = [
  {
    id: "INV-AN-CLP-001",
    recipientLabel: "Ana Rojas",
    recipientEmail: "ana@example.com",
    localCurrency: "CLP",
    localAmount: 1200000,
    kycVerified: true,
    taxId: "CL-771234",
    milestone: "Analytics batch",
    dueDate: "2026-12-20",
  },
  {
    id: "INV-AN-TRY-002",
    recipientLabel: "Emre Yilmaz",
    recipientEmail: "emre@example.com",
    localCurrency: "TRY",
    localAmount: 42000,
    kycVerified: true,
    taxId: "TR-998812",
    milestone: "Analytics batch",
    dueDate: "2026-12-20",
  },
];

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
  const email = `${label.toLowerCase()}-${stamp}@confide.test`;
  const password = "AnalyticsPass!2026";
  const response = await request.post("/api/auth/register", {
    data: {
      name: `${label} Manager`,
      email,
      password,
      organizationName: `${label} Org ${stamp}`,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return {
    cookie: cookiePair(response),
    org: body.activeOrg as { id: string; name: string },
    email,
    password,
    userId: body.user.id as string,
  };
}

async function loginAndSwitch(
  request: import("@playwright/test").APIRequestContext,
  email: string,
  password: string,
  orgId: string,
) {
  const login = await request.post("/api/auth/login", { data: { email, password } });
  expect(login.status()).toBe(200);
  const switched = await request.post("/api/orgs/switch", {
    headers: { cookie: cookiePair(login) },
    data: { orgId },
  });
  expect(switched.status()).toBe(200);
  return cookiePair(switched);
}

async function createLockedBatch(
  request: import("@playwright/test").APIRequestContext,
  makerCookie: string,
  checkerCookie: string,
) {
  const draftResponse = await request.post("/api/drafts", {
    headers: { cookie: makerCookie },
    data: { source: "manual", items: batchItems },
  });
  expect(draftResponse.status()).toBe(201);
  const draft = await draftResponse.json();
  const submitted = await request.post(`/api/drafts/${draft.id}/submit`, {
    headers: { cookie: makerCookie },
  });
  expect(submitted.status()).toBe(200);
  const approved = await request.post(`/api/drafts/${draft.id}/approve`, {
    headers: { cookie: checkerCookie },
  });
  expect(approved.status()).toBe(200);
  const locked = await request.post(`/api/drafts/${draft.id}/lock`, {
    headers: { cookie: checkerCookie },
  });
  expect(locked.status()).toBe(201);
  return (await locked.json()).batch as {
    batchId: string;
    totalUsdcStroops: string;
    claims: Array<{ invoiceId: string; claimLink: string }>;
  };
}

test.describe("Payroll Analytics & Report Export API", () => {
  test("aggregates exact Stroops, claims, anomalies, CSV exports, audit events and org isolation", async ({ request }) => {
    const maker = await registerOrg(request, "AnalyticsMaker");
    const checker = await registerOrg(request, "AnalyticsChecker");
    const auditor = await registerOrg(request, "AnalyticsAuditor");
    const other = await registerOrg(request, "AnalyticsOther");

    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: checker.email, role: "mpc_approver" },
    });
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: auditor.email, role: "compliance_auditor" },
    });
    const checkerCookie = await loginAndSwitch(
      request,
      checker.email,
      checker.password,
      maker.org.id,
    );
    const auditorCookie = await loginAndSwitch(
      request,
      auditor.email,
      auditor.password,
      maker.org.id,
    );

    const empty = await request.get("/api/analytics", {
      headers: { cookie: auditorCookie },
    });
    expect(empty.status()).toBe(200);
    const emptyBody = await empty.json();
    expect(emptyBody.emptyState).toBe(true);
    expect(emptyBody.totals.totalBatches).toBe(0);
    expect(emptyBody.batches).toEqual([]);

    const unauthenticated = await request.get("/api/analytics", {
      headers: { cookie: "confide_session=invalid" },
    });
    expect(unauthenticated.status()).toBe(401);

    const batch = await createLockedBatch(request, maker.cookie, checkerCookie);

    const clpClaim = batch.claims.find((claim) => claim.invoiceId === "INV-AN-CLP-001");
    expect(clpClaim).toBeTruthy();
    const token = String(clpClaim?.claimLink).split("/claim/")[1] ?? "";
    const credential = parseClaimCredential(token);
    const proof = await generateClaimProof({ credential, recipientAddress, artifacts });
    const claim = await request.post("/api/claims/submit", {
      data: {
        batchId: batch.batchId,
        recipientAddress,
        proof: proof.proof,
        publicSignals: proof.publicSignals,
      },
    });
    expect(claim.status()).toBe(200);

    const unverifiedPayee = await (
      await request.post("/api/payees", {
        headers: { cookie: maker.cookie },
        data: {
          name: "Unverified Vendor",
          email: `unverified-${Date.now()}@example.com`,
          type: "vendor",
          taxId: "",
          kycVerified: false,
          payoutCurrency: "USD",
          defaultGrossAmount: "20000",
        },
      })
    ).json();
    const anomalyDraft = await request.post("/api/drafts", {
      headers: { cookie: maker.cookie },
      data: { payeeIds: [unverifiedPayee.id] },
    });
    expect(anomalyDraft.status()).toBe(201);

    const analyticsResponse = await request.get("/api/analytics", {
      headers: { cookie: auditorCookie },
    });
    expect(analyticsResponse.status()).toBe(200);
    const analytics = await analyticsResponse.json();
    expect(analytics.emptyState).toBe(false);
    expect(analytics.organization.id).toBe(maker.org.id);
    expect(analytics.totals).toMatchObject({
      totalCommittedStroops: "24780000000",
      totalCommittedUsdc: "2478.0000000",
      totalBatches: 1,
      pendingBatches: 0,
      payeesPaid: 2,
      totalClaims: 2,
      claimedClaims: 1,
      claimRatePercent: 50,
      unclaimedStroops: "12180000000",
      unclaimedUsdc: "1218.0000000",
    });
    expect(analytics.totals.averageTimeToClaimSeconds).toBeGreaterThanOrEqual(0);
    expect(analytics.totals.anomalies).toMatchObject({
      total: 2,
      errorCount: 1,
      warningCount: 1,
    });
    expect(analytics.totals.anomalies.byCode).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "MISSING_KYC", count: 1 }),
        expect.objectContaining({ code: "CAP_EXCEEDED", count: 1 }),
      ]),
    );
    expect(analytics.spendByCurrency).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          currency: "CLP",
          localAmount: "1200000",
          totalUsdcStroops: "12600000000",
          batchCount: 1,
        }),
        expect.objectContaining({
          currency: "TRY",
          localAmount: "42000",
          totalUsdcStroops: "12180000000",
          batchCount: 1,
        }),
      ]),
    );
    expect(analytics.monthly).toHaveLength(1);
    expect(analytics.monthly[0].totalUsdcStroops).toBe("24780000000");
    expect(analytics.batches[0]).toMatchObject({
      batchId: batch.batchId,
      totalClaims: 2,
      claimedClaims: 1,
      unclaimedStroops: "12180000000",
      claimRatePercent: 50,
    });
    expect(analytics.anomaliesOverTime.length).toBe(1);

    const otherAnalytics = await (
      await request.get("/api/analytics", { headers: { cookie: other.cookie } })
    ).json();
    expect(otherAnalytics.emptyState).toBe(true);
    expect(otherAnalytics.batches).toEqual([]);

    const batchCsv = await request.get(
      `/api/analytics/export?batchId=${encodeURIComponent(batch.batchId)}`,
      { headers: { cookie: auditorCookie } },
    );
    expect(batchCsv.status()).toBe(200);
    expect(batchCsv.headers()["content-type"]).toContain("text/csv");
    expect(batchCsv.headers()["content-disposition"]).toContain(batch.batchId);
    const csvText = await batchCsv.text();
    expect(csvText).toContain("organization_id,organization_name,batch_id");
    expect(csvText).toContain(batch.batchId);
    expect(csvText).toContain("24780000000");
    expect(csvText).toContain("CLP:1200000;TRY:42000");

    const today = new Date().toISOString().slice(0, 10);
    const rangeCsv = await request.get(
      `/api/analytics/export?from=${today}&to=${today}`,
      { headers: { cookie: auditorCookie } },
    );
    expect(rangeCsv.status()).toBe(200);
    expect(await rangeCsv.text()).toContain(batch.batchId);

    const crossExport = await request.get(
      `/api/analytics/export?batchId=${encodeURIComponent(batch.batchId)}`,
      { headers: { cookie: other.cookie } },
    );
    expect(crossExport.status()).toBe(404);

    const invalidRange = await request.get("/api/analytics/export?from=2026-12-20&to=2026-12-01", {
      headers: { cookie: auditorCookie },
    });
    expect(invalidRange.status()).toBe(400);

    const unauthenticatedExport = await request.get("/api/analytics/export", {
      headers: { cookie: "confide_session=invalid" },
    });
    expect(unauthenticatedExport.status()).toBe(401);

    const printAudit = await request.get("/api/analytics?print=1", {
      headers: { cookie: auditorCookie },
    });
    expect(printAudit.status()).toBe(200);

    const events = await (
      await request.get("/api/audit/events", { headers: { cookie: maker.cookie } })
    ).json();
    const exports = events.events.filter(
      (event: { type: string }) => event.type === "REPORT_EXPORTED",
    );
    expect(exports.length).toBeGreaterThanOrEqual(3);
    expect(exports.some((event: { metadata: { format?: string } }) => event.metadata.format === "print")).toBe(
      true,
    );
  });
});
