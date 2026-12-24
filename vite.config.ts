import { fileURLToPath } from "url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * FIX PSI & W3C HTML Validator:
 * 1. Cały krytyczny CSS z builda jest wstrzykiwany jako <style> na końcu <head>
 *    (injectTo: "head"). Dzięki temu <meta charset="UTF-8"> ZAWSZE znajduje się
 *    w pierwszych 1024 bajtach dokumentu (zgodność ze specyfikacją HTML5).
 * 2. Zewnętrzny tag <link rel="stylesheet"> jest usuwany, eliminując blokowanie renderu.
 */
function inlineCriticalCss(): Plugin {
  return {
    name: "inline-critical-css",
    apply: "build",
    transformIndexHtml(html, ctx) {
      const bundle = ctx.bundle;
      if (!bundle) return html;
      const cssFile = Object.keys(bundle).find((file) => file.endsWith(".css"));
      if (!cssFile) return html;
      const asset = bundle[cssFile];
      const source = asset && "source" in asset ? asset.source : "";
      const cssText =
        typeof source === "string"
          ? source
          : new TextDecoder().decode(source as Uint8Array);

      // Bezpieczne usuwanie tagu <link> ze ścieżką znormalizowaną
      const normalizedCssFile = cssFile.replace(/\\/g, "/");
      const escaped = normalizedCssFile.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const linkRe = new RegExp(
        `\\s*<link[^>]*href=["']?/?${escaped}["']?[^>]*>`,
        "g",
      );

      return {
        html: html.replace(linkRe, ""),
        tags: [
          {
            tag: "style",
            children: cssText,
            injectTo: "head", // "head" zamiast "head-prepend" - chroni pierwsze 1024 bajty dla <meta charset>
          },
        ],
      };
    },
  };
}

function previewPrerenderMiddleware(): Plugin {
  return {
    name: "preview-prerender-middleware",
    configurePreviewServer(server) {
      const distDir = path.resolve(__dirname, "dist/public");
      const prerenderDir = path.join(distDir, "_prerender");
      const prerenderRoutes = new Set([
        "/oferta",
        "/o-firmie",
        "/realizacje",
        "/sprzet",
        "/kontakt",
        "/regulamin",
        "/polityka-prywatnosci",
        "/wrzutka",
        "/en",
        "/en/services",
        "/en/about-us",
        "/en/portfolio",
        "/en/equipment",
        "/en/contact",
        "/en/terms-of-service",
        "/en/privacy-policy",
        "/en/upload",
      ]);

      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || "/").split("?")[0];
        const normalized =
          urlPath.length > 1 && urlPath.endsWith("/")
            ? urlPath.slice(0, -1)
            : urlPath;

        if (normalized.startsWith("/_prerender/")) {
          res.statusCode = 404;
          res.end("Not Found");
          return;
        }

        if (prerenderRoutes.has(normalized)) {
          const target = path.join(
            prerenderDir,
            `${normalized.slice(1)}.html`,
          );
          if (fs.existsSync(target)) {
            res.statusCode = 200;
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.end(fs.readFileSync(target, "utf8"));
            return;
          }
        }

        next();
      });
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [
    react(),
    ...(!isSsrBuild ? [inlineCriticalCss(), previewPrerenderMiddleware()] : []),
  ],
  root: path.resolve(__dirname, "client"),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "client", "src"),
      "@shared": path.resolve(__dirname, "shared"),
      "@assets": path.resolve(__dirname, "attached_assets"),
    },
  },
  ssr: {
    noExternal: [
      "react-helmet-async",
      "wouter",
      "react-icons",
      "framer-motion",
      "lucide-react",
      "@radix-ui/react-tooltip",
      "i18next",
      "react-i18next",
      "i18next-browser-languagedetector",
    ],
  },
  // Bezpieczne czyszczenie konsoli i debuggerów w kodzie produkcyjnym
  esbuild: isSsrBuild
    ? undefined
    : {
        drop: ["console", "debugger"],
      },
  build: {
    outDir: path.resolve(__dirname, isSsrBuild ? "dist/ssr" : "dist/public"),
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    target: isSsrBuild ? "node20" : "es2020",
    reportCompressedSize: false,
    cssMinify: "esbuild",
    rollupOptions: isSsrBuild
      ? undefined
      : {
          output: {
            /**
             * Zoptymalizowany podział paczek (Code Splitting):
             * Normalizacja ścieżek Windows (\ -> /) gwarantuje, że manualChunks
             * działa niezawodnie na maszynach lokalnych z systemem Windows.
             */
            manualChunks(id) {
              const normalizedId = id.replace(/\\/g, "/");
              if (!normalizedId.includes("node_modules")) return;

              // Ekosystem React + i18n + router w jednym chunku bez ryzyka circular dependency
              if (
                normalizedId.includes("/react/") ||
                normalizedId.includes("/react-dom/") ||
                normalizedId.includes("/scheduler/") ||
                normalizedId.includes("/use-sync-external-store/") ||
                normalizedId.includes("i18next") ||
                normalizedId.includes("react-i18next") ||
                normalizedId.includes("/wouter/") ||
                normalizedId.includes("react-helmet-async")
              ) {
                return "react";
              }

              // Odseparowane ciężkie biblioteki ładowane asynchronicznie
              if (normalizedId.includes("framer-motion")) return "motion";
              if (normalizedId.includes("@radix-ui")) return "radix";
              if (normalizedId.includes("react-icons")) return "icons";
              if (
                normalizedId.includes("recharts") ||
                normalizedId.includes("/d3-")
              )
                return "charts";
              if (normalizedId.includes("@tanstack")) return "query";
            },
          },
        },
  },
}));
