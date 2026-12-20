import type { Page } from "@playwright/test";

export async function registerWorkspace(
  page: Page,
  input: {
    fullName: string;
    email: string;
    password: string;
    organizationName: string;
    legalName?: string;
    policyCapUsd?: string;
  },
): Promise<void> {
  await page.getByRole("button", { name: "Register" }).click();
  await page.getByLabel("Full Name").fill(input.fullName);
  await page.getByLabel("Work Email").fill(input.email);
  await page.getByLabel("Password (min 8 characters)").fill(input.password);
  await page.getByRole("button", { name: "Continue to organization" }).click();
  await page.getByLabel("Organization Name").fill(input.organizationName);
  if (input.legalName) {
    await page.getByLabel("Legal Entity Name").fill(input.legalName);
  }
  if (input.policyCapUsd) {
    await page.getByLabel("Default AI Policy Cap (USD)").fill(input.policyCapUsd);
  }
  await page.getByRole("button", { name: "Review workspace" }).click();
  await page.getByRole("button", { name: "Create Organization" }).click();
}
