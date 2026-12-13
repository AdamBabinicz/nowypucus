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
    const dywanyImages: Image[] = [
      {
        id: "d1",
        src: "/images/dywany/48-g500.avif",
        srcSet: "/images/dywany/48-g340.avif 340w, /images/dywany/48-g500.avif 500w",
        fullSrc: "/images/dywany/48.avif",
        alt: t("realizacjePage.alt.carpetBefore"),
        type: "before",
      },
      {
        id: "d2",
        src: "/images/dywany/102-g480.avif",
        srcSet: "/images/dywany/102-g340.avif 340w, /images/dywany/102-g480.avif 480w",
        fullSrc: "/images/dywany/102.avif",
        alt: t("realizacjePage.alt.carpetAfter"),
        type: "after",
      },
      {
        id: "d3",
        src: "/images/dywany/72.avif",
        alt: t("realizacjePage.alt.otherCarpetBefore"),
        type: "before",
      },
      {
        id: "d4",
        src: "/images/dywany/73.avif",
        alt: t("realizacjePage.alt.otherCarpetAfter"),
        type: "after",
      },
      {
        id: "d5",
        src: "/images/dywany/108.avif",
        alt: t("realizacjePage.alt.otherCarpetBefore"),
        type: "before",
      },
      {
        id: "d6",
        src: "/images/dywany/109.avif",
        alt: t("realizacjePage.alt.otherCarpetAfter"),
        type: "after",
      },
      {
        id: "d7",
        src: "/images/dywany/110.avif",
        alt: t("realizacjePage.alt.otherCarpetBefore"),
        type: "before",
      },
      {
        id: "d8",
        src: "/images/dywany/111.avif",
        alt: t("realizacjePage.alt.otherCarpetAfter"),
        type: "after",
      },
    ];

    const wykladzinyImages: Image[] = [
      {
        id: "w1",
        src: "/images/wykladzina/1-g500.avif",
        srcSet: "/images/wykladzina/1-g340.avif 340w, /images/wykladzina/1-g500.avif 500w",
        fullSrc: "/images/wykladzina/1.avif",
        alt: t("realizacjePage.alt.floorBefore"),
        type: "before",
      },
      {
        id: "w2",
        src: "/images/wykladzina/2-g500.avif",
        srcSet: "/images/wykladzina/2-g340.avif 340w, /images/wykladzina/2-g500.avif 500w",
        fullSrc: "/images/wykladzina/2.avif",
        alt: t("realizacjePage.alt.floorAfter"),
        type: "after",
      },
      {
        id: "w3",
        src: "/images/wykladzina/3-g500.avif",
        srcSet: "/images/wykladzina/3-g340.avif 340w, /images/wykladzina/3-g500.avif 500w",
        fullSrc: "/images/wykladzina/3.avif",
        alt: t("realizacjePage.alt.floorBefore"),
        type: "before",
      },
      {
        id: "w4",
        src: "/images/wykladzina/4-g500.avif",
        srcSet: "/images/wykladzina/4-g340.avif 340w, /images/wykladzina/4-g500.avif 500w",
        fullSrc: "/images/wykladzina/4.avif",
        alt: t("realizacjePage.alt.floorAfter"),
        type: "after",
      },
    ];

    const mebleImages: Image[] = [
      {
        id: "m1",
        src: "/images/meble/43.avif",
        alt: t("realizacjePage.alt.furnitureBefore"),
        type: "before",
      },
      {
        id: "m2",
        src: "/images/meble/44.avif",
        alt: t("realizacjePage.alt.furnitureAfter"),
        type: "after",
      },
      {
        id: "m3",
        src: "/images/meble/65.avif",
        alt: t("realizacjePage.alt.furnitureBefore"),
        type: "before",
      },
      {
        id: "m4",
        src: "/images/meble/66.avif",
        alt: t("realizacjePage.alt.furnitureAfter"),
        type: "after",
      },
    ];

    const kostkaPlytkiImages: Image[] = [
      {
        id: "kp1",
        src: "/images/kostka/9-g500.avif",
        srcSet: "/images/kostka/9-g340.avif 340w, /images/kostka/9-g500.avif 500w",
        fullSrc: "/images/kostka/9.avif",
        alt: t("realizacjePage.alt.paverBefore"),
        type: "before",
      },
      {
        id: "kp2",
        src: "/images/kostka/8-g500.avif",
        srcSet: "/images/kostka/8-g340.avif 340w, /images/kostka/8-g500.avif 500w",
        fullSrc: "/images/kostka/8.avif",
        alt: t("realizacjePage.alt.paverAfter"),
        type: "after",
      },
      {
        id: "kp3",
        src: "/images/kostka/20-g500.avif",
        srcSet: "/images/kostka/20-g340.avif 340w, /images/kostka/20-g500.avif 500w",
        fullSrc: "/images/kostka/20.avif",
        alt: t("realizacjePage.alt.paverBefore"),
        type: "before",
      },
      {
        id: "kp4",
        src: "/images/kostka/21-g500.avif",
        srcSet: "/images/kostka/21-g340.avif 340w, /images/kostka/21-g500.avif 500w",
        fullSrc: "/images/kostka/21.avif",
        alt: t("realizacjePage.alt.paverAfter"),
        type: "after",
      },
    ];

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
  }, [t]);

  const [activeSectionId, setActiveSectionId] = useState<PageKey | null>(() => {
    const initialLocalizedHash = typeof window !== "undefined" ? window.location.hash.substring(1) : "";
    if (initialLocalizedHash) {
      const canonicalKey = getCanonicalKeyFromSlug(
        initialLocalizedHash,
        currentLang,
      );
      if (canonicalKey && sectionsData.some((s) => s.id === canonicalKey)) {
        return canonicalKey;
      }
    }
    return sectionsData.length > 0 ? sectionsData[0].id : null;
  });

  const galleryDisplayAreaRef = useRef<HTMLDivElement>(null);
  const sectionNavRef = useRef<HTMLDivElement>(null);
  const isInitialMountRef = useRef(true);

  const scrollToSection = useCallback(
    (targetId: PageKey | null, behavior: ScrollBehavior = "smooth") => {
      if (targetId && galleryDisplayAreaRef.current && sectionNavRef.current) {
        const localizedSlugForId = getLocalizedSlug(targetId, currentLang);
        const element = document.getElementById(localizedSlugForId);
        if (element) {
          const navHeight = sectionNavRef.current.offsetHeight;
          const yOffset = -(HEADER_OFFSET + navHeight + 20);
          const elementPosition =
            element.getBoundingClientRect().top + window.pageYOffset;
          const offsetPosition = elementPosition + yOffset;
          window.scrollTo({ top: Math.max(0, offsetPosition), behavior });
        }
      }
    },
    [currentLang],
  );

  const updateActiveSectionFromHashAndScroll = useCallback(() => {
    const localizedHashSlug = window.location.hash.substring(1);
    const canonicalKeyFromHash = getCanonicalKeyFromSlug(
      localizedHashSlug,
      currentLang,
    );
    const portfolioBasePath = getLocalizedPath(
      PAGE_KEYS.PORTFOLIO,
      currentLang,
    );

    let newActiveId: PageKey | null = null;

    if (
      canonicalKeyFromHash &&
      sectionsData.some((s) => s.id === canonicalKeyFromHash)
    ) {
      newActiveId = canonicalKeyFromHash;
    } else if (sectionsData.length > 0) {
      newActiveId = sectionsData[0].id;
      const localizedDefaultHash = getLocalizedSlug(newActiveId, currentLang);
      if (
        currentWouterPath.split("#")[0] === portfolioBasePath &&
        window.location.hash !== `#${localizedDefaultHash}` &&
        !window.location.hash &&
        isInitialMountRef.current
      ) {
        navigateWouter(`${portfolioBasePath}#${localizedDefaultHash}`, {
          replace: true,
        });
      }
    }

    if (newActiveId && newActiveId !== activeSectionId) {
      setActiveSectionId(newActiveId);
    }
  }, [
    activeSectionId,
    currentWouterPath,
    navigateWouter,
    currentLang,
    sectionsData,
  ]);

  useEffect(() => {
    updateActiveSectionFromHashAndScroll();
    window.addEventListener(
      "hashchange",
      updateActiveSectionFromHashAndScroll,
      false,
    );
    isInitialMountRef.current = false;
    return () => {
      window.removeEventListener(
        "hashchange",
        updateActiveSectionFromHashAndScroll,
        false,
      );
    };
  }, [updateActiveSectionFromHashAndScroll]);

  useEffect(() => {
    if (activeSectionId) {
      const behavior =
        isInitialMountRef.current && window.location.hash ? "auto" : "smooth";
      const timer = setTimeout(
        () => scrollToSection(activeSectionId, behavior),
        50,
      );
      return () => clearTimeout(timer);
    }
  }, [activeSectionId, currentLang, scrollToSection]);

  const handleInternalNavClick = (sectionCanonicalId: PageKey) => {
    const localizedHash = getLocalizedSlug(sectionCanonicalId, currentLang);
    const portfolioBasePath = getLocalizedPath(
      PAGE_KEYS.PORTFOLIO,
      currentLang,
    );
    const targetPath = `${portfolioBasePath}#${localizedHash}`;

    if (
      activeSectionId === sectionCanonicalId &&
      window.location.hash === `#${localizedHash}`
    ) {
      scrollToSection(sectionCanonicalId, "smooth");
    } else {
      setActiveSectionId(sectionCanonicalId);
      if (
        currentWouterPath !== targetPath ||
        window.location.hash !== `#${localizedHash}`
      ) {
        navigateWouter(targetPath);
      }
    }
  };

  const activeSectionData = sectionsData.find(
    (sec) => sec.id === activeSectionId,
  );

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
        {activeSectionData ? (
            <section key={activeSectionData.id} id={getLocalizedSlug(activeSectionData.id, currentLang)}
              className={`py-12 md:py-16 ${
                sectionsData.findIndex((s) => s.id === activeSectionData.id) %
                  2 ===
                0
                  ? "bg-muted/50 dark:bg-slate-800/50"
                  : "bg-background dark:bg-slate-800"
              }`}
            >
              <ContentContainer>
                <div className="max-w-4xl mx-auto">
                  <h2 className="font-limelight text-2xl md:text-3xl font-bold text-center mb-4 text-foreground dark:text-white">
                    {t(activeSectionData.titleKey)}
                  </h2>
                  <p className="text-muted-foreground dark:text-gray-300 text-center max-w-2xl mx-auto mb-10">
                    {t(activeSectionData.descriptionKey)}
                  </p>
                  {activeSectionData.images &&
                  activeSectionData.images.length > 0 ? (
                    <GallerySlider
                      images={activeSectionData.images}
                      title={t(activeSectionData.titleKey)}
                    />
                  ) : (
                    <div className="text-center py-8 px-4 bg-card dark:bg-slate-700 rounded-lg">
                      <p className="text-muted-foreground dark:text-gray-300">
                        {t(
                          "realizacjePage.noImages",
                          "Wybierz kategorię, aby zobaczyć realizacje.",
                        )}
                      </p>
                    </div>
                  )}
                </div>
              </ContentContainer>
            </section>
          ) : (
            <div className="py-12 text-center text-muted-foreground">
              {t(
                "realizacjePage.selectCategory",
                "Wybierz kategorię, aby zobaczyć realizacje.",
              )}
            </div>
          )}
      </div>
    </>
  );
};

export default Realizacje;
