import { expect, test } from "@playwright/test";

test.describe("Employer Dashboard escrow lock & claim link distribution", () => {
  test("locks approved batch, shows explorer proof and copyable private claim links", async ({ page }) => {
    await page.goto("/employer");
    await page.locator('main[data-ready="true"]').waitFor();
    await page.getByRole("button", { name: "Load sample Q4 payroll" }).click();
    await page.getByRole("button", { name: "Resolve missing KYC for INV-IDR-003" }).click();
    await page.getByRole("button", { name: "Approve batch" }).click();
    await page.getByRole("button", { name: "Fetch Reflector FX quotes" }).click();
    await expect(page.getByText("100% Solvent / Reserve Check passed")).toBeVisible();
    await page.getByRole("button", { name: "Lock Batch Escrow" }).click();

    await expect(page.getByText("Escrow funded & root committed")).toBeVisible();
    await expect(page.getByText(/On-chain commitment contains only batch ID, Merkle root/)).toBeVisible();
    const links = page.getByRole("table", { name: "Private claim links" });
    await expect(links.locator("tbody tr")).toHaveCount(3);
    const claimInput = page.getByLabel("Claim link for INV-CLP-001");
    const claimLink = await claimInput.inputValue();
    expect(claimLink).toContain("/claim/");
    expect(claimLink.length).toBeGreaterThan(120);
    await expect(page.getByRole("link", { name: "View escrow funding on Stellar Explorer" })).toHaveAttribute(
      "href",
      /https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/,
    );
    await expect(
      page.getByRole("link", { name: "View Merkle root commitment on Stellar Explorer" }),
    ).toHaveAttribute("href", /https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[0-9a-f]{64}/);
    await links.getByRole("button", { name: "Copy" }).first().click();
    await expect(links.getByRole("button", { name: "Copied" }).first()).toBeVisible();
    await expect(page.locator("main")).toContainText(/Funded total:\s*3643\.5000000 USDC/);
  });
});
