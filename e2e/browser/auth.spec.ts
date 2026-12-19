import { expect, test } from "@playwright/test";

test.describe("SaaS auth, workspace shell & multi-organization journeys", () => {
  test("unauthenticated /dashboard redirects to /login with safe next and demo login lands in the workspace shell", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
    await expect(page.getByRole("button", { name: "Enter Demo Workspace" })).toBeVisible();

    await page.getByRole("button", { name: "Enter Demo Workspace" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator("main[data-ready='true']")).toBeVisible();
    await expect(page.getByTestId("active-org-name")).toHaveText("Acme Global Ltd.");
    await expect(page.getByTestId("workspace-user-email")).toHaveText("demo@confide.test");
    await expect(page.getByText("Stellar Testnet").first()).toBeVisible();
    await expect(page.getByText("Fystack Sandbox").first()).toBeVisible();
  });

  test("organization switcher switches between demo organizations and creates a new organization via modal", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Enter Demo Workspace" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByLabel("Organization switcher").selectOption({ label: "Andes Remote Labs S.A." });
    await expect(page.getByTestId("active-org-name")).toHaveText("Andes Remote Labs S.A.");

    await page.locator('[data-workspace-ready="true"]').waitFor();
    const orgName = `Demo NewCo ${Date.now()}`;
    await page.getByRole("button", { name: "New organization" }).click();
    await expect(page.getByRole("heading", { name: "Create Organization" })).toBeVisible();
    await page.getByLabel("Organization Name").fill(orgName);
    await page.getByRole("button", { name: "Create Organization" }).click();
    await expect(page.getByTestId("active-org-name")).toHaveText(orgName);
  });

  test("registers a new organization, signs out, and signs back in with email/password", async ({ page }) => {
    const stamp = Date.now();
    const email = `browser-${stamp}@confide.test`;
    const password = "BrowserPass!2026";
    const orgName = `Browser Org ${stamp}`;

    await page.goto("/login?next=%2Fdashboard");
    await page.getByRole("button", { name: "Register" }).click();
    await page.getByLabel("Full Name").fill("Camila Torres");
    await page.getByLabel("Work Email").fill(email);
    await page.getByLabel("Password (min 8 characters)").fill(password);
    await page.getByLabel("Organization Name").fill(orgName);
    await page.getByRole("button", { name: "Create Organization" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("active-org-name")).toHaveText(orgName);
    await page.locator('[data-workspace-ready="true"]').waitFor();

    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);

    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("active-org-name")).toHaveText(orgName);
  });
});
