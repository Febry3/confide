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
];

const TOTAL_STROOPS = "12600000000";
const recipientAddress = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const artifacts = {
  wasm: path.resolve(__dirname, "../../circom/build/payroll_compliance_js/payroll_compliance.wasm"),
  zkey: path.resolve(__dirname, "../../circom/build/payroll_compliance_final.zkey"),
};

test.describe("PostgreSQL persistence invariants", () => {
  test("enforces unique user email under concurrent registration", async ({ request }) => {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const email = `concurrent-${stamp}@confide.test`;
    const payload = {
      name: "Concurrent Manager",
      email,
      password: "ConcurrentPass!2026",
      organizationName: `Concurrent Org ${stamp}`,
    };
    const [first, second] = await Promise.all([
      request.post("/api/auth/register", { data: payload }),
      request.post("/api/auth/register", { data: payload }),
    ]);
    const statuses = [first.status(), second.status()].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const conflict = first.status() === 409 ? first : second;
    expect((await conflict.json()).error.code).toBe("EMAIL_EXISTS");

    const login = await request.post("/api/auth/login", {
      data: { email, password: payload.password },
    });
    expect(login.status()).toBe(200);
  });

  test("rejects concurrent duplicate nullifierHash claim replay with 409 ALREADY_CLAIMED", async ({ request }) => {
    const stub = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(stub.status()).toBe(200);
    const batchId = `batch-concurrent-claim-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(201);
    const body = await lock.json();
    const claim = body.claims[0] as { claimLink: string };
    const token = claim.claimLink.split("/claim/")[1] ?? "";
    const credential = parseClaimCredential(token);
    const proof = await generateClaimProof({ credential, recipientAddress, artifacts });
    const submitPayload = {
      batchId,
      recipientAddress,
      proof: proof.proof,
      publicSignals: proof.publicSignals,
    };
    const [first, second] = await Promise.all([
      request.post("/api/claims/submit", { data: submitPayload }),
      request.post("/api/claims/submit", { data: submitPayload }),
    ]);
    const statuses = [first.status(), second.status()].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);
    const conflict = first.status() === 409 ? first : second;
    expect((await conflict.json()).error.code).toBe("ALREADY_CLAIMED");

    const status = await request.get(
      `/api/claims/status?batchId=${batchId}&nullifierHex=${BigInt(proof.nullifierHash)
        .toString(16)
        .padStart(64, "0")}`,
    );
    expect(status.status()).toBe(200);
    expect((await status.json()).used).toBe(true);
  });
});
