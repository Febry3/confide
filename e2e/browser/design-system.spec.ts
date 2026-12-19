import { expect, test } from "@playwright/test";

const VALID_WALLET = "GDKRY7GNU3CJQX6FMT2BIPW5ELSZAHOV4DKRY7GNU3CJQX6FMT2BIPW5";

test.describe("Design System Storybook", () => {
  test("renders foundations, filters sections, and updates routing flow metrics", async ({ page }) => {
    await page.goto("/design-system");
    await expect(page).toHaveTitle(/Design System/);
    await expect(page.getByRole("heading", { level: 1, name: /Quiet surfaces/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Color", exact: true })).toBeVisible();

    await page.evaluate(() => document.fonts.ready);
    const typography = await page.evaluate(() => {
      const root = document.querySelector(".ds");
      const heading = document.querySelector("#overview-heading");
      const code = document.querySelector("#color code");
      const eyebrow = document.querySelector("#color p");
      if (!root || !heading || !code || !eyebrow) return null;
      return {
        fontLoaded: document.fonts.check("16px Saans"),
        rootFont: getComputedStyle(root).fontFamily,
        headingFont: getComputedStyle(heading).fontFamily,
        codeFont: getComputedStyle(code).fontFamily,
        eyebrowTransform: getComputedStyle(eyebrow).textTransform,
      };
    });
    expect(typography).not.toBeNull();
    expect(typography?.fontLoaded).toBe(true);
    expect(typography?.rootFont).toContain("Saans");
    expect(typography?.headingFont).toContain("Saans");
    expect(typography?.codeFont).toContain("Saans");
    expect(typography?.codeFont.toLowerCase()).not.toContain("mono");
    expect(typography?.eyebrowTransform).not.toBe("uppercase");

    const sidebarNav = page.getByRole("navigation", { name: "Sections" });
    const search = page.getByLabel("Filter sections");
    await search.fill("color");
    await expect(sidebarNav.getByRole("link", { name: /Color/ })).toBeVisible();
    await expect(sidebarNav.getByRole("link", { name: /Buttons/ })).toHaveCount(0);
    await search.fill("");
    await expect(sidebarNav.getByRole("link", { name: /Buttons/ })).toBeVisible();

    const dataviz = page.locator("#dataviz");
    await dataviz.getByRole("button", { name: "CSV", exact: true }).click();
    await expect(dataviz.getByText(/65\.0/)).toBeVisible();
    await expect(dataviz.getByText(/Resolved without manual review · CSV, last 7 days/)).toBeVisible();
    await dataviz.getByRole("button", { name: "30d", exact: true }).click();
    await expect(dataviz.getByText(/67\.3/)).toBeVisible();
    await dataviz.getByRole("button", { name: "All sources", exact: true }).click();
    await expect(dataviz.getByText(/64\.2/)).toBeVisible();
  });

  test("validates controls, fires toasts, expands accordion, and switches preview views", async ({ page }) => {
    await page.goto("/design-system");

    await page.locator("#ds-wallet").fill("bad");
    await expect(page.getByText(/Enter a valid Stellar public key/)).toBeVisible();
    await page.locator("#ds-wallet").fill(VALID_WALLET);
    await expect(page.getByText(/Enter a valid Stellar public key/)).toHaveCount(0);
    await expect(page.getByText("Valid", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Save recipient" }).click();
    const savedToast = page.getByRole("status").filter({ hasText: "Recipient saved" });
    await expect(savedToast).toBeVisible();
    await page.getByRole("button", { name: "Dismiss notification" }).click();
    await expect(savedToast).toHaveCount(0);

    const accordionTrigger = page.getByRole("button", { name: "How is reduced motion handled?" });
    await accordionTrigger.click();
    await expect(accordionTrigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText(/Every animation and transition inside the design system is disabled/)).toBeVisible();

    const dashboard = page.locator("#dashboard");
    const viewGroup = dashboard.getByRole("group", { name: "Dashboard preview view" });
    await viewGroup.getByRole("button", { name: "Batches" }).click();
    await expect(dashboard.getByRole("heading", { name: "Active batches" })).toBeVisible();
    await expect(dashboard.getByRole("cell", { name: "Design retainer — Nov" })).toBeVisible();
    await viewGroup.getByRole("button", { name: "Claims" }).click();
    await expect(dashboard.getByRole("heading", { name: "Private claims" })).toBeVisible();
    await expect(dashboard.getByText("Maya Chen", { exact: true })).toBeVisible();
    await viewGroup.getByRole("button", { name: "Summary" }).click();
    await expect(dashboard.getByRole("heading", { name: "Your payroll overview" })).toBeVisible();
  });

  test("supports mobile navigation without overflow and redirects /storybook", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/storybook");
    await expect(page).toHaveURL(/\/design-system$/);
    await expect(page.getByRole("heading", { level: 1, name: /Quiet surfaces/ })).toBeVisible();

    await page.getByRole("button", { name: "Open section navigation" }).click();
    const sidebarNav = page.getByRole("navigation", { name: "Sections" });
    await sidebarNav.getByRole("link", { name: /Color/ }).click();
    await expect(page).toHaveURL(/\/design-system#color$/);
    await page.locator("#color").waitFor();

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      width: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.width);
  });
});
