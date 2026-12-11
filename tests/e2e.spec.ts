import { test, expect, type Page } from "@playwright/test";

const ALL_ROUTES = [
  "/",
  "/oferta",
  "/realizacje",
  "/sprzet",
  "/o-firmie",
  "/kontakt",
  "/regulamin",
  "/polityka-prywatnosci",
  "/en",
  "/en/services",
  "/en/portfolio",
  "/en/equipment",
  "/en/about-us",
  "/en/contact",
];

const THIRD_PARTY_HOSTS = [
  "googletagmanager.com",
  "google-analytics.com",
  "googleadservices.com",
  "doubleclick.net",
  "connect.facebook.net",
  "facebook.com",
  "clarity.ms",
];

function attachErrorCollectors(page: Page, baseURL: string) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const failedOwnRequests: string[] = [];
  const origin = new URL(baseURL).origin;

  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (!THIRD_PARTY_HOSTS.some((h) => text.includes(h))) {
        consoleErrors.push(text);
      }
    }
  });
  page.on("response", (res) => {
    const url = res.url();
    if (url.startsWith(origin) && res.status() >= 400) {
      failedOwnRequests.push(`${res.status()} ${url}`);
    }
  });

  return { pageErrors, consoleErrors, failedOwnRequests };
}

test.describe("SUPER PUCUŚ — E2E & SEO", () => {
  test("Wszystkie trasy z sitemap.xml renderują się bez błędów i z SEO meta", async ({
    page,
    baseURL,
  }) => {
    const collectors = attachErrorCollectors(page, baseURL!);

    for (const route of ALL_ROUTES) {
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(res?.status(), `HTTP status dla ${route}`).toBe(200);

      await expect(page.locator("#root")).not.toBeEmpty();
      await expect(page.locator("h1").first()).toBeVisible();

      const title = await page.title();
      expect(title.trim().length, `Pusty <title> na ${route}`).toBeGreaterThan(10);

      const canonical = await page
        .locator('link[rel="canonical"]')
        .first()
        .getAttribute("href");
      expect(canonical, `Brak canonical na ${route}`).toBeTruthy();

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(hasHorizontalOverflow, `Poziomy scroll na ${route}`).toBe(false);
    }

    expect(collectors.pageErrors, "Błędy JS (pageerror)").toEqual([]);
    expect(collectors.consoleErrors, "Błędy console.error").toEqual([]);
    expect(collectors.failedOwnRequests, "Błędy HTTP >= 400").toEqual([]);
  });

  test("Strona główna: LCP obraz, OG/Twitter .jpg, Schema.org JSON-LD i lazy sekcje", async ({
    page,
    request,
    baseURL,
    isMobile,
  }) => {
    const collectors = attachErrorCollectors(page, baseURL!);
    await page.goto("/", { waitUntil: "load" });

    if (!isMobile) {
      const heroImg = page.locator('img[src="/images/dywany/88.avif"]').first();
      await expect(heroImg).toBeVisible();
      await expect(async () => {
        const loaded = await heroImg.evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        );
        expect(loaded).toBe(true);
      }).toPass({ timeout: 10_000 });
    } else {
      await expect(page.locator("h1").first()).toBeVisible();
    }

    const ogImage = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    const twitterImage = await page
      .locator('meta[name="twitter:image"]')
      .getAttribute("content");
    expect(ogImage).toBe("https://pranie-dywanow.j.pl/images/dywany/88.jpg");
    expect(twitterImage).toBe("https://pranie-dywanow.j.pl/images/dywany/88.jpg");

    const ogImgRes = await request.get("/images/dywany/88.jpg");
    expect(ogImgRes.status()).toBe(200);

    const ldJsonBlocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    expect(ldJsonBlocks.length).toBeGreaterThan(0);
    for (const rawJson of ldJsonBlocks) {
      expect(() => JSON.parse(rawJson)).not.toThrow();
    }
    const combinedSchema = ldJsonBlocks.join(" ");
    expect(combinedSchema).toContain("mariuszek1989poczta@wp.pl");
    expect(combinedSchema).not.toContain("biuro@pranie-dywanow.j.pl");

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator("footer")).toBeVisible();

    expect(collectors.pageErrors).toEqual([]);
    expect(collectors.failedOwnRequests).toEqual([]);
  });

  test("Kalkulator wyceny: minimum 100 zł oraz wyliczenie > 100 zł", async ({
    page,
  }) => {
    await page.addLocatorHandler(
      page.locator("#cookiescript_injected"),
      async () => {
        const closeBtn = page.locator("#cookiescript_close");
        if (await closeBtn.isVisible()) {
          await closeBtn.click();
        }
      },
    );
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await page.getByRole("button", { name: /szybka wycena/i }).click();

    const widthInput = page.locator("#calc-width");
    const lengthInput = page.locator("#calc-length");
    const calcBtn = page.getByRole("button", { name: /oblicz cenę/i });

    await expect(widthInput).toBeVisible();

    await widthInput.fill("100");
    await lengthInput.fill("200");
    await calcBtn.click();
    await expect(page.getByText(/^100[,.]00\s*zł$/)).toBeVisible();

    await widthInput.fill("300");
    await lengthInput.fill("400");
    await calcBtn.click();
    await expect(page.getByText(/^336[,.]00\s*zł$/)).toBeVisible();

    await page.locator('button[aria-label="Zamknij"]').click();
    await expect(widthInput).toBeHidden();
  });

  test("Przełącznik języka PL <-> EN oraz tryb Dark/Light", async ({ page }) => {
    await page.goto("/oferta", { waitUntil: "domcontentloaded" });

    await page.locator("header button:visible", { hasText: /^EN$/ }).first().click();
    await expect(page).toHaveURL(/\/en\/services$/);

    await page.locator("header button:visible", { hasText: /^PL$/ }).first().click();
    await expect(page).toHaveURL(/\/oferta$/);

    const html = page.locator("html");
    const wasDark = await html.evaluate((el) => el.classList.contains("dark"));
    await page
      .locator(
        'header button[aria-label*="tryb"]:visible, header button[aria-label*="mode"]:visible',
      )
      .first()
      .click();
    const isDarkAfter = await html.evaluate((el) => el.classList.contains("dark"));
    expect(isDarkAfter).toBe(!wasDark);
  });

  test("Spójność plików SEO / AI / WebMCP (sitemap, llms, ard, ai-catalog)", async ({
    request,
  }) => {
    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect(sitemapText).toContain("<urlset");
    expect(sitemapText).toContain("https://pranie-dywanow.j.pl/oferta");
    expect(sitemapText).toContain("https://pranie-dywanow.j.pl/en/services");

    const llmsRes = await request.get("/llms.txt");
    expect(llmsRes.status()).toBe(200);
    const llmsText = await llmsRes.text();
    expect(llmsText).toContain("mariuszek1989poczta@wp.pl");
    expect(llmsText).not.toContain("biuro@pranie-dywanow.j.pl");
    expect(llmsText.toLowerCase()).not.toContain("tapicerki samochodowej");

    for (const jsonPath of [
      "/.well-known/ard.json",
      "/ard.json",
      "/.well-known/ai-catalog.json",
      "/ai-catalog.json",
    ]) {
      const res = await request.get(jsonPath);
      expect(res.status(), `Status dla ${jsonPath}`).toBe(200);
      const data = await res.json();
      expect(data.specVersion).toBe("1.0");
      expect(Array.isArray(data.entries)).toBe(true);
      expect(data.entries.length).toBeGreaterThanOrEqual(3);
    }
  });

  test("Surowy HTML podstron (bez JS) ma wlasne SEO meta, canonical, JSON-LD i zero 301", async ({
    request,
  }) => {
    const routes = [
      { route: "/", lang: "pl", expectBreadcrumb: false },
      { route: "/oferta", lang: "pl", expectBreadcrumb: true },
      { route: "/o-firmie", lang: "pl", expectBreadcrumb: true },
      { route: "/realizacje", lang: "pl", expectBreadcrumb: true },
      { route: "/sprzet", lang: "pl", expectBreadcrumb: true },
      { route: "/kontakt", lang: "pl", expectBreadcrumb: true },
      { route: "/regulamin", lang: "pl", expectBreadcrumb: true },
      { route: "/polityka-prywatnosci", lang: "pl", expectBreadcrumb: true },
      { route: "/en", lang: "en", expectBreadcrumb: false },
      { route: "/en/services", lang: "en", expectBreadcrumb: true },
      { route: "/en/about-us", lang: "en", expectBreadcrumb: true },
      { route: "/en/portfolio", lang: "en", expectBreadcrumb: true },
      { route: "/en/equipment", lang: "en", expectBreadcrumb: true },
      { route: "/en/contact", lang: "en", expectBreadcrumb: true },
      { route: "/en/terms-of-service", lang: "en", expectBreadcrumb: true },
      { route: "/en/privacy-policy", lang: "en", expectBreadcrumb: true },
    ];

    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const item of routes) {
      const res = await request.get(item.route, { maxRedirects: 0 });
      expect(res.status(), `Status bez redirect dla ${item.route}`).toBe(200);

      const html = await res.text();
      expect(html, `lang dla ${item.route}`).toContain(`<html lang="${item.lang}"`);
      expect(html, `canonical dla ${item.route}`).toContain(
        `rel="canonical" href="https://pranie-dywanow.j.pl${item.route}"`,
      );
      expect(html, `hreflang pl dla ${item.route}`).toContain('hreflang="pl"');
      expect(html, `hreflang en dla ${item.route}`).toContain('hreflang="en"');
      expect(html, `hreflang x-default dla ${item.route}`).toContain('hreflang="x-default"');

      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/);
      const title = titleMatch ? titleMatch[1].trim() : "";
      expect(title.length, `Pusty title na ${item.route}`).toBeGreaterThan(5);
      expect(titles.has(title), `Zduplikowany title na ${item.route}: ${title}`).toBe(false);
      titles.add(title);

      const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/);
      const desc = descMatch ? descMatch[1].trim() : "";
      expect(desc.length, `Pusty description na ${item.route}`).toBeGreaterThan(20);
      expect(descriptions.has(desc), `Zduplikowany description na ${item.route}`).toBe(false);
      descriptions.add(desc);

      const ldMatches = [
        ...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
      ];
      expect(
        ldMatches.length,
        `Liczba blokow JSON-LD na ${item.route}`,
      ).toBe(item.expectBreadcrumb ? 3 : 2);
      for (const m of ldMatches) {
        expect(() => JSON.parse(m[1])).not.toThrow();
      }
    }

    const hiddenRes = await request.get("/_prerender/oferta.html", { maxRedirects: 0 });
    expect(hiddenRes.status()).toBe(404);
  });

  test("Kalkulator: Pełny kosztorys 18 usług, strefa 30 km, szkic i runtime Doradcy AI", async ({
    page,
    baseURL,
  }) => {
    const collectors = attachErrorCollectors(page, baseURL!);
    await page.addLocatorHandler(
      page.locator("#cookiescript_injected"),
      async () => {
        const closeBtn = page.locator("#cookiescript_close");
        if (await closeBtn.isVisible()) {
          await closeBtn.click();
        }
      },
    );
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /szybka wycena/i }).click();

    await page.getByRole("tab", { name: /pełny kosztorys/i }).click();
    await page.locator("#full-offer-select").selectOption("floor-cleaning-standard");
    await page.locator("#full-offer-qty").fill("60");
    await page.getByRole("button", { name: /dodaj pozycję/i }).click();

    await expect(page.getByText(/900[,.]00\s*zł/).last()).toBeVisible();
    await page.locator("#full-locality").fill("Kozienice");
    await expect(page.getByText(/Kozienice.*30 km/i)).toBeVisible();

    await page.getByRole("button", { name: /przygotuj szkic zapytania/i }).click();
    const calcModal = page.locator('[aria-labelledby="pucus-calc-title"]');
    await expect(calcModal.locator('a[href^="mailto:mariuszek1989poczta@wp.pl"]')).toBeVisible();
    await expect(calcModal.locator('a[href="tel:+48531890827"]')).toBeVisible();

    await page.getByRole("tab", { name: /doradca ai/i }).click();
    await expect(page.locator("#agent-app .ns-chat")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#agent-app .ns-action-status")).toContainText(/(5 website actions connected|Połączono 5 akcji strony)/, { timeout: 10_000 });
    await expect(page.locator("#agent-app .ns-llmbadge")).toContainText(/(API key required|Wymagany klucz AI)/);
    await page.locator("#agent-app .ns-settings-advanced summary").click();
    await expect(page.locator("#agent-app #ns-in-use")).toContainText(/Aktywny: brak klucza/i);
    await expect(page.locator("#agent-app")).toContainText(/Po\u0142\u0105cz\s+z\s+Otari:\s*zaloguj\s+si\u0119/i);
    await expect(page.locator("#agent-app")).toContainText(/Twoja\s+przegl\u0105darka\s+wysy\u0142a\s+klucz\s+bezpo\u015brednio/i);
    await expect(page.locator("#agent-app")).not.toContainText(/no key yet|sign in to otari\.ai|approve a key|Your browser sends your key|Free tiers have usage limits/i);
    await page.getByRole("button", { name: /Dywan 200×300 cm/i }).click();
    await expect(calcModal.getByText(/193[,.]00\s*zł/).last()).toBeVisible();

    await page.locator('button[aria-label="Zamknij"]').click();
    expect(collectors.pageErrors, "Błędy JS w kalkulatorze/runtime").toEqual([]);
    expect(collectors.consoleErrors, "Błędy console.error w kalkulatorze/runtime").toEqual([]);
    expect(collectors.failedOwnRequests, "Błędy HTTP >= 400").toEqual([]);
  });

  test("Open Agentic Web: manifesty, sieć, well-known nsdeploy i action bridge", async ({
    request,
  }) => {
    for (const jsonPath of [
      "/catalog.json",
      "/agent-manifest.json",
      "/super_pucus.network.json",
      "/agent-mcp.json",
      "/links.json",
      "/.well-known/nsdeploy.json",
      "/.well-known/nsdeploy-agent.json",
      "/bridge/agent-manifest.json",
    ]) {
      const res = await request.get(jsonPath);
      expect(res.status(), `Status JSON ${jsonPath}`).toBe(200);
      await res.json();
    }

    for (const assetPath of [
      "/super_pucus.hocon",
      "/site-actions.js",
      "/bridge/action-bridge.html",
      "/bridge/bridge-actions.js",
      "/bridge/pricing-core.js",
      "/runtime/index.js",
    ]) {
      const res = await request.get(assetPath);
      expect(res.status(), `Status zasobu ${assetPath}`).toBe(200);
    }
  });
});