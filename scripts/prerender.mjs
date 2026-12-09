import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIST = path.resolve(ROOT, "dist/public");
const PRERENDER_DIR = path.join(DIST, "_prerender");
const BASE_URL = "https://pranie-dywanow.j.pl";

const baseHtmlPath = path.join(DIST, "index.html");
if (!fs.existsSync(baseHtmlPath)) {
  console.error("Brak dist/public/index.html — najpierw uruchom vite build.");
  process.exit(1);
}

const translations = {
  pl: JSON.parse(
    fs.readFileSync(path.resolve(ROOT, "client/src/translations/pl.json"), "utf8"),
  ),
  en: JSON.parse(
    fs.readFileSync(path.resolve(ROOT, "client/src/translations/en.json"), "utf8"),
  ),
};

const ROUTES = [
  {
    key: "home",
    pl: "/",
    en: "/en",
    getTitle: (tr) => tr.meta.homeTitle,
    getDescription: (tr) => tr.meta.homeDescription,
  },
  {
    key: "offer",
    pl: "/oferta",
    en: "/en/services",
    getTitle: (tr) => tr.meta.servicesTitle,
    getDescription: (tr) => tr.meta.servicesDescription,
  },
  {
    key: "about",
    pl: "/o-firmie",
    en: "/en/about-us",
    getTitle: (tr) => tr.meta.aboutTitle,
    getDescription: (tr) => tr.meta.aboutDescription,
  },
  {
    key: "portfolio",
    pl: "/realizacje",
    en: "/en/portfolio",
    getTitle: (tr) => tr.meta.portfolioTitle,
    getDescription: (tr) => tr.meta.portfolioDescription,
  },
  {
    key: "equipment",
    pl: "/sprzet",
    en: "/en/equipment",
    getTitle: (tr) => tr.meta.equipmentTitle,
    getDescription: (tr) => tr.meta.equipmentDescription,
  },
  {
    key: "contact",
    pl: "/kontakt",
    en: "/en/contact",
    getTitle: (tr) => tr.meta.contactTitle,
    getDescription: (tr) => tr.meta.contactDescription,
  },
  {
    key: "terms",
    pl: "/regulamin",
    en: "/en/terms-of-service",
    getTitle: (tr) => tr.meta.termsTitle,
    getDescription: (tr) => tr.meta.termsDescription,
  },
  {
    key: "privacy",
    pl: "/polityka-prywatnosci",
    en: "/en/privacy-policy",
    getTitle: (tr) => `${tr.privacy.pageTitle} | SUPER PUCUŚ`,
    getDescription: (tr) => tr.privacy.metaDescription,
  },
];

const HASH_SLUGS = {
  pl: {
    carpets: "dywany",
    flooring: "wykladziny",
    upholstery: "meble",
    drying: "dosuszanie",
    pavers: "kostka",
    tiles: "plytki",
  },
  en: {
    carpets: "carpets",
    flooring: "flooring",
    upholstery: "furniture",
    drying: "drying",
    pavers: "pavers",
    tiles: "tiles",
  },
};

const SOCIAL_LINKS = [
  "https://www.facebook.com/super.pucus",
  "https://www.instagram.com/mariuszkucharski7",
  "https://m.me/super.pucus",
  "https://twitter.com/Mariusz04417578",
  "https://pl.pinterest.com/praniedywanow03",
  "https://www.youtube.com/@SuperPucusRadom",
  "https://maps.app.goo.gl/htxu5uJDo4ZiFsKo6",
  "https://www.linkedin.com/in/mariusz-kucharski-4a6508301/",
];

const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const safeJsonLd = (obj) =>
  JSON.stringify(obj).replace(/</g, "\\u003c");

function buildSchemas(routeEntry, lang) {
  const tr = translations[lang];
  const hashes = HASH_SLUGS[lang];
  const offerPath = lang === "pl" ? "/oferta" : "/en/services";
  const offerPageUrl = `${BASE_URL}${offerPath}`;

  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "DryCleaningOrLaundry"],
    "@id": `${BASE_URL}/#localbusiness`,
    name: tr.schema.serviceName,
    description: tr.schema.serviceDescription,
    url: BASE_URL,
    telephone: "+48531890827",
    email: "mariuszek1989poczta@wp.pl",
    image: `${BASE_URL}/images/dywany/88.avif`,
    logo: `${BASE_URL}/android-chrome-192x192.png`,
    priceRange: "$$",
    currenciesAccepted: "PLN",
    paymentAccepted: "Cash, Credit Card, BLIK, Bank Transfer",
    address: {
      "@type": "PostalAddress",
      streetAddress: tr.schema.streetAddress,
      addressLocality: tr.schema.locality,
      postalCode: tr.schema.postalCode,
      addressCountry: tr.schema.country,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 51.4027,
      longitude: 21.1471,
    },
    areaServed: [
      { "@type": "City", name: "Radom" },
      { "@type": "City", name: "Kozienice" },
      { "@type": "City", name: "Pionki" },
      { "@type": "City", name: "Skaryszew" },
      { "@type": "City", name: "Szydłowiec" },
      { "@type": "City", name: "Iłża" },
      { "@type": "AdministrativeArea", name: "Jedlińsk" },
      { "@type": "AdministrativeArea", name: "Kowala" },
      { "@type": "AdministrativeArea", name: "województwo mazowieckie" },
    ],
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "08:00",
        closes: "17:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: "Saturday",
        opens: "09:00",
        closes: "15:00",
      },
    ],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: lang === "en" ? "Cleaning Services" : "Oferta usług czyszczących",
      itemListElement: [
        {
          "@type": "Offer",
          url: `${offerPageUrl}#${hashes.carpets}`,
          priceCurrency: "PLN",
          price: "28",
          itemOffered: {
            "@type": "Service",
            name: tr.services.carpetCleaning,
            description: tr.services.carpetCleaningDesc,
          },
        },
        {
          "@type": "Offer",
          url: `${offerPageUrl}#${hashes.flooring}`,
          priceCurrency: "PLN",
          price: "15",
          itemOffered: {
            "@type": "Service",
            name: tr.services.floorCleaning,
            description: tr.services.floorCleaningDesc,
          },
        },
        {
          "@type": "Offer",
          url: `${offerPageUrl}#${hashes.upholstery}`,
          priceCurrency: "PLN",
          price: "15",
          itemOffered: {
            "@type": "Service",
            name: tr.services.furnitureCleaning,
            description: tr.services.furnitureCleaningDesc,
          },
        },
        {
          "@type": "Offer",
          url: `${offerPageUrl}#${hashes.drying}`,
          priceCurrency: "PLN",
          price: "50",
          itemOffered: {
            "@type": "Service",
            name: tr.services.drying,
            description: tr.services.dryingDesc,
          },
        },
        {
          "@type": "Offer",
          url: `${offerPageUrl}#${hashes.pavers}`,
          priceCurrency: "PLN",
          price: "7",
          itemOffered: {
            "@type": "Service",
            name: tr.services.paverCleaning,
            description: tr.services.paverCleaningDesc,
          },
        },
        {
          "@type": "Offer",
          url: `${offerPageUrl}#${hashes.tiles}`,
          priceCurrency: "PLN",
          price: "12",
          itemOffered: {
            "@type": "Service",
            name: tr.services.tileCleaning,
            description: tr.services.tileCleaningDesc,
          },
        },
      ],
    },
    sameAs: SOCIAL_LINKS,
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: tr.schema.websiteName,
    url: BASE_URL,
    inLanguage: lang,
  };

  const schemas = [serviceSchema, websiteSchema];

  if (routeEntry.key !== "home") {
    const homeUrl = `${BASE_URL}${lang === "pl" ? "/" : "/en"}`;
    const routePath = routeEntry[lang];
    const slugSegment = routePath.replace(/^\/(en\/)?/, "");
    const crumbName = tr.breadcrumbs?.[slugSegment] || slugSegment.replace(/-/g, " ");

    schemas.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: tr.breadcrumbs?.home || (lang === "en" ? "Home" : "Strona Główna"),
          item: homeUrl,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: crumbName,
          item: `${BASE_URL}${routePath}`,
        },
      ],
    });
  }

  return schemas;
}

function replaceMetaTag(html, regex, replacement) {
  if (!regex.test(html)) {
    throw new Error(`Nie znaleziono wzorca w szablonie HTML: ${regex}`);
  }
  return html.replace(regex, () => replacement);
}

function renderRouteHtml(baseHtml, routeEntry, lang) {
  const tr = translations[lang];
  const title = routeEntry.getTitle(tr);
  const description = routeEntry.getDescription(tr);
  const routePath = routeEntry[lang];
  const canonicalUrl = `${BASE_URL}${routePath}`;
  const plUrl = `${BASE_URL}${routeEntry.pl}`;
  const enUrl = `${BASE_URL}${routeEntry.en}`;
  const ogLocale = lang === "en" ? "en_US" : "pl_PL";

  let html = baseHtml;

  html = replaceMetaTag(
    html,
    /<html\s+lang="[^"]*"/,
    `<html lang="${lang}"`,
  );

  html = replaceMetaTag(
    html,
    /<title(?:\s+data-rh="true")?>[\s\S]*?<\/title>/,
    `<title data-rh="true">${escapeHtml(title)}</title>`,
  );

  html = replaceMetaTag(
    html,
    /<meta\s+name="description"[\s\S]*?content="[^"]*"[^>]*\/?>/,
    `<meta name="description" content="${escapeHtml(description)}" data-rh="true" />`,
  );

  html = replaceMetaTag(
    html,
    /<link\s+rel="canonical"[\s\S]*?href="[^"]*"[^>]*\/?>/,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" data-rh="true" />`,
  );

  html = replaceMetaTag(
    html,
    /<meta\s+property="og:title"[\s\S]*?content="[^"]*"[^>]*\/?>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
  );

  html = replaceMetaTag(
    html,
    /<meta\s+property="og:description"[\s\S]*?content="[^"]*"[^>]*\/?>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
  );

  html = replaceMetaTag(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
  );

  html = replaceMetaTag(
    html,
    /<meta\s+property="og:locale"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:locale" content="${ogLocale}" />`,
  );

  html = replaceMetaTag(
    html,
    /<meta\s+name="twitter:title"[\s\S]*?content="[^"]*"[^>]*\/?>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
  );

  html = replaceMetaTag(
    html,
    /<meta\s+name="twitter:description"[\s\S]*?content="[^"]*"[^>]*\/?>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
  );

  html = replaceMetaTag(
    html,
    /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:url" content="${escapeHtml(canonicalUrl)}" />`,
  );

  html = html.replace(
    /\s*<link\s+rel="alternate"\s+hreflang="[^"]*"[^>]*data-rh="true"\s*\/?>/g,
    "",
  );
  html = html.replace(
    /\s*<script\s+type="application\/ld\+json"\s+data-rh="true">[\s\S]*?<\/script>/g,
    "",
  );

  const schemas = buildSchemas(routeEntry, lang);
  const headInjections = [
    `<link rel="alternate" hreflang="pl" href="${escapeHtml(plUrl)}" data-rh="true" />`,
    `<link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}" data-rh="true" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(plUrl)}" data-rh="true" />`,
    ...(routeEntry.key === "offer"
      ? [
          `<link rel="preload" as="image" href="/images/dywany/83.avif" fetchpriority="high" />`,
        ]
      : []),
    ...schemas.map(
      (schema) =>
        `<script type="application/ld+json" data-rh="true">${safeJsonLd(schema)}</script>`,
    ),
  ].join("\n    ");

  html = replaceMetaTag(html, /<\/head>/, `    ${headInjections}\n  </head>`);
  return html;
}

const baseHtml = fs.readFileSync(baseHtmlPath, "utf8");
fs.rmSync(PRERENDER_DIR, { recursive: true, force: true });
fs.mkdirSync(PRERENDER_DIR, { recursive: true });

let count = 0;

for (const routeEntry of ROUTES) {
  for (const lang of ["pl", "en"]) {
    const routePath = routeEntry[lang];
    const rendered = renderRouteHtml(baseHtml, routeEntry, lang);

    if (routePath === "/") {
      fs.writeFileSync(baseHtmlPath, rendered, "utf8");
    } else {
      const relFile = `${routePath.replace(/^\//, "")}.html`;
      const targetPath = path.join(PRERENDER_DIR, relFile);
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, rendered, "utf8");
    }
    count += 1;
  }
}

console.log(`Prerender SEO zakonczony: wygenerowano ${count} tras HTML (root + _prerender/).`);
