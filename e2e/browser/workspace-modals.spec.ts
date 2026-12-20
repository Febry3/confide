import { expect, test } from "@playwright/test";
import { registerWorkspace } from "./register-workspace";

test.describe("Workspace creation modals and statistics cards", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Enter Demo Workspace/i }).click();
    await page.waitForURL(/\/dashboard/);
    await page.locator('main[data-ready="true"]').waitFor();
  });

  test("Shows demo mode banner for the demo workspace account and its role", async ({ page }) => {
    await page.goto("/dashboard");
    await page.locator('main[data-ready="true"]').waitFor();

    const banner = page.getByTestId("demo-mode-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Demo mode");
    await expect(banner).toContainText("no login required");
    await expect(page.getByTestId("sandbox-mode-banner")).toHaveCount(0);

    const role = page.getByTestId("workspace-user-role");
    await expect(role).toBeVisible();
    await expect(role).toContainText(/Finance Admin|MPC Approver|Compliance Auditor/);
  });

  test("Shows demo mode banner without login on the public preview", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();

    const banner = page.getByTestId("demo-mode-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Demo mode");
    await expect(banner).toContainText("Sample workspace with demo data");
    await expect(page.getByTestId("sandbox-mode-banner")).toHaveCount(0);
    await expect(page.getByTestId("workspace-user-role")).toHaveCount(0);
  });

  test("Shows sandbox mode banner for a registered account", async ({ page }) => {
    await page.context().clearCookies();
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    await page.goto("/login");
    await registerWorkspace(page, {
      fullName: "Sandbox Owner",
      email: `sandbox-${stamp}@example.com`,
      password: "SandboxPass!2026",
      organizationName: `Sandbox Org ${stamp}`,
    });
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.locator('main[data-ready="true"]').waitFor();

    const banner = page.getByTestId("sandbox-mode-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Sandbox mode");
    await expect(banner).toContainText("Stellar Testnet sandbox");
    await expect(page.getByTestId("demo-mode-banner")).toHaveCount(0);

    const role = page.getByTestId("workspace-user-role");
    await expect(role).toBeVisible();
    await expect(role).toContainText(/Finance Admin|MPC Approver|Compliance Auditor/);
  });

  test("Sidebar groups workspace navigation by workflow and marks the active page", async ({ page }) => {
    await page.goto("/dashboard/payees");
    await page.locator('main[data-ready="true"]').waitFor();

    const nav = page.getByRole("navigation", { name: "Workspace navigation" });
    const payroll = nav.getByRole("group", { name: "Payroll" });
    const invoicing = nav.getByRole("group", { name: "Invoicing" });
    const compliance = nav.getByRole("group", { name: "Compliance & treasury" });

    await expect(payroll.getByRole("link", { name: "Payee Directory" })).toHaveAttribute("aria-current", "page");
    await expect(payroll.getByRole("link", { name: "Payroll Run" })).toBeVisible();
    await expect(invoicing.getByRole("link", { name: "Invoice Studio" })).toBeVisible();
    await expect(compliance.getByRole("link", { name: "MPC Treasury" })).toBeVisible();
  });

  test("Payee Directory opens payee and CSV import modals while showing stats", async ({ page }) => {
    await page.goto("/dashboard/payees");
    await page.locator('main[data-ready="true"]').waitFor();

    await expect(page.getByRole("region", { name: "Payee directory statistics" })).toBeVisible();

    await page.getByRole("button", { name: "New payee" }).click();
    const payeeDialog = page.getByRole("dialog", { name: "Add Payee" });
    await expect(payeeDialog).toBeVisible();
    await payeeDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(payeeDialog).toBeHidden();

    await page.getByRole("button", { name: "Import from CSV" }).click();
    const importDialog = page.getByRole("dialog", { name: "Import Payees from CSV" });
    await expect(importDialog).toBeVisible();
    await expect(importDialog.getByLabel("Payee CSV text")).toBeVisible();
    await importDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(importDialog).toBeHidden();
  });

  test("Recurring Payroll opens the schedule modal while showing stats", async ({ page }) => {
    await page.goto("/dashboard/schedules");
    await page.locator('main[data-ready="true"]').waitFor();

    await expect(page.getByRole("region", { name: "Recurring payroll statistics" })).toBeVisible();

    await page.getByRole("button", { name: "New schedule" }).click();
    const dialog = page.getByRole("dialog", { name: "Create Payroll Schedule" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("create-schedule")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
  });

  test("Org and Compliance opens organization and invite modals while showing stats", async ({ page }) => {
    await page.goto("/dashboard/settings");
    await page.locator('main[data-ready="true"]').waitFor();

    await expect(page.getByRole("region", { name: "Organization statistics" })).toBeVisible();

    await page.getByRole("button", { name: "Edit organization" }).click();
    const editDialog = page.getByRole("dialog", { name: "Edit Organization Profile" });
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByRole("button", { name: "Save Organization Settings" })).toBeVisible();
    await editDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(editDialog).toBeHidden();

    await page.getByRole("button", { name: "Invite member" }).click();
    const inviteDialog = page.getByRole("dialog", { name: "Invite Team Member" });
    await expect(inviteDialog).toBeVisible();
    await expect(inviteDialog.getByRole("button", { name: "Send invite" })).toBeVisible();
    await inviteDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(inviteDialog).toBeHidden();
  });

  test("Invoice Studio opens the editor modal while showing stats", async ({ page }) => {
    await page.goto("/dashboard/invoices");
    await page.locator('main[data-ready="true"]').waitFor();

    await expect(page.getByRole("region", { name: "Invoice studio statistics" })).toBeVisible();

    await page.getByRole("button", { name: "New invoice" }).click();
    const dialog = page.getByRole("dialog", { name: "New Invoice & Payslip" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Save Invoice" })).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
  });
});
