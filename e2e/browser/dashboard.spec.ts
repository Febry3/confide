import path from "node:path";
import { expect, test } from "@playwright/test";
import { generateClaimProof, parseClaimCredential } from "@payroll/zk-compliance";

const recipientAddress = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const artifacts = {
  wasm: path.resolve(__dirname, "../../circom/build/payroll_compliance_js/payroll_compliance.wasm"),
  zkey: path.resolve(__dirname, "../../circom/build/payroll_compliance_final.zkey"),
};

async function registerFreshOrg(page: import("@playwright/test").Page, label: string) {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `${label.toLowerCase()}-${stamp}@confide.test`;
  const orgName = `${label} Org ${stamp}`;
  await page.goto("/login");
  await page.getByRole("button", { name: "Register" }).click();
  await page.getByLabel("Full Name").fill("Dashboard Tester");
  await page.getByLabel("Work Email").fill(email);
  await page.getByLabel("Password (min 8 characters)").fill("BrowserPass!2026");
  await page.getByLabel("Organization Name").fill(orgName);
  await page.getByRole("button", { name: "Create Organization" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("active-org-name")).toHaveText(orgName);
  return { email, orgName };
}

async function lockSampleBatch(page: import("@playwright/test").Page): Promise<string> {
  await page.goto("/employer");
  await page.locator('main[data-ready="true"]').waitFor();
  await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
  await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
  await page.getByRole("button", { name: "Approve batch" }).click();
  await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
  await expect(page.getByText("100% Solvent / Reserve Check passed")).toBeVisible();
  await page.getByRole("button", { name: "Lock Batch Escrow" }).click();
  await expect(page.getByText("Escrow funded & root committed")).toBeVisible();
  const link = page.getByRole("link", { name: /Open Batch Detail/ }).first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^\/dashboard\/batches\/batch-/);
  const batchId = href?.split("/").pop() ?? "";
  expect(batchId.length).toBeGreaterThan(3);
  return batchId;
}

test.describe("Executive dashboard, persistent ledger & batch detail journeys", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.put("/api/treasury/stub-state", { data: { reset: true } });
    expect(response.status()).toBe(200);
  });

  test("renders guided empty state, locks a batch, persists across reloads, updates live claim progress and exports attestation", async ({ page }) => {
    await registerFreshOrg(page, "Dashboard");
    await page.locator('[data-workspace-ready="true"]').waitFor();
    await page.reload();
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: "Executive Dashboard" })).toBeVisible();
    await expect(page.getByTestId("kpi-total-committed")).toContainText("$0.00 USDC");
    await expect(page.getByText("No confidential batches yet").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Guided Demo Readiness Checklist" })).toBeVisible();
    await expect(page.getByTestId("checklist-invoice_created")).toHaveAttribute("data-complete", "false");
    await expect(page.getByRole("heading", { name: "Reflector Oracle FX Strip" })).toBeVisible();
    await expect(page.getByTestId("fx-strip-CLP")).toContainText("0.00105");
    await expect(page.getByRole("heading", { name: "Compliance Audit Log" })).toBeVisible();

    const batchId = await lockSampleBatch(page);
    await page.getByRole("link", { name: /Open Batch Detail/ }).first().click();
    await expect(page).toHaveURL(new RegExp(`/dashboard/batches/${batchId}$`));
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByTestId("batch-claim-progress")).toContainText("0 / 3");
    await expect(page.getByTestId("batch-fystack-status")).toHaveText("EXECUTED");
    await expect(page.getByTestId("batch-fystack-transfer-id")).toHaveText(/^fys_stub_/);
    await expect(page.getByTestId("batch-fystack-idempotency-key")).toHaveText(/^[0-9a-f-]{36}$/);
    await expect(page.getByTestId("batch-merkle-root")).toHaveText(/^[0-9a-f]{64}$/);
    await expect(page.getByRole("link", { name: /View Fystack MPC funding on Stellar Explorer/ }).first()).toHaveAttribute(
      "href",
      /https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/,
    );

    await page.reload();
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByText(batchId).first()).toBeVisible();
    await expect(page.getByRole("table", { name: "Private claim links" }).locator("tbody tr")).toHaveCount(3);
    const claimInput = page.getByLabel("Claim link for INV-CLP-001");
    await expect(claimInput).toHaveValue(/\/claim\//);
    const claimLink = await claimInput.inputValue();

    await page.getByRole("table", { name: "Private claim links" }).getByRole("button", { name: "Copy" }).first().click();
    await expect(page.getByRole("table", { name: "Private claim links" }).getByRole("button", { name: "Copied" }).first()).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: /Download Compliance Attestation JSON/ }).first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain(`confide-compliance-attestation-${batchId}.json`);

    const token = claimLink.split("/claim/")[1] ?? "";
    const credential = parseClaimCredential(token);
    const proof = await generateClaimProof({ credential, recipientAddress, artifacts });
    const submit = await page.request.post("/api/claims/submit", {
      data: {
        batchId,
        recipientAddress,
        proof: proof.proof,
        publicSignals: proof.publicSignals,
      },
    });
    expect(submit.status()).toBe(200);

    await page.reload();
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByTestId("batch-claim-progress")).toContainText("1 / 3");
    await expect(page.getByText("Claimed").first()).toBeVisible();

    await page.goto("/dashboard");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByTestId("kpi-total-committed")).toContainText("$3,643.50 USDC");
    await expect(page.getByTestId("kpi-total-committed")).toContainText("36435000000 stroops");
    await expect(page.getByTestId("kpi-claim-completion")).toContainText("33.3%");
    await expect(page.getByTestId("kpi-claim-completion")).toContainText("1 / 3");
    await expect(page.getByTestId("checklist-escrow_locked")).toHaveAttribute("data-complete", "true");
    await expect(page.getByTestId("checklist-private_claim")).toHaveAttribute("data-complete", "true");
    await expect(page.getByRole("table", { name: "Recent confidential batches" })).toContainText(batchId);
    await expect(page.getByLabel("Compliance audit log")).toContainText("BATCH_LOCKED");

    await page.goto("/dashboard/batches");
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("heading", { name: "Batches & Escrows" })).toBeVisible();
    await expect(page.getByRole("table", { name: "Confidential batch ledger" })).toContainText(batchId);
    await expect(page.getByRole("table", { name: "Confidential batch ledger" })).toContainText("1 / 3");
    await page.reload();
    await page.locator('main[data-ready="true"]').waitFor();
    await expect(page.getByRole("table", { name: "Confidential batch ledger" })).toContainText(batchId);
  });

  test("shows the 4-step payroll stepper and post-lock links inside the workspace shell", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Enter Demo Workspace" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    const stepper = page.getByTestId("payroll-stepper");
    await expect(stepper).toBeVisible();
    await expect(stepper.getByText("Intake & AI Audit")).toBeVisible();
    await expect(stepper.getByText("Review & Resolve")).toBeVisible();
    await expect(stepper.getByText("Reflector FX & Solvency")).toBeVisible();
    await expect(stepper.getByText("MPC Funding & Lock")).toBeVisible();
    await lockSampleBatch(page);
    await expect(stepper.locator('[data-state="complete"]').first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Open Privacy Explorer/ }).first()).toHaveAttribute(
      "href",
      /\/dashboard\/privacy\?batchId=/,
    );
  });
});
