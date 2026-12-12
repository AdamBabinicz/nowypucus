import {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
} from "react";
import i18n from "@/i18n";

type Language = "pl" | "en"; // Dostosuj, jeśli masz więcej języków

interface LanguageContextType {
  language: Language;
  changeLanguage: (lang: Language) => void;
  t: (key: string, options?: any) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

export function LanguageProvider({
  children,
  initialLanguage,
}: {
  children: ReactNode;
  initialLanguage?: Language;
}) {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window === "undefined") {
      const ssrLang: Language = initialLanguage ?? "pl";
      if (i18n.language !== ssrLang) {
        i18n.changeLanguage(ssrLang);
      }
      return ssrLang;
    }
    const pathname = window.location.pathname;
    const urlLang: Language =
      pathname === "/en" || pathname.startsWith("/en/") ? "en" : "pl";
    if (i18n.language !== urlLang) {
      i18n.changeLanguage(urlLang);
    }
    document.documentElement.lang = urlLang;
    return urlLang;
  });

  useEffect(() => {
    const handleLanguageChanged = (lng: string) => {
      if (lng === "pl" || lng === "en") {
        setLanguageState(lng as Language);
        document.documentElement.lang = lng;
        // localStorage jest już obsługiwany przez i18next-browser-languagedetector
      }
    };

    i18n.on("languageChanged", handleLanguageChanged);

    // Ustaw atrybut lang przy pierwszym załadowaniu na podstawie stanu
    document.documentElement.lang = language;

    return () => {
      i18n.off("languageChanged", handleLanguageChanged);
    };
  }, [language]); // Dodano language jako zależność, aby ustawić lang na html przy zmianie

  const changeLanguage = (lang: Language) => {
    i18n.changeLanguage(lang);
    // Stan 'language' zostanie zaktualizowany przez listener 'languageChanged'
    // localStorage i document.documentElement.lang również przez listener lub i18next
  };

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t: i18n.t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
