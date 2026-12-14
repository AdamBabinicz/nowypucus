import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import plTranslation from "@/translations/pl.json";

const ORPHAN_RE =
  /(^|[\s(„"'\u00A0])([a-zA-Z]|do|na|od|po|za|ze|we|Do|Na|Od|Po|Za|Ze|We)\s+/g;
const orphanCache = new Map<string, string>();

// Centralny filtr eliminujący wiszące spójniki (sierotki) na końcach wierszy
const polishOrphansPostProcessor = {
  type: "postProcessor" as const,
  name: "polishOrphans",
  process(value: string) {
    if (typeof value !== "string" || value.length < 3) return value;
    const cached = orphanCache.get(value);
    if (cached !== undefined) return cached;
    ORPHAN_RE.lastIndex = 0;
    const step1 = value.replace(ORPHAN_RE, "$1$2\u00A0");
    ORPHAN_RE.lastIndex = 0;
    const result = step1.replace(ORPHAN_RE, "$1$2\u00A0");
    if (orphanCache.size < 1000) orphanCache.set(value, result);
    return result;
  },
};

const resources = {
  pl: {
    translation: plTranslation,
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .use(polishOrphansPostProcessor)
  .init({
    resources,
    fallbackLng: "pl",
    debug: false,
    postProcess: ["polishOrphans"],
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
    },
  });

const origChangeLanguage = i18n.changeLanguage.bind(i18n);

export async function ensureLanguageLoaded(lng?: string): Promise<void> {
  if (lng && lng.startsWith("en") && !i18n.hasResourceBundle("en", "translation")) {
    const mod = await import("@/translations/en.json");
    i18n.addResourceBundle("en", "translation", mod.default, true, true);
  }
}

i18n.changeLanguage = ((
  lng?: string,
  callback?: Parameters<typeof origChangeLanguage>[1],
) => {
  if (
    lng &&
    lng.startsWith("en") &&
    !i18n.hasResourceBundle("en", "translation")
  ) {
    return ensureLanguageLoaded(lng).then(() =>
      origChangeLanguage(lng, callback),
    );
  }
  return origChangeLanguage(lng, callback);
}) as typeof i18n.changeLanguage;

export default i18n;
