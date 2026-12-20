import { expect, test } from "@playwright/test";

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
      password: "PayeePass!2026",
      organizationName: `${label} Org ${stamp}`,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return { cookie: cookiePair(response), org: body.activeOrg as { id: string; name: string } };
}

test.describe("Payee Directory API", () => {
  test("CRUD, uniqueness, search, deactivate/reactivate, audit log and org isolation", async ({ request }) => {
    const { cookie, org } = await registerOrg(request, "Payees");
    const other = await registerOrg(request, "PayeesOther");

    const created = await request.post("/api/payees", {
      headers: { cookie },
      data: {
        name: "Ana Rojas",
        email: "Ana.Rojas@Example.com",
        type: "employee",
        taxId: "CL-771234",
        kycVerified: true,
        payoutCurrency: "clp",
        defaultGrossAmount: "1200000.00",
      },
    });
    expect(created.status()).toBe(201);
    const payee = await created.json();
    expect(payee).toMatchObject({
      orgId: org.id,
      name: "Ana Rojas",
      email: "ana.rojas@example.com",
      type: "employee",
      taxId: "CL-771234",
      kycVerified: true,
      payoutCurrency: "CLP",
      defaultGrossAmount: "1200000.00",
      active: true,
    });

    const duplicate = await request.post("/api/payees", {
      headers: { cookie },
      data: {
        name: "Ana Duplicate",
        email: "ana.rojas@example.com",
        payoutCurrency: "CLP",
        defaultGrossAmount: 500,
      },
    });
    expect(duplicate.status()).toBe(409);
    expect((await duplicate.json()).error.code).toBe("PAYEE_EMAIL_EXISTS");

    const validation = await request.post("/api/payees", {
      headers: { cookie },
      data: { name: "", email: "not-an-email", payoutCurrency: "XX", defaultGrossAmount: -5 },
    });
    expect(validation.status()).toBe(400);
    expect((await validation.json()).error.code).toBe("VALIDATION_FAILED");

    const second = await request.post("/api/payees", {
      headers: { cookie },
      data: {
        name: "Emre Yilmaz",
        email: "emre@example.com",
        type: "freelance-vendor",
        payoutCurrency: "TRY",
        defaultGrossAmount: "42000",
      },
    });
    expect(second.status()).toBe(400);

    const vendor = await request.post("/api/payees", {
      headers: { cookie },
      data: {
        name: "Emre Yilmaz",
        email: "emre@example.com",
        type: "vendor",
        payoutCurrency: "TRY",
        defaultGrossAmount: "42000",
        kycVerified: false,
      },
    });
    expect(vendor.status()).toBe(201);
    const vendorBody = await vendor.json();
    expect(vendorBody.defaultGrossAmount).toBe("42000.00");

    const search = await request.get("/api/payees?search=ana", { headers: { cookie } });
    expect(search.status()).toBe(200);
    expect((await search.json()).payees).toHaveLength(1);

    const updated = await request.patch(`/api/payees/${payee.id}`, {
      headers: { cookie },
      data: { name: "Ana Rojas Silva", defaultGrossAmount: "1350000.50", kycVerified: true },
    });
    expect(updated.status()).toBe(200);
    expect((await updated.json())).toMatchObject({
      name: "Ana Rojas Silva",
      defaultGrossAmount: "1350000.50",
    });

    const deactivated = await request.post(`/api/payees/${payee.id}/active`, {
      headers: { cookie },
      data: { active: false },
    });
    expect(deactivated.status()).toBe(200);
    expect((await deactivated.json()).active).toBe(false);

    const activeOnly = await request.get("/api/payees?active=true", { headers: { cookie } });
    expect((await activeOnly.json()).payees.map((p: { id: string }) => p.id)).toEqual([vendorBody.id]);

    const reactivated = await request.post(`/api/payees/${payee.id}/active`, {
      headers: { cookie },
      data: { active: true },
    });
    expect(reactivated.status()).toBe(200);
    expect((await reactivated.json()).active).toBe(true);

    const otherList = await request.get("/api/payees", { headers: { cookie: other.cookie } });
    expect(otherList.status()).toBe(200);
    expect((await otherList.json()).payees).toEqual([]);

    const crossRead = await request.get(`/api/payees/${payee.id}`, {
      headers: { cookie: other.cookie },
    });
    expect(crossRead.status()).toBe(404);

    const crossUpdate = await request.patch(`/api/payees/${payee.id}`, {
      headers: { cookie: other.cookie },
      data: { name: "Hijacked" },
    });
    expect(crossUpdate.status()).toBe(404);

    const crossDeactivate = await request.post(`/api/payees/${payee.id}/active`, {
      headers: { cookie: other.cookie },
      data: { active: false },
    });
    expect(crossDeactivate.status()).toBe(404);

    const anonymous = await request.get("/api/payees", {
      headers: { cookie: "confide_session=invalid" },
    });
    expect(anonymous.status()).toBe(401);

    const events = await request.get("/api/audit/events", { headers: { cookie } });
    const types = (await events.json()).events.map((event: { type: string }) => event.type);
    expect(types).toEqual(
      expect.arrayContaining([
        "PAYEE_CREATED",
        "PAYEE_UPDATED",
        "PAYEE_DEACTIVATED",
        "PAYEE_REACTIVATED",
      ]),
    );
  });

  test("CSV import returns row-level errors with no partial import, then imports valid roster", async ({ request }) => {
    const { cookie } = await registerOrg(request, "PayeeImport");
    const badCsv = [
      "name,email,type,tax_id,kyc_verified,payout_currency,default_gross_amount",
      "Valid Person,valid@example.com,contractor,TX-1,true,USD,100.00",
      "Bad Email,not-an-email,contractor,TX-2,true,USD,50.00",
      "Bad Currency,Bad Currency,employee,TX-3,true,US,25.00",
      "Valid Person,valid@example.com,vendor,TX-4,true,USD,10.00",
    ].join("\n");
    const failed = await request.post("/api/payees/import", {
      headers: { cookie },
      data: { csv: badCsv },
    });
    expect(failed.status()).toBe(400);
    const failedBody = await failed.json();
    expect(failedBody.error.code).toBe("VALIDATION_FAILED");
    expect(failedBody.error.rowErrors.length).toBeGreaterThanOrEqual(3);
    expect(failedBody.error.rowErrors.map((e: { row: number }) => e.row)).toEqual(
      expect.arrayContaining([2, 3, 4]),
    );
    const afterFail = await request.get("/api/payees", { headers: { cookie } });
    expect((await afterFail.json()).payees).toEqual([]);

    const goodCsv = [
      "name,email,type,tax_id,kyc_verified,payout_currency,default_gross_amount",
      "Siti Pratama,siti@example.com,contractor,ID-554321,true,IDR,18500000",
      "Aurora Studio,billing@aurora.example,vendor,US-4421,false,USD,2500.50",
    ].join("\n");
    const imported = await request.post("/api/payees/import", {
      headers: { cookie },
      data: { csv: goodCsv },
    });
    expect(imported.status()).toBe(201);
    const importedBody = await imported.json();
    expect(importedBody.imported).toBe(2);
    expect(importedBody.payees.map((p: { email: string }) => p.email)).toEqual([
      "siti@example.com",
      "billing@aurora.example",
    ]);
    const list = await request.get("/api/payees", { headers: { cookie } });
    expect((await list.json()).payees).toHaveLength(2);

    const events = await request.get("/api/audit/events", { headers: { cookie } });
    expect(
      (await events.json()).events.map((event: { type: string }) => event.type),
    ).toContain("PAYEE_IMPORTED");
  });

  test("starting a payroll run maps payees through the deterministic validator", async ({ request }) => {
    const { cookie } = await registerOrg(request, "PayeeRun");
    const verified = await (
      await request.post("/api/payees", {
        headers: { cookie },
        data: {
          name: "Ana Rojas",
          email: "ana-run@example.com",
          type: "employee",
          taxId: "CL-771234",
          kycVerified: true,
          payoutCurrency: "CLP",
          defaultGrossAmount: "1200000",
        },
      })
    ).json();
    const unverified = await (
      await request.post("/api/payees", {
        headers: { cookie },
        data: {
          name: "Unverified Vendor",
          email: "unverified@example.com",
          type: "vendor",
          taxId: "",
          kycVerified: false,
          payoutCurrency: "USD",
          defaultGrossAmount: "20000",
        },
      })
    ).json();

    const blocked = await request.post("/api/payees/start-run", {
      headers: { cookie },
      data: { payeeIds: [verified.id, unverified.id] },
    });
    expect(blocked.status()).toBe(200);
    const blockedBody = await blocked.json();
    expect(blockedBody.items).toHaveLength(2);
    expect(blockedBody.items[0].anomalies).toEqual([]);
    expect(blockedBody.items[1].anomalies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "MISSING_KYC", severity: "error" }),
        expect.objectContaining({ code: "CAP_EXCEEDED", severity: "warning" }),
      ]),
    );
    expect(blockedBody.summary.errorCount).toBeGreaterThan(0);

    const ok = await request.post("/api/payees/start-run", {
      headers: { cookie },
      data: { payeeIds: [verified.id] },
    });
    expect(ok.status()).toBe(200);
    const okBody = await ok.json();
    expect(okBody.summary).toMatchObject({ count: 1, errorCount: 0, warningCount: 0, policyCapUsd: 10000 });
    expect(okBody.items[0]).toMatchObject({
      recipientLabel: "Ana Rojas",
      localCurrency: "CLP",
      localAmount: 1200000,
      kycVerified: true,
      taxId: "CL-771234",
    });

    await request.post(`/api/payees/${verified.id}/active`, {
      headers: { cookie },
      data: { active: false },
    });
    const inactive = await request.post("/api/payees/start-run", {
      headers: { cookie },
      data: { payeeIds: [verified.id] },
    });
    expect(inactive.status()).toBe(400);
    expect((await inactive.json()).error.code).toBe("PAYEE_INACTIVE");
  });
});
