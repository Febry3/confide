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

    const trustTheme = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const text = document.querySelector(".ds")?.textContent ?? "";
      return {
        canvas: root.getPropertyValue("--color-ds-canvas").trim(),
        blue: root.getPropertyValue("--color-ds-blue").trim(),
        hasLegacyOrange: root.getPropertyValue("--color-ds-orange").trim() !== "",
        hasEmDash: text.includes("\u2014"),
        hasEnDash: text.includes("\u2013"),
      };
    });
    expect(trustTheme.canvas).toBe("#f3f6fa");
    expect(trustTheme.blue).toBe("#1d4ed8");
    expect(trustTheme.hasLegacyOrange).toBe(false);
    expect(trustTheme.hasEmDash).toBe(false);
    expect(trustTheme.hasEnDash).toBe(false);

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
    await expect(dashboard.getByRole("cell", { name: "Design retainer (Nov)" })).toBeVisible();
    await viewGroup.getByRole("button", { name: "Claims" }).click();
    await expect(dashboard.getByRole("heading", { name: "Private claims" })).toBeVisible();
    await expect(dashboard.getByText("Maya Chen", { exact: true })).toBeVisible();
    await viewGroup.getByRole("button", { name: "Summary" }).click();
    await expect(dashboard.getByRole("heading", { name: "Your payroll overview" })).toBeVisible();
  });

  test("toggles the skeleton loader between loading and loaded states", async ({ page }) => {
    await page.goto("/design-system");
    const skeletons = page.locator("#skeletons");
    await skeletons.scrollIntoViewIfNeeded();

    const loadingRegion = skeletons.locator('[aria-busy="true"]');
    await expect(loadingRegion).toBeVisible();
    await expect(skeletons.locator(".ds-skeleton").first()).toBeVisible();
    expect(await skeletons.locator("svg").count()).toBeGreaterThan(0);

    await skeletons.getByRole("button", { name: "Preview loaded state" }).click();
    await expect(skeletons.locator('[aria-busy="false"]')).toBeVisible();
    await expect(skeletons.getByText("Protected volume")).toBeVisible();
    await expect(skeletons.getByText(/\$48,250\.00/)).toBeVisible();
    await expect(skeletons.getByRole("button", { name: "Replay skeleton" })).toBeVisible();

    await skeletons.getByRole("button", { name: "Replay skeleton" }).click();
    await expect(skeletons.locator('[aria-busy="true"]')).toBeVisible();
    await expect(skeletons.locator(".ds-skeleton").first()).toBeVisible();
  });

  test("renders loading circles, traps modal focus, and fires Sonner toasts", async ({ page }) => {
    await page.goto("/design-system");

    const loading = page.locator("#loading");
    await loading.scrollIntoViewIfNeeded();
    await expect(loading.getByRole("status").first()).toBeVisible();
    expect(await loading.locator(".animate-spin").count()).toBeGreaterThanOrEqual(6);
    await expect(loading.getByText("Fetching escrow status from Stellar Testnet.")).toBeVisible();
    await expect(loading.getByRole("button", { name: "Loading batches" })).toHaveAttribute("aria-busy", "true");

    const modalSection = page.locator("#modal");
    await modalSection.scrollIntoViewIfNeeded();
    const trigger = modalSection.getByRole("button", { name: "Open modal" });
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "Lock batch escrow?" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("$36,435.00")).toBeVisible();

    await page.keyboard.press("Tab");
    const focusStaysInDialog = await page.evaluate(() =>
      Boolean(document.activeElement?.closest('[role="dialog"]')),
    );
    expect(focusStaysInDialog).toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();

    await trigger.click();
    await page
      .getByRole("dialog", { name: "Lock batch escrow?" })
      .getByRole("button", { name: "Lock batch escrow" })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Escrow lock queued" })).toBeVisible();
    await page.getByRole("button", { name: "Dismiss notification" }).click();

    const sonner = page.locator("#sonner");
    await sonner.scrollIntoViewIfNeeded();
    const sonnerToasts = page.locator("[data-sonner-toast]");

    await sonner.getByRole("button", { name: "Success toast" }).click();
    await expect(sonnerToasts.filter({ hasText: "Batch approved" })).toBeVisible();
    await expect(sonnerToasts.filter({ hasText: "3 rows cleared for Reflector FX pricing." })).toBeVisible();

    await sonner.getByRole("button", { name: "Dismiss all" }).click();
    await expect(sonnerToasts).toHaveCount(0);

    await sonner.getByRole("button", { name: "Promise toast" }).click();
    await expect(sonnerToasts.filter({ hasText: "Funding escrow on Stellar Testnet" })).toBeVisible();
    await expect(sonnerToasts.filter({ hasText: "Escrow funded" })).toBeVisible({ timeout: 6000 });

    await sonner.getByRole("button", { name: "Dismiss all" }).click();
    await expect(sonnerToasts).toHaveCount(0);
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
