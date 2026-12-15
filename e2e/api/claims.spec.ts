import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  generateClaimProof,
  parseClaimCredential,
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
const recipientAddress = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const artifacts = {
  wasm: path.resolve(__dirname, "../../circom/build/payroll_compliance_js/payroll_compliance.wasm"),
  zkey: path.resolve(__dirname, "../../circom/build/payroll_compliance_final.zkey"),
};

async function lockBatch(request: import("@playwright/test").APIRequestContext) {
  const batchId = `batch-claim-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const response = await request.post("/api/batches/lock", {
    data: { items: approvedItems, fundingTotalStroops: TOTAL_STROOPS, batchId },
  });
  expect(response.status()).toBe(201);
  return response.json();
}

test.describe("Contractor claim API & ZK verifier seam", () => {
  test("serves ZK artifacts and public config for browser proving", async ({ request }) => {
    const configResponse = await request.get("/api/config");
    expect(configResponse.status()).toBe(200);
    const config = await configResponse.json();
    expect(config.passkeyAdapterMode).toBe("stub");
    expect(config.stellar.network).toBe("testnet");

    const wasm = await request.get("/api/zk/artifacts/wasm");
    expect(wasm.status()).toBe(200);
    expect(wasm.headers()["content-type"]).toContain("application/wasm");
    expect((await wasm.body()).length).toBeGreaterThan(1000);

    const zkey = await request.get("/api/zk/artifacts/zkey");
    expect(zkey.status()).toBe(200);
    expect((await zkey.body()).length).toBeGreaterThan(100000);
  });

  test("valid real Groth16 proof claims once, pays exact amount, and replay is rejected", async ({ request }) => {
    const batch = await lockBatch(request);
    const clpClaim = batch.claims.find(
      (claim: { invoiceId: string }) => claim.invoiceId === "INV-CLP-001",
    );
    const token = String(clpClaim.claimLink).split("/claim/")[1] ?? "";
    const credential = parseClaimCredential(token);
    const bundle = await generateClaimProof({ credential, recipientAddress, artifacts });

    const submitRequest = {
      batchId: batch.batchId,
      recipientAddress,
      proof: bundle.proof,
      publicSignals: bundle.publicSignals,
    };
    const response = await request.post("/api/claims/submit", { data: submitRequest });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      status: "claimed",
      batchId: batch.batchId,
      amountUsdcStroops: "12600000000",
      amountUsdc: "1260.0000000",
      releasedAmountStroops: "12600000000",
      recipientAddress,
      escrowContractId: batch.escrow.contractId,
    });
    expect(body.payoutTxHash).toMatch(/^[0-9a-f]{64}$/);
    expect(body.payoutExplorerUrl).toContain("https://stellar.expert/explorer/testnet/tx/");
    expect(body.nullifierHash).toBe(bundle.nullifierHash);

    const status = await request.get(
      `/api/claims/status?batchId=${batch.batchId}&nullifierHex=${BigInt(bundle.nullifierHash)
        .toString(16)
        .padStart(64, "0")}`,
    );
    expect(status.status()).toBe(200);
    expect((await status.json()).used).toBe(true);

    const replay = await request.post("/api/claims/submit", { data: submitRequest });
    expect(replay.status()).toBe(409);
    const replayBody = await replay.json();
    expect(replayBody.error.code).toBe("ALREADY_CLAIMED");
    expect(replayBody.error.message).toContain("Already claimed");
  });

  test("rejects claim body attempting to transmit the secret", async ({ request }) => {
    const batch = await lockBatch(request);
    const response = await request.post("/api/claims/submit", {
      data: {
        batchId: batch.batchId,
        recipientAddress,
        proof: { pi_a: ["1", "2", "1"], pi_b: [["1", "2"], ["3", "4"], ["1", "0"]], pi_c: ["1", "2", "1"] },
        publicSignals: ["1", "2", "3", "4"],
        secret: "12345",
      },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).error.code).toBe("VALIDATION_FAILED");
  });

  test("rejects front-running recipient address tampering", async ({ request }) => {
    const batch = await lockBatch(request);
    const clpClaim = batch.claims.find(
      (claim: { invoiceId: string }) => claim.invoiceId === "INV-CLP-001",
    );
    const token = String(clpClaim.claimLink).split("/claim/")[1] ?? "";
    const credential = parseClaimCredential(token);
    const bundle = await generateClaimProof({ credential, recipientAddress, artifacts });
    const otherRecipient = "CADQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQP5KR";
    const response = await request.post("/api/claims/submit", {
      data: {
        batchId: batch.batchId,
        recipientAddress: otherRecipient,
        proof: bundle.proof,
        publicSignals: bundle.publicSignals,
      },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).error.code).toBe("RECIPIENT_BINDING_MISMATCH");
  });

  test("rejects tampered payout amount public input", async ({ request }) => {
    const batch = await lockBatch(request);
    const clpClaim = batch.claims.find(
      (claim: { invoiceId: string }) => claim.invoiceId === "INV-CLP-001",
    );
    const token = String(clpClaim.claimLink).split("/claim/")[1] ?? "";
    const credential = parseClaimCredential(token);
    const bundle = await generateClaimProof({ credential, recipientAddress, artifacts });
    const tamperedSignals = [
      bundle.publicSignals[0],
      bundle.publicSignals[1],
      bundle.publicSignals[2],
      (BigInt(bundle.publicSignals[3]) + 1n).toString(),
    ];
    const response = await request.post("/api/claims/submit", {
      data: {
        batchId: batch.batchId,
        recipientAddress,
        proof: bundle.proof,
        publicSignals: tamperedSignals,
      },
    });
    expect(response.status()).toBe(422);
    expect((await response.json()).error.code).toBe("VERIFICATION_FAILED");
  });

  test("rejects unknown batch claim", async ({ request }) => {
    const response = await request.post("/api/claims/submit", {
      data: {
        batchId: "unknown-batch-xyz",
        recipientAddress,
        proof: { pi_a: ["1", "2", "1"], pi_b: [["1", "2"], ["3", "4"], ["1", "0"]], pi_c: ["1", "2", "1"] },
        publicSignals: ["1", "2", "3", "4"],
      },
    });
    expect(response.status()).toBe(404);
    expect((await response.json()).error.code).toBe("BATCH_NOT_FOUND");
  });
});
