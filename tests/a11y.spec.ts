import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const A11Y_ROUTES = ["/", "/oferta", "/realizacje", "/sprzet", "/o-firmie", "/kontakt"];

test.use({ reducedMotion: "reduce" });

test.describe("Dostępność WCAG (Accessibility 100)", () => {
  for (const route of A11Y_ROUTES) {
    test(`Brak naruszeń WCAG 2.1 AA na ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: "load" });
      await expect(page.locator("h1").first()).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.scrollTo(0, 0));

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude("#cookiescript_injected_wrapper")
        .analyze();

      const summary = results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        targets: v.nodes.map((n) => n.target.join(" ")),
      }));

      expect(summary, `Naruszenia na ${route}`).toEqual([]);
    });
  }
});
