import path from "node:path";
import { expect, test } from "@playwright/test";
import { generateClaimProof, parseClaimCredential } from "@payroll/zk-compliance";
import { readFixture } from "../fixtures/files";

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
      password: "PrivacyPass!2026",
      organizationName: `${label} Org ${stamp}`,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return { cookie: cookiePair(response), org: body.activeOrg as { id: string; name: string } };
}

test.describe("Privacy Explorer, MPC Treasury Console & Organization Settings APIs", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test("Privacy Explorer separates public aggregate ledger from private off-chain vault with zero leaked salary bytes", async ({ request }) => {
    const { cookie, org } = await registerOrg(request, "Privacy");
    const empty = await request.get("/api/dashboard/privacy", { headers: { cookie } });
    expect(empty.status()).toBe(200);
    const emptyBody = await empty.json();
    expect(emptyBody.batches).toEqual([]);
    expect(emptyBody.selectedBatchId).toBeNull();
    expect(emptyBody.custodyLayers).toHaveLength(6);

    const batchId = `batch-privacy-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      headers: { cookie },
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(201);
    const lockBody = await lock.json();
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
    const claimBody = await claim.json();

    const response = await request.get(`/api/dashboard/privacy?batchId=${batchId}`, {
      headers: { cookie },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.organization.id).toBe(org.id);
    expect(body.batches).toHaveLength(1);
    expect(body.selectedBatchId).toBe(batchId);
    expect(body.publicPane).toMatchObject({
      network: "testnet",
      batchId,
      totalUsdcStroops: TOTAL_STROOPS,
      merkleRootHex: lockBody.merkleRootHex,
      merkleRootBytes: 32,
      escrowContractId: lockBody.escrow.contractId,
      verifierContractId: lockBody.verifier.contractId,
      groth16ProofBytes: 256,
      spentNullifierCount: 1,
      leakedSalaryBytes: 0,
      kycEnforced: true,
    });
    expect(body.publicPane.spentNullifierHashes).toHaveLength(1);
    expect(body.publicPane.spentNullifierHashes[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(body.publicPane.spentNullifierHashes[0]).toBe(
      BigInt(claimBody.nullifierHash).toString(16).padStart(64, "0"),
    );

    const publicSerialized = JSON.stringify(body.publicPane);
    for (const secret of [
      "Ana Rojas",
      "Emre Yilmaz",
      "Siti Pratama",
      "INV-CLP-001",
      "INV-TRY-002",
      "INV-IDR-003",
      "12600000000",
      "12180000000",
      "11655000000",
      "claimLink",
      "claimToken",
    ]) {
      expect(publicSerialized).not.toContain(secret);
    }

    expect(body.privateVault.claims).toHaveLength(3);
    expect(body.privateVault.claims).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          invoiceId: "INV-CLP-001",
          recipientLabel: "Ana Rojas",
          amountUsdcStroops: "12600000000",
          kycVerifiedFlag: 1,
          claimed: true,
        }),
        expect.objectContaining({
          invoiceId: "INV-TRY-002",
          recipientLabel: "Emre Yilmaz",
          kycVerifiedFlag: 1,
          claimed: false,
        }),
      ]),
    );
    expect(body.privateVault.invoiceIds).toHaveLength(3);
    expect(body.custodyLayers.map((layer: { name: string }) => layer.name)).toEqual([
      "Fystack MPC Treasury",
      "Reflector Oracle",
      "Trustless Work Escrow",
      "ZK Payroll Verifier Contract",
      "Passkey Smart Wallet",
      "OpenZeppelin Relayer",
    ]);
    expect(body.contractLinks.verifierContractId).toBeTruthy();
    expect(body.contractLinks.escrowContractId).toBeTruthy();
    expect(body.attestationUrl).toContain(`/api/batches/${batchId}/attestation`);

    const events = await (await request.get("/api/audit/events", { headers: { cookie } })).json();
    expect(events.events.map((event: { type: string }) => event.type)).toContain(
      "PRIVACY_EXPLORER_VIEWED",
    );

    const missing = await request.get("/api/dashboard/privacy?batchId=does-not-exist", {
      headers: { cookie },
    });
    expect(missing.status()).toBe(404);
  });

  test("Treasury Console API returns wallet and aggregate lump-sum transfer ledger scoped per organization", async ({ request }) => {
    const { cookie, org } = await registerOrg(request, "TreasuryConsole");
    const before = await (await request.get("/api/dashboard/treasury", { headers: { cookie } })).json();
    expect(before.wallet).toBeNull();
    expect(before.transfers).toEqual([]);

    const batchId = `batch-treasury-${Date.now()}`;
    const lock = await request.post("/api/batches/lock", {
      headers: { cookie },
      data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
    });
    expect(lock.status()).toBe(201);
    const lockBody = await lock.json();

    const after = await request.get("/api/dashboard/treasury", { headers: { cookie } });
    expect(after.status()).toBe(200);
    const body = await after.json();
    expect(body.organization.id).toBe(org.id);
    expect(body.wallet.stellarAddress).toMatch(/^G[A-Z2-7]{55}$/);
    expect(body.wallet.usdcTrustlineActive).toBe(true);
    expect(body.transfers).toHaveLength(1);
    expect(body.transfers[0]).toMatchObject({
      batchId,
      transferId: lockBody.fystack.transferId,
      idempotencyKey: lockBody.fystack.idempotencyKey,
      amountStroops: TOTAL_STROOPS,
      amountUsdc: "3643.5000000",
      status: "EXECUTED",
      explorerUrl: `https://stellar.expert/explorer/testnet/tx/${lockBody.fystack.txHash}`,
    });

    const other = await registerOrg(request, "TreasuryOther");
    const otherBody = await (await request.get("/api/dashboard/treasury", { headers: { cookie: other.cookie } })).json();
    expect(otherBody.transfers).toEqual([]);
  });

  test("Organization settings update persists legal metadata and default AI policy cap into payroll audits and audit log", async ({ request }) => {
    const { cookie, org } = await registerOrg(request, "Settings");
    const update = await request.patch("/api/orgs/active", {
      headers: { cookie },
      data: {
        name: `${org.name} Renamed`,
        legalName: "Settings Holdings S.A.",
        taxId: "CL-555000",
        address: "Av. Providencia 1234, Santiago",
        defaultPolicyCapUsd: 50,
      },
    });
    expect(update.status()).toBe(200);
    const updated = await update.json();
    expect(updated.org).toMatchObject({
      name: `${org.name} Renamed`,
      legalName: "Settings Holdings S.A.",
      taxId: "CL-555000",
      address: "Av. Providencia 1234, Santiago",
      defaultPolicyCapUsd: 50,
    });

    const active = await (await request.get("/api/orgs/active", { headers: { cookie } })).json();
    expect(active.org.defaultPolicyCapUsd).toBe(50);
    expect(active.org.legalName).toBe("Settings Holdings S.A.");

    const audit = await request.post("/api/audit", {
      headers: { cookie },
      multipart: {
        file: {
          name: "cap-policy.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(
            [
              "invoice_id,recipient,kyc_verified,tax_id,local_currency,local_amount,milestone,due_date",
              "INV-CAP-50,Policy Vendor,true,TX-9,USD,100,Advisory,2026-12-20",
            ].join("\n"),
          ),
        },
      },
    });
    expect(audit.status()).toBe(200);
    const auditBody = await audit.json();
    expect(auditBody.summary.policyCapUsd).toBe(50);
    expect(auditBody.items[0].anomalies).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: "CAP_EXCEEDED", severity: "warning" })]),
    );

    const events = await (await request.get("/api/audit/events", { headers: { cookie } })).json();
    expect(events.events.map((event: { type: string }) => event.type)).toContain("ORG_POLICY_UPDATED");
    void readFixture;
  });
});
