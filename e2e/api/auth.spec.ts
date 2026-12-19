import { expect, test } from "@playwright/test";

function cookiePair(response: { headers(): Record<string, string> }): string {
  const raw = response.headers()["set-cookie"] ?? "";
  const first = raw.split(";")[0] ?? "";
  expect(first).toContain("confide_session=");
  return first;
}

test.describe("Signed-cookie auth, multi-org workspace APIs", () => {
  test("reports unauthenticated session and rejects tampered cookies", async ({ request }) => {
    const session = await request.get("/api/auth/session");
    expect(session.status()).toBe(200);
    const body = await session.json();
    expect(body.authenticated).toBe(false);
    expect(body.organizations).toEqual([]);

    const tampered = await request.get("/api/auth/session", {
      headers: { cookie: "confide_session=eyJ1c2VySWQiOiJ4In0.not-a-valid-signature" },
    });
    expect(tampered.status()).toBe(200);
    expect((await tampered.json()).authenticated).toBe(false);
  });

  test("1-click demo login issues an HTTP-only cookie and exposes seeded demo organizations", async ({ request }) => {
    const demo = await request.post("/api/auth/demo");
    expect(demo.status()).toBe(200);
    const setCookie = demo.headers()["set-cookie"] ?? "";
    expect(setCookie).toContain("confide_session=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie).toContain("Path=/");
    const cookie = cookiePair(demo);
    const body = await demo.json();
    expect(body.authenticated).toBe(true);
    expect(body.activeOrg.name).toBe("Acme Global Ltd.");
    expect(body.organizations.map((org: { name: string }) => org.name)).toEqual(
      expect.arrayContaining(["Acme Global Ltd.", "Andes Remote Labs S.A."]),
    );

    const session = await request.get("/api/auth/session", { headers: { cookie } });
    expect(session.status()).toBe(200);
    const sessionBody = await session.json();
    expect(sessionBody.authenticated).toBe(true);
    expect(sessionBody.user.email).toBe("demo@confide.test");

    const andes = body.organizations.find(
      (org: { name: string }) => org.name === "Andes Remote Labs S.A.",
    );
    expect(andes).toBeTruthy();
    const switched = await request.post("/api/orgs/switch", {
      headers: { cookie },
      data: { orgId: andes.id },
    });
    expect(switched.status()).toBe(200);
    const switchedBody = await switched.json();
    expect(switchedBody.activeOrg.name).toBe("Andes Remote Labs S.A.");
    const switchedCookie = cookiePair(switched);

    const afterSwitch = await request.get("/api/auth/session", {
      headers: { cookie: switchedCookie },
    });
    expect((await afterSwitch.json()).activeOrg.name).toBe("Andes Remote Labs S.A.");

    const logout = await request.post("/api/auth/logout", { headers: { cookie: switchedCookie } });
    expect(logout.status()).toBe(200);
    expect(logout.headers()["set-cookie"] ?? "").toContain("Max-Age=0");
  });

  test("registers a user + organization, supports credential login, organization creation and switching", async ({ request }) => {
    const stamp = Date.now();
    const email = `finance-${stamp}@confide.test`;
    const password = "StrongPass!2026";

    const register = await request.post("/api/auth/register", {
      data: {
        name: "Valentina Rojas",
        email,
        password,
        organizationName: `Andes Studio ${stamp}`,
        defaultPolicyCapUsd: 25000,
      },
    });
    expect(register.status()).toBe(201);
    const registered = await register.json();
    expect(registered.authenticated).toBe(true);
    expect(registered.user.email).toBe(email);
    expect(registered.activeOrg.name).toBe(`Andes Studio ${stamp}`);
    expect(registered.activeOrg.defaultPolicyCapUsd).toBe(25000);
    const cookie = cookiePair(register);

    const duplicate = await request.post("/api/auth/register", {
      data: {
        name: "Duplicate",
        email,
        password,
        organizationName: "Duplicate Org",
      },
    });
    expect(duplicate.status()).toBe(409);
    expect((await duplicate.json()).error.code).toBe("EMAIL_EXISTS");

    const wrong = await request.post("/api/auth/login", {
      data: { email, password: "wrong-password" },
    });
    expect(wrong.status()).toBe(401);
    expect((await wrong.json()).error.code).toBe("INVALID_CREDENTIALS");

    const createdOrg = await request.post("/api/orgs", {
      headers: { cookie },
      data: {
        name: `Northwind Global ${stamp}`,
        legalName: "Northwind Global GmbH",
        taxId: "DE-998877",
        defaultPolicyCapUsd: 12000,
      },
    });
    expect(createdOrg.status()).toBe(201);
    const createdBody = await createdOrg.json();
    expect(createdBody.activeOrg.name).toBe(`Northwind Global ${stamp}`);
    expect(createdBody.organizations).toHaveLength(2);
    const secondCookie = cookiePair(createdOrg);

    const firstOrgId = createdBody.organizations.find(
      (org: { name: string }) => org.name === `Andes Studio ${stamp}`,
    ).id;
    const switched = await request.post("/api/orgs/switch", {
      headers: { cookie: secondCookie },
      data: { orgId: firstOrgId },
    });
    expect(switched.status()).toBe(200);
    expect((await switched.json()).activeOrg.name).toBe(`Andes Studio ${stamp}`);

    const login = await request.post("/api/auth/login", {
      data: { email, password },
    });
    expect(login.status()).toBe(200);
    expect((await login.json()).user.email).toBe(email);
  });

  test("rejects invalid auth payloads and unauthenticated org mutations with validation errors", async ({ request }) => {
    const badLogin = await request.post("/api/auth/login", {
      data: { email: "not-an-email", password: "" },
    });
    expect(badLogin.status()).toBe(400);
    expect((await badLogin.json()).error.code).toBe("VALIDATION_FAILED");

    const unauthCreate = await request.post("/api/orgs", {
      data: { name: "Sneaky Org" },
    });
    expect(unauthCreate.status()).toBe(401);

    const unauthUpdate = await request.patch("/api/orgs/active", {
      data: { defaultPolicyCapUsd: 50 },
    });
    expect(unauthUpdate.status()).toBe(401);
  });
});
