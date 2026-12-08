import { test, expect } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const VISUAL_ROUTES = [
  { name: "home", path: "/" },
  { name: "oferta", path: "/oferta" },
];

test.describe("Regresja wizualna (Visual Regression)", () => {
  for (const route of VISUAL_ROUTES) {
    test(`Układ wizualny na ${route.path}`, async ({ page }) => {
      await page.goto(route.path, { waitUntil: "load" });
      await expect(page.locator("h1").first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);

      await expect(page).toHaveScreenshot(`${route.name}.png`, {
        animations: "disabled",
        maxDiffPixelRatio: 0.02,
        mask: [
          page.locator("#cookiescript_injected_wrapper"),
          page.locator("#cookiescript_badge"),
        ],
      });
    });
  }
});
