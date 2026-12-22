import { test, expect } from "@playwright/test";

test.describe("Bezpieczeństwo: nagłówki HTTP i CSP", () => {
  test("Nagłówki głównej strony, 404, mostka P2P i sandbox-worker (tylko prod)", async ({
    request,
    baseURL,
  }) => {
    const isLocal =
      !baseURL ||
      baseURL.includes("127.0.0.1") ||
      baseURL.includes("localhost");
    test.skip(isLocal, "Nagłówki .htaccess są serwowane dopiero na produkcji.");

    const home = await request.get("/");
    expect(home.status()).toBe(200);
    const h = home.headers();
    expect(h["strict-transport-security"]).toContain("max-age=31536000");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("SAMEORIGIN");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=()");
    expect(h["content-security-policy"]).toContain("default-src 'self'");
    expect(h["content-security-policy-report-only"]).toBeUndefined();

    const notFound = await request.get("/404-nie-istnieje-test");
    expect(notFound.status()).toBe(404);
    expect(notFound.headers()["permissions-policy"]).toContain("camera=()");
    expect(notFound.headers()["content-security-policy"]).toContain("default-src 'self'");
    expect(notFound.headers()["content-security-policy-report-only"]).toBeUndefined();

    const bridge = await request.get("/bridge/action-bridge.html");
    expect(bridge.status()).toBe(200);
    expect(bridge.headers()["x-frame-options"]).toBeUndefined();
    expect(bridge.headers()["content-security-policy"]).toBe("frame-ancestors *");

    const runtimeIndex = await request.get("/runtime/index.js");
    expect(runtimeIndex.status()).toBe(200);
    expect(runtimeIndex.headers()["cache-control"]).toContain("no-cache");

    const worker = await request.get("/runtime/sandbox-worker.js");
    expect(worker.status()).toBe(200);
    expect(worker.headers()["content-security-policy"]).toBe(
      "sandbox allow-scripts; default-src 'none'",
    );
    expect(worker.headers()["cache-control"]).toContain("no-cache");
  });

  test("Zero naruszeń CSP po interakcji (analityka) i w Doradcy AI", async ({
    page,
    baseURL,
  }) => {
    const isLocal =
      !baseURL ||
      baseURL.includes("127.0.0.1") ||
      baseURL.includes("localhost");
    test.skip(isLocal, "CSP z .htaccess działa dopiero na produkcji.");

    await page.addLocatorHandler(
      page.locator("#cookiescript_injected"),
      async () => {
        const closeBtn = page.locator("#cookiescript_close");
        if (await closeBtn.isVisible()) {
          await closeBtn.click();
        }
      },
    );

    await page.addInitScript(() => {
      (window as unknown as { __cspViolations: string[] }).__cspViolations = [];
      document.addEventListener("securitypolicyviolation", (e) => {
        (window as unknown as { __cspViolations: string[] }).__cspViolations.push(
          `${e.effectiveDirective} | blocked=${e.blockedURI} | disp=${e.disposition}`,
        );
      });
    });

    await page.goto("/", { waitUntil: "load" });
    await page.mouse.move(20, 20);
    await page.mouse.wheel(0, 10);
    await page.waitForTimeout(3000);

    await page.getByRole("button", { name: /szybka wycena/i }).click();
    await page.getByRole("tab", { name: /doradca ai/i }).click();
    await expect(page.locator("#agent-app .ns-chat")).toBeVisible({
      timeout: 10_000,
    });
    await page.waitForTimeout(1000);

    const violations = await page.evaluate(
      () => (window as unknown as { __cspViolations: string[] }).__cspViolations,
    );
    expect(violations, `Naruszenia CSP:\n${violations.join("\n")}`).toEqual([]);
  });
});
