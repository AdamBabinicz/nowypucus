import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";

const DIST = path.resolve("dist/public");
const ASSETS = path.join(DIST, "assets");
const errors = [];

const fail = (msg) => errors.push(msg);
const sha256 = (filePath) =>
  crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");

if (!fs.existsSync(DIST) || !fs.existsSync(ASSETS)) {
  console.error("Brak dist/public — uruchom najpierw npm run build.");
  process.exit(1);
}

// 1. Wymagane pliki statyczne
const requiredFiles = [
  ".htaccess",
  "index.html",
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
  "llms-full.txt",
  ".well-known/security.txt",
  "ard.json",
  "ai-catalog.json",
  ".well-known/ard.json",
  ".well-known/ai-catalog.json",
  "images/dywany/88.avif",
  "images/dywany/88.jpg",
  "catalog.json",
  "agent-manifest.json",
  "super_pucus.hocon",
  "super_pucus.network.json",
  "agent-mcp.json",
  "links.json",
  ".well-known/nsdeploy.json",
  ".well-known/nsdeploy-agent.json",
  "site-actions.js",
  "bridge/action-bridge.html",
  "bridge/agent-manifest.json",
  "bridge/bridge-actions.js",
  "bridge/pricing-core.js",
  "runtime/index.js",
];
for (const rel of requiredFiles) {
  if (!fs.existsSync(path.join(DIST, rel))) {
    fail(`Brak pliku w dist/public: ${rel}`);
  }
}

// 2. Synchronizacja .well-known <-> public oraz shared/catalog.json
const sharedCatalogPath = path.resolve("shared/catalog.json");
const distCatalogPath = path.join(DIST, "catalog.json");
if (fs.existsSync(sharedCatalogPath) && fs.existsSync(distCatalogPath) && sha256(sharedCatalogPath) !== sha256(distCatalogPath)) {
  fail("Rozjazd zawartosci pomiedzy shared/catalog.json a dist/public/catalog.json");
}
for (const name of ["ard.json", "ai-catalog.json"]) {
  const a = path.join(DIST, name);
  const b = path.join(DIST, ".well-known", name);
  if (fs.existsSync(a) && fs.existsSync(b) && sha256(a) !== sha256(b)) {
    fail(`Rozjazd zawartosci pomiedzy ${name} a .well-known/${name}`);
  }
}

// 3. Budzet JS/CSS i weryfikacja code splittingu
const assetFiles = fs.readdirSync(ASSETS);
const findAsset = (prefix, ext) =>
  assetFiles.find((f) => f.startsWith(prefix) && f.endsWith(ext));

const budgets = [
  { prefix: "index-", ext: ".js", maxGzipKiB: 68 },
  { prefix: "react-", ext: ".js", maxGzipKiB: 85 },
  { prefix: "style-", ext: ".css", maxGzipKiB: 28 },
];

console.log("=== Budzet paczek w dist/public/assets ===");
for (const b of budgets) {
  const file = findAsset(b.prefix, b.ext);
  if (!file) {
    fail(`Nie znaleziono paczki ${b.prefix}*${b.ext}`);
    continue;
  }
  const buf = fs.readFileSync(path.join(ASSETS, file));
  const rawKiB = (buf.length / 1024).toFixed(1);
  const gzipKiB = (zlib.gzipSync(buf).length / 1024).toFixed(1);
  console.log(`  ${file.padEnd(30)} raw: ${rawKiB} KiB | gzip: ${gzipKiB} KiB (limit ${b.maxGzipKiB} KiB)`);
  if (Number(gzipKiB) > b.maxGzipKiB) {
    fail(`${file} przekroczyl limit gzip: ${gzipKiB} > ${b.maxGzipKiB} KiB`);
  }
}

for (const lazyChunk of ["ContactForm-", "PriceCalculator-", "GallerySlider-", "Oferta-"]) {
  if (!findAsset(lazyChunk, ".js")) {
    fail(`Brak osobnego leniwego chunka ${lazyChunk}*.js`);
  }
}

// 4. Higiena tresci HTML / SEO / AI
const html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
if (html.includes("biuro@pranie-dywanow.j.pl")) {
  fail("dist/public/index.html nadal zawiera stary e-mail biuro@pranie-dywanow.j.pl");
}
if (!html.includes("https://pranie-dywanow.j.pl/images/dywany/88.jpg")) {
  fail("dist/public/index.html nie zawiera og:image/twitter:image .../88.jpg");
}

const llms = fs.readFileSync(path.join(DIST, "llms.txt"), "utf8");
if (llms.includes("biuro@pranie-dywanow.j.pl") || llms.toLowerCase().includes("tapicerki samochodowej")) {
  fail("dist/public/llms.txt zawiera nieaktualny e-mail lub tapicerke samochodowa");
}

// 5. Prerenderowane podstrony HTML + ochrona przed Apache DirectorySlash 301
const forbiddenRouteDirs = [
  "oferta",
  "o-firmie",
  "realizacje",
  "sprzet",
  "kontakt",
  "regulamin",
  "polityka-prywatnosci",
  "wrzutka",
  "en",
];
for (const dirName of forbiddenRouteDirs) {
  if (fs.existsSync(path.join(DIST, dirName))) {
    fail(`W dist/public istnieje fizyczny katalog "${dirName}/" — grozi 301 DirectorySlash na cba.pl!`);
  }
}

const htaccessContent = fs.readFileSync(path.join(DIST, ".htaccess"), "utf8");
if (!htaccessContent.includes("/_prerender/")) {
  fail("dist/public/.htaccess nie zawiera regul przepisywania na /_prerender/");
}

const prerenderChecks = [
  { route: "/", file: "index.html", lang: "pl", expectBreadcrumb: false },
  { route: "/oferta", file: "_prerender/oferta.html", lang: "pl", expectBreadcrumb: true },
  { route: "/o-firmie", file: "_prerender/o-firmie.html", lang: "pl", expectBreadcrumb: true },
  { route: "/realizacje", file: "_prerender/realizacje.html", lang: "pl", expectBreadcrumb: true },
  { route: "/sprzet", file: "_prerender/sprzet.html", lang: "pl", expectBreadcrumb: true },
  { route: "/kontakt", file: "_prerender/kontakt.html", lang: "pl", expectBreadcrumb: true },
  { route: "/regulamin", file: "_prerender/regulamin.html", lang: "pl", expectBreadcrumb: true },
  { route: "/polityka-prywatnosci", file: "_prerender/polityka-prywatnosci.html", lang: "pl", expectBreadcrumb: true },
  { route: "/en", file: "_prerender/en.html", lang: "en", expectBreadcrumb: false },
  { route: "/en/services", file: "_prerender/en/services.html", lang: "en", expectBreadcrumb: true },
  { route: "/en/about-us", file: "_prerender/en/about-us.html", lang: "en", expectBreadcrumb: true },
  { route: "/en/portfolio", file: "_prerender/en/portfolio.html", lang: "en", expectBreadcrumb: true },
  { route: "/en/equipment", file: "_prerender/en/equipment.html", lang: "en", expectBreadcrumb: true },
  { route: "/en/contact", file: "_prerender/en/contact.html", lang: "en", expectBreadcrumb: true },
  { route: "/en/terms-of-service", file: "_prerender/en/terms-of-service.html", lang: "en", expectBreadcrumb: true },
  { route: "/en/privacy-policy", file: "_prerender/en/privacy-policy.html", lang: "en", expectBreadcrumb: true },
];

const seenTitles = new Set();
const seenDescriptions = new Set();

for (const item of prerenderChecks) {
  const fullPath = path.join(DIST, item.file);
  if (!fs.existsSync(fullPath)) {
    fail(`Brak prerenderowanego pliku: ${item.file}`);
    continue;
  }

  const pageHtml = fs.readFileSync(fullPath, "utf8");
  const head1024 = Buffer.from(pageHtml, "utf8").subarray(0, 1024).toString("utf8");
  if (!/charset=["']?UTF-8/i.test(head1024)) {
    fail(`${item.file}: <meta charset="UTF-8"> poza pierwszymi 1024 bajtami`);
  }

  if (!new RegExp(`<html\\s+lang="${item.lang}"`).test(pageHtml)) {
    fail(`${item.file}: brak <html lang="${item.lang}">`);
  }

  const titleMatch = pageHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/);
  const titleVal = titleMatch ? titleMatch[1].trim() : "";
  if (!titleVal) {
    fail(`${item.file}: pusty <title>`);
  } else if (seenTitles.has(titleVal)) {
    fail(`${item.file}: zduplikowany <title> ("${titleVal}")`);
  } else {
    seenTitles.add(titleVal);
  }

  const descMatch = pageHtml.match(/<meta\s+name="description"\s+content="([^"]*)"/);
  const descVal = descMatch ? descMatch[1].trim() : "";
  if (!descVal) {
    fail(`${item.file}: pusty meta description`);
  } else if (seenDescriptions.has(descVal)) {
    fail(`${item.file}: zduplikowany meta description`);
  } else {
    seenDescriptions.add(descVal);
  }

  const expectedCanonical = `https://pranie-dywanow.j.pl${item.route}`;
  if (!pageHtml.includes(`rel="canonical" href="${expectedCanonical}"`)) {
    fail(`${item.file}: brak canonical=${expectedCanonical}`);
  }

  if (
    !pageHtml.includes('hreflang="pl"') ||
    !pageHtml.includes('hreflang="en"') ||
    !pageHtml.includes('hreflang="x-default"')
  ) {
    fail(`${item.file}: brak kompletu linkow hreflang`);
  }

  if (pageHtml.includes("biuro@pranie-dywanow.j.pl")) {
    fail(`${item.file}: zawiera stary e-mail biuro@pranie-dywanow.j.pl`);
  }

  const ldMatches = [...pageHtml.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  const expectedSchemas = item.expectBreadcrumb ? 3 : 2;
  if (ldMatches.length !== expectedSchemas) {
    fail(`${item.file}: oczekiwano ${expectedSchemas} blokow JSON-LD, znaleziono ${ldMatches.length}`);
  }
  for (const m of ldMatches) {
    try {
      JSON.parse(m[1]);
    } catch {
      fail(`${item.file}: niepoprawny JSON-LD`);
    }
  }
}

// 6. Kompletnosc sitemap.xml (16/16 tras) oraz robots.txt
const sitemapXml = fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8");
for (const item of prerenderChecks) {
  const expectedLoc = `<loc>https://pranie-dywanow.j.pl${item.route}</loc>`;
  if (!sitemapXml.includes(expectedLoc)) {
    fail(`dist/public/sitemap.xml: brak wpisu ${expectedLoc}`);
  }
}

const noindexChecks = [
  { route: "/wrzutka", file: "_prerender/wrzutka.html", lang: "pl" },
  { route: "/en/upload", file: "_prerender/en/upload.html", lang: "en" },
];
for (const item of noindexChecks) {
  const fullPath = path.join(DIST, item.file);
  if (!fs.existsSync(fullPath)) {
    fail(`Brak prerenderowanego pliku noindex: ${item.file}`);
    continue;
  }
  const pageHtml = fs.readFileSync(fullPath, "utf8");
  if (!new RegExp(`<html\\s+lang="${item.lang}"`).test(pageHtml)) {
    fail(`${item.file}: brak <html lang="${item.lang}">`);
  }
  if (!/name=["']robots["'][^>]*content=["']noindex,\s*nofollow["']/i.test(pageHtml)) {
    fail(`${item.file}: brak <meta name="robots" content="noindex, nofollow">`);
  }
  if (sitemapXml.includes(`<loc>https://pranie-dywanow.j.pl${item.route}</loc>`)) {
    fail(`dist/public/sitemap.xml nie powinien zawierac trasy noindex ${item.route}`);
  }
}

const robotsTxt = fs.readFileSync(path.join(DIST, "robots.txt"), "utf8");
if (!robotsTxt.includes("Sitemap: https://pranie-dywanow.j.pl/sitemap.xml")) {
  fail("dist/public/robots.txt nie zawiera dyrektywy Sitemap");
}

if (errors.length > 0) {
  console.error("\nBLEDY AUDYTU:");
  for (const err of errors) console.error(" - " + err);
  process.exit(1);
}

console.log("\nOK: Audyt buildu (budzet JS/CSS, chunki, SEO/AI) zakonczony bez bledow.");
