import { test, expect } from "@playwright/test";

test.describe("Formularz kontaktowy (walidacja + mock Formspree)", () => {
  test("Waliduje puste pola i wysyła poprawny payload JSON bez realnego maila", async ({
    page,
  }) => {
    let sentRequests = 0;
    let capturedBody: Record<string, unknown> | null = null;

    await page.route("https://formspree.io/f/mwpozdyn", async (route) => {
      sentRequests += 1;
      capturedBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
    });

    await page.addLocatorHandler(
      page.locator("#cookiescript_injected"),
      async () => {
        const closeBtn = page.locator("#cookiescript_close");
        if (await closeBtn.isVisible()) {
          await closeBtn.click();
        }
      },
    );

    await page.goto("/kontakt", { waitUntil: "load" });
    await page.waitForFunction(() => {
      const form = document.querySelector("form");
      return Boolean(
        form && Object.keys(form).some((k) => k.startsWith("__reactProps$")),
      );
    });

    const submitBtn = page.locator('form button[type="submit"]').first();
    await expect(submitBtn).toBeVisible();

    // 1. Pusty submit -> błędy walidacji, brak strzału do Formspree
    await submitBtn.click();
    await expect(page.locator("form p.text-destructive")).toHaveCount(4);
    expect(sentRequests).toBe(0);

    // 2. Poprawne dane -> 1 przechwycony POST i reset pól
    await page.locator("#name").fill("Jan Kowalski");
    await page.locator("#email").fill("jan.kowalski@example.com");
    await page.locator("#phone").fill("531890827");
    await page.locator("#service").selectOption("dywany");
    await page.locator("#message").fill("Proszę o wycenę prania dywanu 200x300 cm w Radomiu.");
    await page.locator("#terms").check();

    await submitBtn.click();

    await expect.poll(() => sentRequests).toBe(1);
    expect(capturedBody).toMatchObject({
      name: "Jan Kowalski",
      email: "jan.kowalski@example.com",
      phone: "531890827",
      service: "dywany",
      terms: true,
    });

    await expect(page.locator("#name")).toHaveValue("");
    await expect(page.locator("#terms")).not.toBeChecked();
  });
});
