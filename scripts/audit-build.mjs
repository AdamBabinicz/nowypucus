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
  "sitemap.xml",
  "llms.txt",
  "ard.json",
  "ai-catalog.json",
  ".well-known/ard.json",
  ".well-known/ai-catalog.json",
  "images/dywany/88.avif",
  "images/dywany/88.jpg",
];
for (const rel of requiredFiles) {
  if (!fs.existsSync(path.join(DIST, rel))) {
    fail(`Brak pliku w dist/public: ${rel}`);
  }
}

// 2. Synchronizacja .well-known <-> public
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

if (errors.length > 0) {
  console.error("\nBLEDY AUDYTU:");
  for (const err of errors) console.error(" - " + err);
  process.exit(1);
}

console.log("\nOK: Audyt buildu (budzet JS/CSS, chunki, SEO/AI) zakonczony bez bledow.");
