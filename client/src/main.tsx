import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "@/App";
import "@/index.css";
import i18n, { ensureLanguageLoaded } from "@/i18n";
import { ThemeProvider } from "@/context/ThemeContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { HelmetProvider } from "react-helmet-async";

import { triggerChunkReload } from "@/lib/safeLazy";

window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  triggerChunkReload();
});

const container = document.getElementById("root");
if (!container) throw new Error("Failed to find the root element");

const appElement = (
  <React.StrictMode>
    <HelmetProvider>
      <ThemeProvider>
        <LanguageProvider>
          <App />
        </LanguageProvider>
      </ThemeProvider>
    </HelmetProvider>
  </React.StrictMode>
);

const renderApp = () => {
  if (container.hasChildNodes()) {
    hydrateRoot(container, appElement);
  } else {
    createRoot(container).render(appElement);
  }
};

const isEnRoute =
  window.location.pathname === "/en" ||
  window.location.pathname.startsWith("/en/");

if (isEnRoute) {
  ensureLanguageLoaded("en")
    .then(() => i18n.changeLanguage("en"))
    .then(renderApp);
} else {
  renderApp();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
