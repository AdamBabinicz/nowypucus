import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { useLocation as useWouterLocation } from "wouter";
import { HEADER_OFFSET } from "@/App";
import ContentContainer from "@/components/ContentContainer";
import GallerySlider from "@/components/GallerySlider";
import rawRealizacje from "@/data/realizacje.json";
import {
  getLocalizedSlug,
  getLocalizedPath,
  PAGE_KEYS,
  PageKey,
  getCanonicalKeyFromSlug,
} from "@/config/slugs";

interface Image {
  id: string;
  src: string;
  srcSet?: string;
  fullSrc?: string;
  alt: string;
  type: "before" | "after";
}

interface RealizacjeSection {
  id: PageKey;
  titleKey: string;
  descriptionKey: string;
  images: Image[];
}

const Realizacje = () => {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language.split("-")[0];
  const [currentWouterPath, navigateWouter] = useWouterLocation();

  const domain = "https://pranie-dywanow.j.pl";
  const canonicalUrl = `${domain}${getLocalizedPath(PAGE_KEYS.PORTFOLIO, currentLang)}`;
  const pathPl = getLocalizedPath(PAGE_KEYS.PORTFOLIO, "pl");
  const pathEn = getLocalizedPath(PAGE_KEYS.PORTFOLIO, "en");

  const sectionsData: RealizacjeSection[] = useMemo(() => {
    type JImg = { id: string; src: string; srcSet?: string; fullSrc?: string; altKey: string; altPl?: string; altEn?: string };
    const toImg = (it: JImg, type: "before" | "after"): Image => ({
      id: it.id, src: it.src, srcSet: it.srcSet, fullSrc: it.fullSrc, type,
      alt: (currentLang === "en" ? it.altEn : it.altPl) || t(it.altKey),
    });
    const cats = rawRealizacje.categories as Record<string, Array<{ before: JImg; after: JImg }>>;
    const mapCat = (k: string): Image[] => (cats[k] ?? []).flatMap((x) => [toImg(x.before, "before"), toImg(x.after, "after")]);
    const dywanyImages = mapCat("dywany"), wykladzinyImages = mapCat("wykladzina"), mebleImages = mapCat("meble"), kostkaPlytkiImages = mapCat("kostka");
    return [
      {
        id: PAGE_KEYS.HASH_CARPETS,
        titleKey: "realizacjePage.carpetTitle",
        descriptionKey: "realizacjePage.carpetDesc",
        images: dywanyImages,
      },
      {
        id: PAGE_KEYS.HASH_FLOORING,
        titleKey: "realizacjePage.floorTitle",
        descriptionKey: "realizacjePage.floorDesc",
        images: wykladzinyImages,
      },
      {
        id: PAGE_KEYS.HASH_UPHOLSTERY,
        titleKey: "realizacjePage.furnitureTitle",
        descriptionKey: "realizacjePage.furnitureDesc",
        images: mebleImages,
      },
      {
        id: PAGE_KEYS.HASH_PAVERS_TILES,
        titleKey: "realizacjePage.paverTitle",
        descriptionKey: "realizacjePage.paverDesc",
        images: kostkaPlytkiImages,
      },
    ];
  }, [t, currentLang]);

  const [activeSectionId, setActiveSectionId] = useState<PageKey>(() => sectionsData[0].id);
  const galleryDisplayAreaRef = useRef<HTMLDivElement>(null);
  const sectionNavRef = useRef<HTMLDivElement>(null);

  const scrollToSection = useCallback((targetId: PageKey, behavior: ScrollBehavior = "smooth") => {
    const el = document.getElementById(getLocalizedSlug(targetId, currentLang));
    if (!el) return;
    const navH = sectionNavRef.current?.offsetHeight ?? 0;
    const top = el.getBoundingClientRect().top + window.pageYOffset - (HEADER_OFFSET + navH + 20);
    window.scrollTo({ top: Math.max(0, top), behavior });
  }, [currentLang]);

  useEffect(() => {
    const syncFromHash = () => {
      const slug = window.location.hash.substring(1);
      if (!slug) return;
      const key = getCanonicalKeyFromSlug(slug, currentLang);
      if (key && sectionsData.some((s) => s.id === key)) {
        setActiveSectionId(key);
        requestAnimationFrame(() => scrollToSection(key, "auto"));
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash, false);
    return () => window.removeEventListener("hashchange", syncFromHash, false);
  }, [currentLang, sectionsData, scrollToSection]);

  const handleInternalNavClick = (sectionCanonicalId: PageKey) => {
    const targetPath = `${getLocalizedPath(PAGE_KEYS.PORTFOLIO, currentLang)}#${getLocalizedSlug(sectionCanonicalId, currentLang)}`;
    setActiveSectionId(sectionCanonicalId);
    if (currentWouterPath !== targetPath || window.location.hash !== `#${getLocalizedSlug(sectionCanonicalId, currentLang)}`) {
      navigateWouter(targetPath);
    }
    scrollToSection(sectionCanonicalId, "smooth");
  };

  return (
    <>
      <Helmet>
        <title>{t("meta.portfolioTitle")}</title>
        <meta name="description" content={t("meta.portfolioDescription")} />
        <meta property="og:title" content={t("meta.portfolioTitle")} />
        <meta
          property="og:description"
          content={t("meta.portfolioDescription")}
        />
        <link rel="canonical" href={canonicalUrl} />
        <link rel="alternate" hrefLang="pl" href={`${domain}${pathPl}`} />
        <link rel="alternate" hrefLang="en" href={`${domain}${pathEn}`} />
        <link
          rel="alternate"
          hrefLang="x-default"
          href={`${domain}${pathPl}`}
        />
      </Helmet>
      <section className="bg-gradient-to-r from-primary-700 to-primary-800 pt-32 pb-12 md:pt-40 md:pb-20 text-primary-foreground">
        <ContentContainer className="text-center">
          <h1 className="font-limelight text-3xl md:text-4xl font-bold mb-4 text-foreground min-h-[72px] md:min-h-0 flex items-center justify-center">
            {t("realizacjePage.title")}
          </h1>
          <div className="w-20 h-1 bg-primary mx-auto mb-6" />
          <p className="text-lg md:text-xl max-w-2xl mx-auto text-foreground">
            {t("realizacjePage.subtitle")}
          </p>
        </ContentContainer>
      </section>
      <section
        ref={sectionNavRef}
        className="sticky top-[var(--header-height,70px)] z-30 bg-background dark:bg-slate-900 shadow-md py-3"
      >
        <ContentContainer>
          <div className="flex flex-wrap justify-center items-center gap-x-2 gap-y-2 sm:gap-x-3">
            {sectionsData.map((section) => (
              <button
                key={section.id}
                onClick={() => handleInternalNavClick(section.id)}
                className={`px-3 py-2 sm:px-4 sm:py-2 rounded-full transition-all text-sm font-medium border-2 ${
                  activeSectionId === section.id
                    ? "bg-primary text-primary-foreground border-primary dark:bg-primary dark:text-primary-foreground dark:border-primary scale-105"
                    : "bg-card text-card-foreground border-border hover:bg-muted hover:border-muted-foreground dark:bg-slate-800 dark:text-gray-200 dark:border-slate-700 dark:hover:bg-slate-700 dark:hover:border-slate-600"
                }`}
              >
                {t(section.titleKey)}
              </button>
            ))}
          </div>
        </ContentContainer>
      </section>
      <div id="gallery-display-area-wrapper" ref={galleryDisplayAreaRef}>
        {sectionsData.map((section, idx) => (
          <section
            key={section.id}
            id={getLocalizedSlug(section.id, currentLang)}
            className={`py-12 md:py-16 scroll-mt-[150px] md:scroll-mt-[135px] ${idx % 2 === 0 ? "bg-muted/50 dark:bg-slate-800/50" : "bg-background dark:bg-slate-800"}`}
          >
            <ContentContainer>
              <div className="max-w-4xl mx-auto">
                <h2 className="font-limelight text-2xl md:text-3xl font-bold text-center mb-4 text-foreground dark:text-white min-h-[36px] md:min-h-[40px] flex items-center justify-center">
                  {t(section.titleKey)}
                </h2>
                <p className="text-muted-foreground dark:text-gray-300 text-center max-w-2xl mx-auto mb-10">
                  {t(section.descriptionKey)}
                </p>
                <GallerySlider images={section.images} title={t(section.titleKey)} />
              </div>
            </ContentContainer>
          </section>
        ))}
      </div>
    </>
  );
};

export default Realizacje;
