import { expect, test } from "@playwright/test";
import { indonesianPph21Estimator } from "../../apps/web/lib/tax/pph21";
import type { PayeeTaxProfile } from "../../apps/web/lib/payees/schema";

const baseProfile: PayeeTaxProfile = {
  residentStatus: "resident",
  maritalStatus: "single",
  dependents: 0,
  npwpPresent: true,
  employmentType: "employee",
};

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  return raw.split(";")[0] ?? "";
}

async function registerOrg(request: import("@playwright/test").APIRequestContext, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `${label.toLowerCase()}-${stamp}@confide.test`;
  const password = "TaxPass!2026";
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
  return { cookie: cookiePair(response), org: body.activeOrg as { id: string; name: string }, email, password };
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

test.describe("Indonesian PPh 21 withholding estimator", () => {
  test("pure calculator covers TER categories, non-resident, freelancer and no-NPWP rules", () => {
    const categoryA = indonesianPph21Estimator.estimate({
      grossAmount: "10000000",
      profile: baseProfile,
      currency: "IDR",
    });
    expect(categoryA).toMatchObject({
      isEstimate: true,
      category: "TER_CATEGORY_A",
      grossLocalAmount: "10000000.00",
      withheldLocalAmount: "200000.00",
      netLocalAmount: "9800000.00",
    });
    expect(categoryA.basis).toContain("TER Category A");
    expect(categoryA.source).toContain("PMK 168");

    const categoryB = indonesianPph21Estimator.estimate({
      grossAmount: "6500000",
      profile: { ...baseProfile, maritalStatus: "married", dependents: 1 },
      currency: "IDR",
    });
    expect(categoryB).toMatchObject({
      category: "TER_CATEGORY_B",
      withheldLocalAmount: "16250.00",
      netLocalAmount: "6483750.00",
    });

    const categoryC = indonesianPph21Estimator.estimate({
      grossAmount: "6500000",
      profile: { ...baseProfile, maritalStatus: "married", dependents: 3 },
      currency: "IDR",
    });
    expect(categoryC).toMatchObject({
      category: "TER_CATEGORY_C",
      withheldLocalAmount: "0.00",
      netLocalAmount: "6500000.00",
    });

    const noNpwp = indonesianPph21Estimator.estimate({
      grossAmount: "10000000",
      profile: { ...baseProfile, npwpPresent: false },
      currency: "IDR",
    });
    expect(noNpwp).toMatchObject({
      category: "TER_CATEGORY_A",
      withheldLocalAmount: "240000.00",
      netLocalAmount: "9760000.00",
    });
    expect(noNpwp.basis).toContain("no-NPWP surcharge");

    const nonResident = indonesianPph21Estimator.estimate({
      grossAmount: "10000000",
      profile: { ...baseProfile, residentStatus: "non_resident" },
      currency: "IDR",
    });
    expect(nonResident).toMatchObject({
      category: "NON_RESIDENT_20_PERCENT",
      withheldLocalAmount: "2000000.00",
      netLocalAmount: "8000000.00",
    });

    const freelancer = indonesianPph21Estimator.estimate({
      grossAmount: "10000000",
      profile: { ...baseProfile, employmentType: "freelancer" },
      currency: "IDR",
    });
    expect(freelancer).toMatchObject({
      category: "FREELANCER_50DPP",
      withheldLocalAmount: "250000.00",
      netLocalAmount: "9750000.00",
    });

    const freelancerNoNpwp = indonesianPph21Estimator.estimate({
      grossAmount: "10000000",
      profile: { ...baseProfile, employmentType: "freelancer", npwpPresent: false },
      currency: "IDR",
    });
    expect(freelancerNoNpwp).toMatchObject({
      withheldLocalAmount: "300000.00",
      netLocalAmount: "9700000.00",
    });
  });

  test("disabled by default; enabled org uses net as Payout Leaf, tracks off-chain liability and exports withheld", async ({ request }) => {
    const reset = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(reset.status()).toBe(200);
    const maker = await registerOrg(request, "TaxMaker");
    const checker = await registerOrg(request, "TaxChecker");
    const auditor = await registerOrg(request, "TaxAuditor");
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: checker.email, role: "mpc_approver" },
    });
    await request.post("/api/members", {
      headers: { cookie: maker.cookie },
      data: { email: auditor.email, role: "compliance_auditor" },
    });
    const checkerCookie = await loginAndSwitch(request, checker.email, checker.password, maker.org.id);
    const auditorCookie = await loginAndSwitch(request, auditor.email, auditor.password, maker.org.id);

    const initialOrg = await (
      await request.get("/api/orgs/active", { headers: { cookie: maker.cookie } })
    ).json();
    expect(initialOrg.org.taxEstimatorEnabled).toBe(false);

    const payeeResponse = await request.post("/api/payees", {
      headers: { cookie: maker.cookie },
      data: {
        name: "Siti Pratama",
        email: `siti-tax-${Date.now()}@example.com`,
        type: "employee",
        taxId: "ID-554321",
        kycVerified: true,
        payoutCurrency: "IDR",
        defaultGrossAmount: "10000000",
        taxProfile: baseProfile,
      },
    });
    expect(payeeResponse.status()).toBe(201);
    const payee = await payeeResponse.json();

    const disabledDraft = await request.post("/api/drafts", {
      headers: { cookie: maker.cookie },
      data: { payeeIds: [payee.id] },
    });
    expect(disabledDraft.status()).toBe(201);
    const disabledDraftBody = await disabledDraft.json();
    expect(disabledDraftBody.taxSummary).toBeNull();
    expect(disabledDraftBody.items[0]).toMatchObject({
      localAmount: 10000000,
      localCurrency: "IDR",
    });
    expect(disabledDraftBody.items[0].taxWithheldLocalAmount).toBeUndefined();

    const auditorPatch = await request.patch("/api/orgs/active", {
      headers: { cookie: auditorCookie },
      data: { taxEstimatorEnabled: true },
    });
    expect(auditorPatch.status()).toBe(403);

    const enabled = await request.patch("/api/orgs/active", {
      headers: { cookie: maker.cookie },
      data: { taxEstimatorEnabled: true },
    });
    expect(enabled.status()).toBe(200);
    expect((await enabled.json()).org.taxEstimatorEnabled).toBe(true);

    const draftResponse = await request.post("/api/drafts", {
      headers: { cookie: maker.cookie },
      data: { payeeIds: [payee.id] },
    });
    expect(draftResponse.status()).toBe(201);
    const draft = await draftResponse.json();
    expect(draft.taxSummary).toMatchObject({
      isEstimate: true,
      totalGrossLocalAmount: "10000000.00",
      totalWithheldLocalAmount: "200000.00",
      totalNetLocalAmount: "9800000.00",
      currency: "IDR",
    });
    expect(draft.taxSummary.basis).toContain("off-chain tax liability");
    expect(draft.taxSummary.payees[0]).toMatchObject({
      category: "TER_CATEGORY_A",
      grossLocalAmount: "10000000.00",
      withheldLocalAmount: "200000.00",
      netLocalAmount: "9800000.00",
    });
    expect(draft.items[0]).toMatchObject({
      grossLocalAmount: 10000000,
      taxWithheldLocalAmount: 200000,
      taxCategory: "TER_CATEGORY_A",
      localAmount: 9800000,
    });

    const submitted = await request.post(`/api/drafts/${draft.id}/submit`, {
      headers: { cookie: maker.cookie },
    });
    expect(submitted.status()).toBe(200);
    const submittedBody = await submitted.json();
    expect(submittedBody.totalUsdcStroops).toBe("6174000000");
    expect(submittedBody.totalUsdc).toBe("617.4000000");
    expect(submittedBody.solvencyBalanced).toBe(true);
    expect(submittedBody.taxSummary.totalWithheldLocalAmount).toBe("200000.00");

    const approved = await request.post(`/api/drafts/${draft.id}/approve`, {
      headers: { cookie: checkerCookie },
    });
    expect(approved.status()).toBe(200);
    const locked = await request.post(`/api/drafts/${draft.id}/lock`, {
      headers: { cookie: checkerCookie },
    });
    expect(locked.status()).toBe(201);
    const lockedBody = await locked.json();
    expect(lockedBody.batch.totalUsdcStroops).toBe("6174000000");
    expect(lockedBody.batch.totalUsdc).toBe("617.4000000");
    expect(lockedBody.draft.taxSummary.totalWithheldLocalAmount).toBe("200000.00");
    expect(JSON.stringify(lockedBody.batch.verifier.committedData)).not.toContain("200000");
    expect(lockedBody.batch.fystack.amountStroops).toBe("6174000000");

    const csvResponse = await request.get(
      `/api/analytics/export?batchId=${encodeURIComponent(lockedBody.batch.batchId)}`,
      { headers: { cookie: auditorCookie } },
    );
    expect(csvResponse.status()).toBe(200);
    const csv = await csvResponse.text();
    const header = csv.split("\n")[0] ?? "";
    expect(header).toContain("tax_withheld_total");
    const row = csv.split("\n")[1] ?? "";
    expect(row.endsWith("200000.00")).toBe(true);
    expect(row).not.toContain("10000000.00");
  });
});
