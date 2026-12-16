import React, { Suspense } from "react";
import { renderToString } from "react-dom/server";
import { Router } from "wouter";
import { HelmetProvider } from "react-helmet-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/context/ThemeContext";
import { LanguageProvider } from "@/context/LanguageContext";
import Layout from "@/components/Layout";
import { Toaster } from "@/components/ui/toaster";
import i18n from "@/i18n";
import enTranslation from "@/translations/en.json";

if (!i18n.hasResourceBundle("en", "translation")) {
  i18n.addResourceBundle("en", "translation", enTranslation, true, true);
}
import Home from "@/pages/Home";
import Oferta from "@/pages/Oferta";
import OFirmie from "@/pages/OFirmie";
import Realizacje from "@/pages/Realizacje";
import Sprzet from "@/pages/Sprzet";
import Contact from "@/pages/Contact";
import Regulamin from "@/pages/Regulamin";
import PolitykaPrywatnosci from "@/pages/PolitykaPrywatnosci";
import Wrzutka from "@/pages/Wrzutka";

const PAGES: Record<string, React.ComponentType> = {
  home: Home,
  offer: Oferta,
  about: OFirmie,
  portfolio: Realizacje,
  equipment: Sprzet,
  contact: Contact,
  terms: Regulamin,
  privacy: PolitykaPrywatnosci,
  upload: Wrzutka,
};

export function renderRoute(
  routeKey: string,
  routePath: string,
  lang: "pl" | "en",
): string {
  const Page = PAGES[routeKey] ?? Home;
  if (i18n.language !== lang) {
    i18n.changeLanguage(lang);
  }
  const queryClient = new QueryClient();
  const helmetContext: Record<string, unknown> = {};

  return renderToString(
    <React.StrictMode>
      <HelmetProvider context={helmetContext}>
        <ThemeProvider>
          <LanguageProvider initialLanguage={lang}>
            <QueryClientProvider client={queryClient}>
              <TooltipProvider>
                <Router ssrPath={routePath}>
                  <Layout>
                    <Suspense fallback={<div className="min-h-screen bg-[#0f172a]"></div>}>
                      <Page />
                    </Suspense>
                    <Toaster />
                  </Layout>
                </Router>
              </TooltipProvider>
            </QueryClientProvider>
          </LanguageProvider>
        </ThemeProvider>
      </HelmetProvider>
    </React.StrictMode>,
  );
}
