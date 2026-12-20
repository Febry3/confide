import path from "node:path";
import { expect, test } from "@playwright/test";
import { generateClaimProof, parseClaimCredential } from "@payroll/zk-compliance";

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
  const password = "CancelPass!2026";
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

async function createMembershipRole(
  request: import("@playwright/test").APIRequestContext,
  orgId: string,
  makerCookie: string,
  label: string,
  role: "mpc_approver" | "compliance_auditor",
) {
  const user = await registerOrg(request, label);
  const invite = await request.post("/api/members", {
    headers: { cookie: makerCookie },
    data: { email: user.email, role },
  });
  expect(invite.status()).toBe(201);
  return loginAndSwitch(request, user.email, user.password, orgId);
}

async function createBatch(
  request: import("@playwright/test").APIRequestContext,
  makerCookie: string,
  checkerCookie: string,
  prefix: string,
) {
  const draftResponse = await request.post("/api/drafts", {
    headers: { cookie: makerCookie },
    data: {
      source: "manual",
      items: [
        {
          id: `${prefix}-001`,
          recipientLabel: "Ana Rojas",
          recipientEmail: "ana-cancel@example.com",
          localCurrency: "CLP",
          localAmount: 1200000,
          kycVerified: true,
          taxId: "CL-771234",
          milestone: "Cancellation test",
          dueDate: "2026-12-20",
        },
        {
          id: `${prefix}-002`,
          recipientLabel: "Emre Yilmaz",
          recipientEmail: "emre-cancel@example.com",
          localCurrency: "TRY",
          localAmount: 42000,
          kycVerified: true,
          taxId: "TR-998812",
          milestone: "Cancellation test",
          dueDate: "2026-12-20",
        },
      ],
    },
  });
  expect(draftResponse.status()).toBe(201);
  const draft = await draftResponse.json();
  await request.post(`/api/drafts/${draft.id}/submit`, { headers: { cookie: makerCookie } });
  await request.post(`/api/drafts/${draft.id}/approve`, { headers: { cookie: checkerCookie } });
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

async function submitClaimFor(
  request: import("@playwright/test").APIRequestContext,
  batch: { batchId: string; claims: Array<{ invoiceId: string; claimLink: string }> },
  invoiceId: string,
) {
  const claim = batch.claims.find((entry) => entry.invoiceId === invoiceId);
  expect(claim).toBeTruthy();
  const token = String(claim?.claimLink).split("/claim/")[1] ?? "";
  const credential = parseClaimCredential(token);
  const proof = await generateClaimProof({ credential, recipientAddress, artifacts });
  return request.post("/api/claims/submit", {
    data: {
      batchId: batch.batchId,
      recipientAddress,
      proof: proof.proof,
      publicSignals: proof.publicSignals,
    },
  });
}

test.describe("Batch expiry, cancellation & unclaimed escrow refund API", () => {
  test.beforeEach(async ({ request }) => {
    const reset = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(reset.status()).toBe(200);
  });

  test("expiry display, checker cancellation/refund, claim rejection, paid claim preservation, Privacy Explorer and audit links", async ({ request }) => {
    const maker = await registerOrg(request, "CancelMaker");
    const checkerUser = await registerOrg(request, "CancelChecker");
    expect(
      (
        await request.post("/api/members", {
          headers: { cookie: maker.cookie },
          data: { email: checkerUser.email, role: "mpc_approver" },
        })
      ).status(),
    ).toBe(201);
    const checker = await loginAndSwitch(
      request,
      checkerUser.email,
      checkerUser.password,
      maker.org.id,
    );
    const auditor = await createMembershipRole(
      request,
      maker.org.id,
      maker.cookie,
      "CancelAuditor",
      "compliance_auditor",
    );
    const otherMaker = await registerOrg(request, "CancelOther");
    const otherCheckerUser = await registerOrg(request, "CancelOtherChecker");
    await request.post("/api/members", {
      headers: { cookie: otherMaker.cookie },
      data: { email: otherCheckerUser.email, role: "mpc_approver" },
    });
    const otherChecker = await loginAndSwitch(
      request,
      otherCheckerUser.email,
      otherCheckerUser.password,
      otherMaker.org.id,
    );

    const batch = await createBatch(request, maker.cookie, checker, "INV-CXL");
    const batchId = batch.batchId;

    const initialDetail = await (
      await request.get(`/api/dashboard/batches/${batchId}`, {
        headers: { cookie: maker.cookie },
      })
    ).json();
    expect(initialDetail.status).toBe("locked");
    expect(initialDetail.expiresAt).toBeNull();

    const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const setFuture = await request.patch(`/api/batches/${batchId}/expiry`, {
      headers: { cookie: maker.cookie },
      data: { expiresAt: futureIso },
    });
    expect(setFuture.status()).toBe(200);
    expect(await setFuture.json()).toMatchObject({ status: "locked", expiresAt: futureIso });

    const forbiddenExpiry = await request.patch(`/api/batches/${batchId}/expiry`, {
      headers: { cookie: auditor },
      data: { expiresAt: futureIso },
    });
    expect(forbiddenExpiry.status()).toBe(403);

    const crossExpiry = await request.patch(`/api/batches/${batchId}/expiry`, {
      headers: { cookie: otherMaker.cookie },
      data: { expiresAt: futureIso },
    });
    expect(crossExpiry.status()).toBe(404);

    const notExpiredCancel = await request.post(`/api/batches/${batchId}/cancel`, {
      headers: { cookie: checker },
    });
    expect(notExpiredCancel.status()).toBe(409);
    expect((await notExpiredCancel.json()).error.code).toBe("BATCH_NOT_EXPIRED");

    const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const expired = await request.patch(`/api/batches/${batchId}/expiry`, {
      headers: { cookie: maker.cookie },
      data: { expiresAt: pastIso },
    });
    expect(expired.status()).toBe(200);
    expect((await expired.json()).status).toBe("expired");
    const ledger = await (
      await request.get("/api/dashboard/batches", { headers: { cookie: maker.cookie } })
    ).json();
    expect(
      ledger.batches.find((entry: { batchId: string }) => entry.batchId === batchId).status,
    ).toBe("expired");

    const makerCancel = await request.post(`/api/batches/${batchId}/cancel`, {
      headers: { cookie: maker.cookie },
    });
    expect(makerCancel.status()).toBe(403);
    const auditorCancel = await request.post(`/api/batches/${batchId}/cancel`, {
      headers: { cookie: auditor },
    });
    expect(auditorCancel.status()).toBe(403);
    const otherCancel = await request.post(`/api/batches/${batchId}/cancel`, {
      headers: { cookie: otherChecker },
    });
    expect(otherCancel.status()).toBe(404);

    const cancelled = await request.post(`/api/batches/${batchId}/cancel`, {
      headers: { cookie: checker },
    });
    expect(cancelled.status()).toBe(200);
    const cancelledBody = await cancelled.json();
    expect(cancelledBody).toMatchObject({
      batchId,
      status: "cancelled",
      refundStatus: "refunded",
      refundAmountStroops: batch.totalUsdcStroops,
    });
    expect(cancelledBody.cancelTxHash).toMatch(/^[0-9a-f]{64}$/);
    expect(cancelledBody.cancelExplorerUrl).toContain(
      "https://stellar.expert/explorer/testnet/tx/",
    );
    expect(cancelledBody.refundTxHash).toMatch(/^[0-9a-f]{64}$/);
    expect(cancelledBody.refundExplorerUrl).toContain(
      "https://stellar.expert/explorer/testnet/tx/",
    );

    const afterCancelDetail = await (
      await request.get(`/api/dashboard/batches/${batchId}`, {
        headers: { cookie: maker.cookie },
      })
    ).json();
    expect(afterCancelDetail.status).toBe("cancelled");
    expect(afterCancelDetail.refundAmountStroops).toBe(batch.totalUsdcStroops);

    const claimAfterCancel = await submitClaimFor(request, batch, "INV-CXL-001");
    expect(claimAfterCancel.status()).toBe(409);
    expect((await claimAfterCancel.json()).error.code).toBe("BATCH_CANCELLED");

    const publicDetail = await (
      await request.get(`/api/batches/${batchId}`)
    ).json();
    expect(publicDetail).toMatchObject({
      batchId,
      status: "cancelled",
      cancelledAt: cancelledBody.cancelledAt,
      refundStatus: "refunded",
    });

    const privacy = await (
      await request.get(`/api/dashboard/privacy?batchId=${batchId}`, {
        headers: { cookie: maker.cookie },
      })
    ).json();
    expect(privacy.publicPane).toMatchObject({
      batchId,
      refundStatus: "refunded",
      refundAmountStroops: batch.totalUsdcStroops,
      cancelExplorerUrl: cancelledBody.cancelExplorerUrl,
      refundExplorerUrl: cancelledBody.refundExplorerUrl,
    });

    const secondBatch = await createBatch(request, maker.cookie, checker, "INV-CXL2");
    const paidClaim = await submitClaimFor(request, secondBatch, "INV-CXL2-001");
    expect(paidClaim.status()).toBe(200);
    const paidClaimBody = await paidClaim.json();
    await request.patch(`/api/batches/${secondBatch.batchId}/expiry`, {
      headers: { cookie: maker.cookie },
      data: { expiresAt: pastIso },
    });
    const secondCancel = await request.post(`/api/batches/${secondBatch.batchId}/cancel`, {
      headers: { cookie: checker },
    });
    expect(secondCancel.status()).toBe(200);
    const secondCancelled = await secondCancel.json();
    expect(secondCancelled).toMatchObject({
      status: "cancelled",
      refundStatus: "refunded",
      refundAmountStroops: "12180000000",
    });
    expect(secondCancelled.progress).toMatchObject({ claimedCount: 1, totalClaims: 2 });

    const claimStatus = await request.get(
      `/api/claims/status?batchId=${secondBatch.batchId}&nullifierHex=${BigInt(
        paidClaimBody.nullifierHash,
      )
        .toString(16)
        .padStart(64, "0")}`,
    );
    expect((await claimStatus.json()).used).toBe(true);

    const events = await (
      await request.get("/api/audit/events", { headers: { cookie: maker.cookie } })
    ).json();
    const cancellationEvents = events.events.filter(
      (event: { type: string }) =>
        event.type === "BATCH_CANCELLED" || event.type === "BATCH_REFUNDED",
    );
    expect(cancellationEvents.some((event: { type: string }) => event.type === "BATCH_CANCELLED")).toBe(
      true,
    );
    expect(cancellationEvents.some((event: { type: string }) => event.type === "BATCH_REFUNDED")).toBe(
      true,
    );
    const cancelledEvent = cancellationEvents.find(
      (event: { type: string }) => event.type === "BATCH_CANCELLED",
    );
    expect(cancelledEvent.metadata.cancelExplorerUrl).toContain(
      "https://stellar.expert/explorer/testnet/tx/",
    );
    const refundEvent = cancellationEvents.find(
      (event: { type: string }) => event.type === "BATCH_REFUNDED",
    );
    expect(refundEvent.metadata.refundExplorerUrl).toContain(
      "https://stellar.expert/explorer/testnet/tx/",
    );
    expect(
      events.events.some((event: { type: string }) => event.type === "BATCH_EXPIRY_SET"),
    ).toBe(true);
  });
});
