import React, { useState, Suspense, useEffect, useRef } from "react";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { Link as WouterLink } from "wouter";
import {
  FiZap,
  FiCheckCircle,
  FiClock,
  FiMapPin,
  FiThumbsUp,
  FiPhone,
  FiMail,
  FiLayers,
} from "react-icons/fi";
import { BsPiggyBank } from "react-icons/bs";
import { MdChair, MdGridOn, MdOutlineLayers } from "react-icons/md";
import ServiceCard from "@/components/ServiceCard";
import CallToAction from "@/components/CallToAction";
import ContentContainer from "@/components/ContentContainer";
import HeroImageSlider from "@/components/HeroImageSlider";
import {
  getLocalizedPath,
  getLocalizedSlug,
  PAGE_KEYS,
  PageKey,
} from "@/config/slugs";

import { safeLazy } from "@/lib/safeLazy";

// --- OPTYMALIZACJA BUNDLE: Leniwe ładowanie komponentów poniżej zgięcia ekranu ---
const GallerySlider = safeLazy(() => import("@/components/GallerySlider"));
const ContactForm = safeLazy(() => import("@/components/ContactForm"));
const PriceCalculator = safeLazy(
  () => import("@/components/PriceCalculator"),
);

const Home = () => {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language.split("-")[0];
  const googleReviewLink =
    "https://search.google.com/local/writereview?placeid=ChIJ_9Tq7MReGEcRwnvtzQGkWL0";
  const domain = "https://pranie-dywanow.j.pl";
  const isPl = currentLang === "pl";
  const canonicalUrl = `${domain}${isPl ? "/" : "/en"}`;
  const alternateUrl = `${domain}${isPl ? "/en" : "/"}`;

  // Preloadowany w index.html kluczowy obraz LCP
  const LCP_IMAGE = "/images/dywany/88.avif";
  const [calculatorTab, setCalculatorTab] = useState<
    "quick" | "full" | "assistant"
  >(() => {
    if (typeof window === "undefined") return "quick";
    const p = new URLSearchParams(window.location.search);
    return p.has("code") && p.has("state") ? "assistant" : "quick";
  });
  const [isCalculatorOpen, setIsCalculatorOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const p = new URLSearchParams(window.location.search);
    return p.has("code") && p.has("state");
  });

  // Leniwy montaż galerii i formularza dopiero przy przewinięciu (eliminuje 79 KiB z FCP/LCP)
  const [isGalleryVisible, setIsGalleryVisible] = useState(false);
  const [isContactVisible, setIsContactVisible] = useState(false);
  const galleryRef = useRef<HTMLDivElement>(null);
  const contactRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!galleryRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsGalleryVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "350px" },
    );
    observer.observe(galleryRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!contactRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsContactVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "350px" },
    );
    observer.observe(contactRef.current);
    return () => observer.disconnect();
  }, []);

  // --- Śledzenie konwersji połączenia telefonicznego ---
  const trackPhoneClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const url = e.currentTarget.href;
    if (typeof (window as any).gtag_report_conversion === "function") {
      e.preventDefault();
      (window as any).gtag_report_conversion(url);
      return;
    }
    if (typeof (window as any).gtag !== "undefined") {
      (window as any).gtag("event", "conversion", {
        send_to: "AW-11057616603/gfFRKCFJ3ioscENut15gp",
        event_callback: () => {
          window.location.href = url;
        },
      });
    }
  };

  const heroSliderImages = [
    LCP_IMAGE,
    "/images/dywany/96.avif",
    "/images/kostka/24-hero.avif",
    "/images/meble/64-hero.avif",
  ];

  // --- SZYBKI CENNIK W SEKCIJI HERO Z LINKOWANIEM ---
  const heroPrices = [
    {
      icon: (
        <FiLayers className="w-5 h-5 md:w-6 md:h-6 text-[hsl(175,60%,65%)]" />
      ),
      label: t("services.carpetCleaning"),
      price: t("services.carpetPriceTag"),
      hash: PAGE_KEYS.HASH_CARPETS,
    },
    {
      icon: (
        <MdOutlineLayers className="w-5 h-5 md:w-6 md:h-6 text-[hsl(175,60%,65%)]" />
      ),
      label: t("services.floorCleaning"),
      price: t("services.floorPriceTag"),
      hash: PAGE_KEYS.HASH_FLOORING,
    },
    {
      icon: (
        <MdChair className="w-5 h-5 md:w-6 md:h-6 text-[hsl(175,60%,65%)]" />
      ),
      label: t("services.furnitureCleaning"),
      price: t("services.furniturePriceTag"),
      hash: PAGE_KEYS.HASH_UPHOLSTERY,
    },
    {
      icon: (
        <MdGridOn className="w-5 h-5 md:w-6 md:h-6 text-[hsl(175,60%,65%)]" />
      ),
      label: t("services.paverCleaning"),
      price: t("services.paverPriceTag"),
      hash: PAGE_KEYS.HASH_PAVER_CLEANING,
    },
  ];

  const serviceCards = [
    {
      id: PAGE_KEYS.HASH_CARPETS,
      title: t("services.carpetCleaning"),
      description: t("services.carpetCleaningDesc"),
      priceTag: t("services.carpetPriceTag"),
      features: [
        { id: "c1", text: t("services.carpetFeature1") },
        { id: "c2", text: t("services.carpetFeature2") },
        { id: "c3", text: t("services.carpetFeature3") },
      ],
      image: "/images/dywany/55-360.avif",
      srcSet: "/images/dywany/55-360.avif 360w, /images/dywany/55.avif 480w",
      modalContent: {
        title: t("services.carpetCleaning"),
        content: (
          <div className="space-y-4">
            <p className="text-foreground dark:text-muted-foreground">
              {t("modalContent.carpetDesc")}
            </p>
            <h4 className="font-heading text-xl font-semibold text-foreground dark:text-foreground mt-6 mb-2">
              {t("modalContent.carpetProcessTitle")}
            </h4>
            <ol className="list-decimal pl-5 space-y-2 text-foreground/80 dark:text-muted-foreground">
              <li>{t("modalContent.carpetDetailProcess1")}</li>
              <li>{t("modalContent.carpetDetailProcess2")}</li>
              <li>{t("modalContent.carpetDetailProcess3")}</li>
              <li>{t("modalContent.carpetDetailProcess4")}</li>
              <li>{t("modalContent.carpetDetailProcess5")}</li>
              <li>{t("modalContent.carpetDetailProcess6New")}</li>
              <li>{t("modalContent.carpetDetailProcess7")}</li>
              <li>{t("modalContent.carpetDetailProcess8")}</li>
            </ol>
            <h4 className="font-heading text-xl font-semibold text-foreground dark:text-foreground mt-6 mb-2">
              {t("modalContent.pricing")}
            </h4>
            <div className="bg-muted dark:bg-card rounded-lg p-4">
              <table className="w-full text-muted-foreground dark:text-muted-foreground">
                <thead>
                  <tr>
                    <th className="text-left pb-2">
                      {t("modalContent.service")}
                    </th>
                    <th className="text-right pb-2">
                      {t("modalContent.price")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-border dark:border-border">
                    <td className="py-2">{t("modalContent.carpetCleaning")}</td>
                    <td className="text-right py-2">
                      {t("modalContent.from")}{" "}
                      {t("modalContent.price_25_pln_m2")}
                    </td>
                  </tr>
                  <tr className="border-t border-border dark:border-border">
                    <td className="py-2">{t("modalContent.orientalCarpet")}</td>
                    <td className="text-right py-2">
                      {t("modalContent.from")}{" "}
                      {t("modalContent.price_25_pln_m2")}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground/80 mt-2">
              {t("modalContent.pricingNote")}
            </p>
          </div>
        ),
      },
    },
    {
      id: PAGE_KEYS.HASH_UPHOLSTERY,
      title: t("services.furnitureCleaning"),
      description: t("services.furnitureCleaningDesc"),
      priceTag: t("services.furniturePriceTag"),
      features: [
        { id: "f1", text: t("services.furnitureFeature1") },
        { id: "f2", text: t("services.furnitureFeature2") },
        { id: "f3", text: t("services.furnitureFeature3") },
      ],
      image: "/images/meble/5-360.avif",
      srcSet: "/images/meble/5-360.avif 360w, /images/meble/5.avif 640w",
      modalContent: {
        title: t("services.furnitureCleaning"),
        content: (
          <div className="space-y-4">
            <p className="text-foreground dark:text-muted-foreground">
              {t("modalContent.furnitureDesc")}
            </p>
            <h4 className="font-heading text-xl font-semibold text-foreground dark:text-foreground mt-6 mb-2">
              {t("modalContent.furnitureProcessTitle")}
            </h4>
            <ol className="list-decimal pl-5 space-y-2 text-foreground/80 dark:text-muted-foreground">
              <li>{t("modalContent.furnitureProcess1")}</li>
              <li>{t("modalContent.furnitureProcess2")}</li>
              <li>{t("modalContent.furnitureProcess3")}</li>
              <li>{t("modalContent.furnitureProcess4")}</li>
              <li>{t("modalContent.furnitureProcess5")}</li>
              <li>{t("modalContent.furnitureProcess6")}</li>
            </ol>
            <h4 className="font-heading text-xl font-semibold text-foreground dark:text-foreground mt-6 mb-2">
              {t("modalContent.pricing")}
            </h4>
            <div className="bg-muted dark:bg-card rounded-lg p-4">
              <table className="w-full text-muted-foreground dark:text-muted-foreground">
                <thead>
                  <tr>
                    <th className="text-left pb-2">
                      {t("modalContent.service")}
                    </th>
                    <th className="text-right pb-2">
                      {t("modalContent.price")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-border dark:border-border">
                    <td className="py-2">{t("modalContent.sofa2")}</td>
                    <td className="text-right py-2">
                      {t("modalContent.from")}{" "}
                      {t("modalContent.price_sofa2_100_pln")}
                    </td>
                  </tr>
                  <tr className="border-t border-border dark:border-border">
                    <td className="py-2">{t("modalContent.sofa3")}</td>
                    <td className="text-right py-2">
                      {t("modalContent.from")}{" "}
                      {t("modalContent.price_sofa3_150_pln")}
                    </td>
                  </tr>
                  <tr className="border-t border-border dark:border-border">
                    <td className="py-2">{t("modalContent.corner")}</td>
                    <td className="text-right py-2">
                      {t("modalContent.from")}{" "}
                      {t("modalContent.price_corner_200_250_pln")}
                    </td>
                  </tr>
                  <tr className="border-t border-border dark:border-border">
                    <td className="py-2">{t("modalContent.armchair")}</td>
                    <td className="text-right py-2">
                      {t("modalContent.from")}{" "}
                      {t("modalContent.price_armchair_70_pln")}
                    </td>
                  </tr>
                  <tr className="border-t border-border dark:border-border">
                    <td className="py-2">{t("modalContent.chair")}</td>
                    <td className="text-right py-2">
                      {t("modalContent.price_chair_30_pln")}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground/80 mt-2">
              {t("modalContent.pricingNote")}
            </p>
          </div>
        ),
      },
    },
    {
      id: PAGE_KEYS.HASH_PAVER_CLEANING,
      title: t("services.paverCleaning"),
      description: t("services.paverCleaningDesc"),
      priceTag: t("services.paverPriceTag"),
      features: [
        { id: "p1", text: t("services.paverFeature1") },
        { id: "p2", text: t("services.paverFeature2") },
      ],
      image: "/images/kostka/5-360.avif",
      srcSet: "/images/kostka/5-360.avif 360w, /images/kostka/5.avif 480w",
      modalContent: {
        title: t("services.paverCleaning"),
        content: (
          <div className="space-y-4">
            <p className="text-foreground dark:text-muted-foreground">
              {t("modalContent.paverDesc")}
            </p>
            <h4 className="font-heading text-xl font-semibold text-foreground dark:text-foreground mt-6 mb-2">
              {t("modalContent.paverProcessTitle")}
            </h4>
            <ol className="list-decimal pl-5 space-y-2 text-foreground/80 dark:text-muted-foreground">
              <li>{t("modalContent.paverProcess1")}</li>
              <li>{t("modalContent.paverProcess2")}</li>
              <li>{t("modalContent.paverProcess3")}</li>
              <li>{t("modalContent.paverProcess4")}</li>
            </ol>
            <h4 className="font-heading text-xl font-semibold text-foreground dark:text-foreground mt-6 mb-2">
              {t("modalContent.pricing")}
            </h4>
            <div className="bg-muted dark:bg-card rounded-lg p-4">
              <table className="w-full text-muted-foreground dark:text-muted-foreground">
                <thead>
                  <tr>
                    <th className="text-left pb-2">
                      {t("modalContent.service")}
                    </th>
                    <th className="text-right pb-2">
                      {t("modalContent.price")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-border dark:border-border">
                    <td className="py-2">{t("modalContent.paverCleaning")}</td>
                    <td className="text-right py-2">
                      {t("modalContent.from")}{" "}
                      {t("modalContent.price_paver_10_pln_m2")}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground/80 mt-2">
              {t("modalContent.pricingNote")}
            </p>
          </div>
        ),
      },
    },
  ];

  const carpetImages: any[] = [
    {
      id: "c1",
      src: "/images/dywany/48-g500.avif",
      srcSet: "/images/dywany/48-g340.avif 340w, /images/dywany/48-g500.avif 500w",
      fullSrc: "/images/dywany/48.avif",
      alt: t("realizacjePage.alt.carpetBefore"),
      type: "before",
    },
    {
      id: "c2",
      src: "/images/dywany/102-g480.avif",
      srcSet: "/images/dywany/102-g340.avif 340w, /images/dywany/102-g480.avif 480w",
      fullSrc: "/images/dywany/102.avif",
      alt: t("realizacjePage.alt.carpetAfter"),
      type: "after",
    },
    {
      id: "c3",
      src: "/images/dywany/52-g500.avif",
      srcSet: "/images/dywany/52-g340.avif 340w, /images/dywany/52-g500.avif 500w",
      fullSrc: "/images/dywany/52.avif",
      alt: t("realizacjePage.alt.otherCarpetBefore"),
      type: "before",
    },
    {
      id: "c4",
      src: "/images/dywany/53-g500.avif",
      srcSet: "/images/dywany/53-g340.avif 340w, /images/dywany/53-g500.avif 500w",
      fullSrc: "/images/dywany/53.avif",
      alt: t("realizacjePage.alt.otherCarpetAfter"),
      type: "after",
    },
  ];

  const floorImages: any[] = [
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

  const furnitureImages: any[] = [
    {
      id: "f1",
      src: "/images/meble/p1-g480.avif",
      srcSet: "/images/meble/p1-g340.avif 340w, /images/meble/p1-g480.avif 480w",
      fullSrc: "/images/meble/p1.avif",
      alt: t("realizacjePage.alt.furnitureBefore"),
      type: "before",
    },
    {
      id: "f2",
      src: "/images/meble/p2-g480.avif",
      srcSet: "/images/meble/p2-g340.avif 340w, /images/meble/p2-g480.avif 480w",
      fullSrc: "/images/meble/p2.avif",
      alt: t("realizacjePage.alt.furnitureAfter"),
      type: "after",
    },
    {
      id: "f3",
      src: "/images/meble/39-g500.avif",
      srcSet: "/images/meble/39-g340.avif 340w, /images/meble/39-g500.avif 500w",
      fullSrc: "/images/meble/39.avif",
      alt: t("realizacjePage.alt.furnitureBefore"),
      type: "before",
    },
    {
      id: "f4",
      src: "/images/meble/38-g500.avif",
      srcSet: "/images/meble/38-g340.avif 340w, /images/meble/38-g500.avif 500w",
      fullSrc: "/images/meble/38.avif",
      alt: t("realizacjePage.alt.furnitureAfter"),
      type: "after",
    },
  ];

  const paverImages: any[] = [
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

  const heroTitleFull = t("hero.title");
  const heroTitleBrand = t("hero.titleBrand", "SUPER PUCUŚ");
  const heroTitleSuffix = heroTitleFull.includes(heroTitleBrand)
    ? heroTitleFull
        .substring(
          heroTitleFull.indexOf(heroTitleBrand) + heroTitleBrand.length,
        )
        .trimStart()
    : heroTitleFull;

  return (
    <>
      <Helmet>
        <title>{t("meta.homeTitle")}</title>
        <meta name="description" content={t("meta.homeDescription")} />
        <meta property="og:title" content={t("meta.homeTitle")} />
        <meta property="og:description" content={t("meta.homeDescription")} />
        <meta property="og:type" content="website" />
        <link rel="canonical" href={canonicalUrl} />
        <link
          rel="alternate"
          hrefLang={isPl ? "en" : "pl"}
          href={alternateUrl}
        />
        <link
          rel="alternate"
          hrefLang={isPl ? "pl" : "en"}
          href={canonicalUrl}
        />
        <link rel="alternate" hrefLang="x-default" href={`${domain}/`} />
      </Helmet>

      {/* Sekcja Hero ma stabilną geometrię od 1. klatki bez przesunięć JS */}
      <section className="hero-section py-8 md:py-20 relative text-[hsl(var(--primary-foreground))] bg-black flex items-center">
        <div className="absolute inset-0 z-0">
          <HeroImageSlider images={heroSliderImages} />
          <div className="absolute inset-0 z-10 bg-black/60"></div>
        </div>

        <div className="relative z-20 w-full">
          <ContentContainer className="py-6 md:py-16 lg:py-24">
            <div className="max-w-5xl">
              <h1 className="mb-6 text-left text-white">
                <span className="font-major-mono block text-4xl md:text-5xl lg:text-6xl font-bold">
                  {heroTitleBrand}
                </span>
                {heroTitleSuffix && (
                  <span className="font-limelight block text-2xl md:text-3xl lg:text-4xl mt-1 md:mt-2 text-slate-100">
                    {heroTitleSuffix.startsWith("–") ||
                    heroTitleSuffix.startsWith("-")
                      ? heroTitleSuffix
                      : `– ${heroTitleSuffix}`}
                  </span>
                )}
              </h1>
              <p className="text-xl md:text-2xl mb-8 text-left font-sans text-white">
                {t("hero.subtitle")}
              </p>

              {/* SZYBKI CENNIK W HERO */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-10">
                {heroPrices.map((item, index) => (
                  <WouterLink
                    key={index}
                    href={`${getLocalizedPath(PAGE_KEYS.OFFER, currentLang)}#${getLocalizedSlug(item.hash as PageKey, currentLang)}`}
                  >
                    <div className="flex items-center h-full space-x-3 bg-black/40 backdrop-blur-md border border-white/20 p-3 rounded-xl shadow-xl hover:bg-black/60 hover:scale-[1.03] transition-all cursor-pointer group">
                      <div className="bg-[hsl(175,30%,15%)]/60 p-2 rounded-lg group-hover:bg-primary/40 transition-colors flex-shrink-0">
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] md:text-xs uppercase tracking-wider text-slate-200 font-bold leading-none mb-1 truncate">
                          {item.label}
                        </p>
                        <p className="text-sm md:text-base lg:text-lg font-bold text-white whitespace-nowrap leading-none">
                          {item.price}
                        </p>
                      </div>
                    </div>
                  </WouterLink>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <WouterLink
                  href={getLocalizedPath(PAGE_KEYS.OFFER, currentLang)}
                  className="inline-block text-center font-bold py-3 px-6 rounded-lg shadow-lg transition-all duration-300 bg-[#42d3c2] text-[#072421] border-2 border-[#42d3c2] hover:bg-[#2fc4b2] hover:text-[#041614] hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#42d3c2]"
                >
                  {t("hero.seeServices")}
                </WouterLink>
                <button
                  type="button"
                  onClick={() => setIsCalculatorOpen(true)}
                  className="inline-flex items-center justify-center font-bold px-4 py-3 rounded-lg transition-all duration-300 border-2 border-[#42d3c2] bg-black/60 text-white hover:bg-[#42d3c2] hover:text-[#072421] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#42d3c2]"
                >
                  {t("hero.getQuote")}
                </button>
              </div>
            </div>
          </ContentContainer>
        </div>
      </section>

      {/* DLACZEGO MY */}
      <section className="py-16 bg-muted dark:bg-muted">
        <ContentContainer>
          <h2 className="font-limelight text-3xl font-bold text-center mb-12 text-foreground dark:text-foreground">
            {t("whyUs.title")}{" "}
            <span className="text-primary dark:text-primary">SUPER PUCUŚ</span>?
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="bg-card dark:bg-card rounded-xl shadow-md p-6 transform hover:scale-105 transition-transform duration-300">
              <div className="rounded-full bg-primary/10 dark:bg-primary/20 w-14 h-14 flex items-center justify-center mb-4">
                <FiZap className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-heading text-xl font-semibold mb-2 text-foreground dark:text-foreground">
                {t("whyUs.feature1.title")}
              </h3>
              <p className="text-slate-700 dark:text-slate-200 font-sans">
                {t("whyUs.feature1.description")}
              </p>
            </div>

            <div className="bg-card dark:bg-card rounded-xl shadow-md p-6 transform hover:scale-105 transition-transform duration-300">
              <div className="rounded-full bg-primary/10 dark:bg-primary/20 w-14 h-14 flex items-center justify-center mb-4">
                <FiCheckCircle className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-heading text-xl font-semibold mb-2 text-foreground dark:text-foreground">
                {t("whyUs.feature2.title")}
              </h3>
              <p className="text-slate-700 dark:text-slate-200 font-sans">
                {t("whyUs.feature2.description")}
              </p>
            </div>

            <div className="bg-card dark:bg-card rounded-xl shadow-md p-6 transform hover:scale-105 transition-transform duration-300">
              <div className="rounded-full bg-primary/10 dark:bg-primary/20 w-14 h-14 flex items-center justify-center mb-4">
                <FiClock className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-heading text-xl font-semibold mb-2 text-foreground dark:text-foreground">
                {t("whyUs.feature3.title")}
              </h3>
              <p className="text-slate-700 dark:text-slate-200 font-sans">
                {t("whyUs.feature3.description")}
              </p>
            </div>

            <div className="bg-card dark:bg-card rounded-xl shadow-md p-6 transform hover:scale-105 transition-transform duration-300">
              <div className="rounded-full bg-primary/10 dark:bg-primary/20 w-14 h-14 flex items-center justify-center mb-4">
                <BsPiggyBank className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-heading text-xl font-semibold mb-2 text-foreground dark:text-foreground">
                {t("whyUs.feature4.title")}
              </h3>
              <p className="text-slate-700 dark:text-slate-200 font-sans">
                {t("whyUs.feature4.description")}
              </p>
            </div>

            <div className="bg-card dark:bg-card rounded-xl shadow-md p-6 transform hover:scale-105 transition-transform duration-300">
              <div className="rounded-full bg-primary/10 dark:bg-primary/20 w-14 h-14 flex items-center justify-center mb-4">
                <FiMapPin className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-heading text-xl font-semibold mb-2 text-foreground dark:text-foreground">
                {t("whyUs.feature5.title")}
              </h3>
              <p className="text-slate-700 dark:text-slate-200 font-sans">
                {t("whyUs.feature5.description")}
              </p>
            </div>

            <div className="bg-card dark:bg-card rounded-xl shadow-md p-6 transform hover:scale-105 transition-transform duration-300">
              <div className="rounded-full bg-primary/10 dark:bg-primary/20 w-14 h-14 flex items-center justify-center mb-4">
                <FiThumbsUp className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-heading text-xl font-semibold mb-2 text-foreground dark:text-foreground">
                {t("whyUs.feature6.title")}
              </h3>
              <p className="text-slate-700 dark:text-slate-200 font-sans">
                {t("whyUs.feature6.description")}
              </p>
            </div>
          </div>
        </ContentContainer>
      </section>

      {/* NASZA OFERTA */}
      <section className="py-16 bg-background dark:bg-gradient-to-r dark:from-[hsl(var(--gradient-primary-h)_var(--gradient-primary-s)_var(--gradient-primary-l-darkened))] dark:to-[hsl(var(--marine-h)_var(--marine-s)_var(--marine-l-lightmode-darkened))]">
        <ContentContainer>
          <h2 className="font-limelight text-3xl font-bold text-center mb-12 text-foreground dark:text-foreground">
            {t("services.title")}{" "}
            <span className="text-primary dark:text-primary">
              {t("services.titleHighlight")}
            </span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {serviceCards.map((service) => (
              <ServiceCard key={service.id} {...service} />
            ))}
          </div>

          <div className="text-center mt-12">
            <WouterLink
              href={getLocalizedPath(PAGE_KEYS.OFFER, currentLang)}
              className="inline-flex items-center justify-center font-semibold px-4 py-2.5 rounded-md transition-colors duration-300 border-2 border-marine bg-transparent text-marine hover:bg-marine hover:text-marine-foreground"
            >
              {t("services.viewAll")}
            </WouterLink>
          </div>
        </ContentContainer>
      </section>

      {/* GALERIA REALIZACJI (Leniwe ładowanie odcina motion 36.7 KiB ze startu) */}
      <section className="py-16 bg-muted dark:bg-muted" ref={galleryRef}>
        <ContentContainer>
          <h2 className="font-limelight text-3xl font-bold text-center mb-12 text-foreground dark:text-foreground">
            {t("gallery.title")}{" "}
            <span className="text-primary dark:text-primary">
              {t("gallery.titleHighlight")}
            </span>
          </h2>

          <div className="min-h-[380px]">
            {isGalleryVisible ? (
              <Suspense
                fallback={
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
                    <div className="h-72 bg-slate-800/30 rounded-xl animate-pulse" />
                    <div className="h-72 bg-slate-800/30 rounded-xl animate-pulse" />
                  </div>
                }
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
                  <GallerySlider
                    images={carpetImages}
                    title={t("gallery.carpets")}
                  />
                  <GallerySlider
                    images={floorImages}
                    title={t("portfolio.flooring")}
                  />
                  <GallerySlider
                    images={furnitureImages}
                    title={t("gallery.furniture")}
                  />
                  <GallerySlider
                    images={paverImages}
                    title={t("portfolio.pavers")}
                  />
                </div>
              </Suspense>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
                <div className="h-72 bg-slate-800/20 rounded-xl" />
                <div className="h-72 bg-slate-800/20 rounded-xl" />
              </div>
            )}
          </div>

          <div className="text-center">
            <WouterLink
              href={getLocalizedPath(PAGE_KEYS.PORTFOLIO, currentLang)}
              className="inline-block font-semibold py-3 px-8 rounded-lg shadow-lg transition-colors duration-300 border-2 border-[#155e57] bg-white text-[#155e57] hover:bg-[#155e57] hover:text-white dark:border-marine dark:bg-card dark:text-marine dark:hover:bg-marine dark:hover:text-marine-foreground dark:hover:border-marine"
            >
              {t("gallery.viewMore")}
            </WouterLink>
          </div>
        </ContentContainer>
      </section>

      <CallToAction />

      {/* KONTAKT (Leniwe ładowanie odcina ContactForm, radix i query) */}
      <section
        ref={contactRef}
        className="py-16 bg-background dark:bg-gradient-to-r dark:from-[hsl(var(--gradient-primary-h)_var(--gradient-primary-s)_var(--gradient-primary-l-darkened))] dark:to-[hsl(var(--marine-h)_var(--marine-s)_var(--marine-l-lightmode-darkened))]"
      >
        <ContentContainer>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div>
              <h2 className="font-limelight text-3xl font-bold mb-6 text-foreground dark:text-foreground">
                {t("contact.getInTouch")}{" "}
                <span className="text-primary dark:text-primary">
                  SUPER PUCUŚ
                </span>
              </h2>
              <p className="text-slate-700 dark:text-slate-200 mb-8 font-sans">
                {t("contact.questions")}
              </p>

              <div className="space-y-6">
                <div className="flex items-start">
                  <div className="flex-shrink-0 bg-primary/10 dark:bg-primary/20 rounded-full p-3 mr-4">
                    <FiPhone className="w-6 h-6 text-primary dark:text-sky-400" />
                  </div>
                  <div>
                    <h3 className="font-heading font-semibold text-lg text-foreground dark:text-foreground mb-1">
                      {t("contact.phone")}
                    </h3>
                    <a
                      href="tel:+48531890827"
                      onClick={trackPhoneClick}
                      className="text-primary dark:text-sky-400 font-medium text-lg hover:underline"
                    >
                      +48 531 890 827
                    </a>
                  </div>
                </div>

                <div className="flex items-start">
                  <div className="flex-shrink-0 bg-primary/10 dark:bg-primary/20 rounded-full p-3 mr-4">
                    <FiMail className="w-6 h-6 text-primary dark:text-sky-400" />
                  </div>
                  <div>
                    <h3 className="font-heading font-semibold text-lg text-foreground dark:text-foreground mb-1">
                      {t("contact.email")}
                    </h3>
                    <a
                      href="mailto:mariuszek1989poczta@wp.pl"
                      className="text-primary dark:text-sky-400 font-medium text-lg hover:underline"
                    >
                      mariuszek1989poczta@wp.pl
                    </a>
                  </div>
                </div>

                <div className="flex items-start">
                  <div className="flex-shrink-0 bg-primary/10 dark:bg-primary/20 rounded-full p-3 mr-4">
                    <FiMapPin className="w-6 h-6 text-primary dark:text-sky-400" />
                  </div>
                  <div>
                    <h3 className="font-heading font-semibold text-lg text-foreground dark:text-foreground mb-1">
                      {t("contact.serviceArea")}
                    </h3>
                    <p className="text-slate-700 dark:text-slate-200 font-sans">
                      {t("contact.areaDescription")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8">
                <h3 className="font-heading font-semibold text-lg text-foreground dark:text-foreground mb-3">
                  {t("contact.qrCode")}
                </h3>
                <a
                  href={googleReviewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <img
                    src="/images/qr-160.avif"
                    srcSet="/images/qr-160.avif 1x, /images/qr-320.avif 2x"
                    alt={t("contactPage.qrAltToReview")}
                    width="160"
                    height="160"
                    className="w-40 h-40 cursor-pointer transition-opacity hover:opacity-80"
                    loading="lazy"
                  />
                  <span className="sr-only">
                    {isPl ? "Dodaj opinię w Google" : "Leave a Google review"}
                  </span>
                </a>
              </div>
            </div>

            <div>
              <h3 className="font-heading text-2xl font-semibold mb-6 text-foreground dark:text-foreground">
                {t("contact.quickForm")}
              </h3>

              {isContactVisible ? (
                <Suspense
                  fallback={
                    <div className="h-64 flex items-center justify-center text-primary">
                      {t("contact.sending")}
                    </div>
                  }
                >
                  <ContactForm />
                </Suspense>
              ) : (
                <div className="h-64 bg-slate-800/20 rounded-lg animate-pulse" />
              )}
            </div>
          </div>
        </ContentContainer>
      </section>

      <Suspense fallback={null}>
        {isCalculatorOpen && (
          <PriceCalculator
            isOpen={isCalculatorOpen}
            initialTab={calculatorTab}
            onClose={() => {
              setIsCalculatorOpen(false);
              setCalculatorTab("quick");
            }}
          />
        )}
      </Suspense>
    </>
  );
};

export default Home;
