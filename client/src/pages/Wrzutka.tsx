import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { FiUploadCloud, FiTrash2, FiCheckCircle, FiAlertCircle } from "react-icons/fi";
import ContentContainer from "@/components/ContentContainer";
import { getLocalizedPath, PAGE_KEYS } from "@/config/slugs";
import { CATALOG } from "@/data/catalog";
import pipeline from "@shared/portfolio-pipeline.json";

const TOKEN_STORAGE_KEY = "sp_gh_pat";
const JSON_HEADERS = { "Content-Type": "application/json" };

const textToBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
};
async function fileToBase64(file: File, maxDim: number, quality: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", quality).split(",")[1];
}
async function ghRequest<T>(path: string, token: string, init: RequestInit = {}, ignore = false): Promise<T | null> {
  const res = await fetch(`https://api.github.com/repos/${pipeline.repository}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", ...(init.headers || {}) },
  });
  if (!res.ok) {
    if (ignore) return null;
    throw new Error(await res.text());
  }
  return res.status === 204 ? null : ((await res.json()) as T);
}
interface PhotoSlotProps {
  id: string; label: string; dropHint: string;
  previewUrl: string | null; previewAlt: string;
  onSelect: (file: File | null) => void;
}

const PhotoSlot = ({ id, label, dropHint, previewUrl, previewAlt, onSelect }: PhotoSlotProps) => {
  const [dragging, setDragging] = useState(false);
  const borderCls = dragging ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/70 dark:bg-slate-900";
  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-foreground">{label}</span>
      <label
        htmlFor={id}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); onSelect(e.dataTransfer.files?.[0] ?? null); }}
        className={`block border-2 border-dashed rounded-lg p-2 cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-primary ${borderCls}`}
      >
        <input id={id} type="file" accept="image/*" className="sr-only" onChange={(e) => onSelect(e.target.files?.[0] ?? null)} />
        {previewUrl ? (
          <img src={previewUrl} alt={previewAlt} className="w-full aspect-[4/3] object-cover rounded-md" />
        ) : (
          <div className="w-full aspect-[4/3] flex flex-col items-center justify-center gap-2 text-center text-muted-foreground px-2">
            <FiUploadCloud className="w-8 h-8" aria-hidden="true" />
            <span className="text-xs sm:text-sm">{dropHint}</span>
          </div>
        )}
      </label>
    </div>
  );
};
const Wrzutka = () => {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language.split("-")[0];
  const canonicalUrl = `${CATALOG.baseUrl}${getLocalizedPath(PAGE_KEYS.UPLOAD, currentLang)}`;
  const pathPl = `${CATALOG.baseUrl}${getLocalizedPath(PAGE_KEYS.UPLOAD, "pl")}`;
  const pathEn = `${CATALOG.baseUrl}${getLocalizedPath(PAGE_KEYS.UPLOAD, "en")}`;

  const [token, setToken] = useState("");
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const [category, setCategory] = useState("auto");
  const [altPl, setAltPl] = useState("");
  const [altEn, setAltEn] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "ok" | "err"; msg: string }>({ kind: "idle", msg: "" });
  useEffect(() => {
    setToken(localStorage.getItem(TOKEN_STORAGE_KEY) || "");
  }, []);

  useEffect(() => {
    if (!beforeFile) { setBeforeUrl(null); return; }
    const u = URL.createObjectURL(beforeFile);
    setBeforeUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [beforeFile]);

  useEffect(() => {
    if (!afterFile) { setAfterUrl(null); return; }
    const u = URL.createObjectURL(afterFile);
    setAfterUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [afterFile]);
  const pickFile = (setter: (f: File | null) => void) => (file: File | null) => {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) {
      setStatus({ kind: "err", msg: t("uploadPage.status.invalidFile") });
      return;
    }
    setter(file);
    setStatus({ kind: "idle", msg: "" });
  };

  const clearToken = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken("");
    setStatus({ kind: "idle", msg: t("uploadPage.status.tokenCleared") });
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const tok = token.trim();
    if (!tok || !beforeFile || !afterFile) {
      setStatus({ kind: "err", msg: t("uploadPage.status.missingFields") });
      return;
    }
    localStorage.setItem(TOKEN_STORAGE_KEY, tok);
    setBusy(true);
    const put = (filePath: string, content: string, message: string) =>
      ghRequest(`contents/${filePath}`, tok, {
        method: "PUT", headers: JSON_HEADERS,
        body: JSON.stringify({ message, content, branch: pipeline.incomingBranch }),
      });
    try {
      setStatus({ kind: "idle", msg: t("uploadPage.status.creatingBranch") });
      const ref = await ghRequest<{ object: { sha: string } }>(`git/ref/heads/${pipeline.targetBranch}`, tok);
      if (!ref) throw new Error("Missing target branch ref");
      await ghRequest(`git/refs/heads/${pipeline.incomingBranch}`, tok, { method: "DELETE" }, true);
      await ghRequest(`git/refs`, tok, {
        method: "POST", headers: JSON_HEADERS,
        body: JSON.stringify({ ref: `refs/heads/${pipeline.incomingBranch}`, sha: ref.object.sha }),
      });
      const maxDim = pipeline.uploadMaxDimensionPx, q = pipeline.uploadJpegQuality;
      setStatus({ kind: "idle", msg: t("uploadPage.status.uploadingBefore") });
      await put(`${pipeline.incomingDir}/before.jpg`, await fileToBase64(beforeFile, maxDim, q), "upload before");
      setStatus({ kind: "idle", msg: t("uploadPage.status.uploadingAfter") });
      await put(`${pipeline.incomingDir}/after.jpg`, await fileToBase64(afterFile, maxDim, q), "upload after");
      const meta: Record<string, string> = { category };
      if (altPl.trim()) meta.altPl = altPl.trim();
      if (altEn.trim()) meta.altEn = altEn.trim();
      setStatus({ kind: "idle", msg: t("uploadPage.status.triggering") });
      await put(`${pipeline.incomingDir}/meta.json`, textToBase64(JSON.stringify(meta)), "upload meta");
      setBeforeFile(null); setAfterFile(null); setAltPl(""); setAltEn("");
      setStatus({ kind: "ok", msg: t("uploadPage.status.done") });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus({ kind: "err", msg: `${t("uploadPage.status.errorPrefix")}${msg}` });
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
        <title>{t("meta.uploadTitle")}</title>
        <meta name="description" content={t("meta.uploadDescription")} />
        <link rel="canonical" href={canonicalUrl} />
        <link rel="alternate" hrefLang="pl" href={pathPl} />
        <link rel="alternate" hrefLang="en" href={pathEn} />
        <link rel="alternate" hrefLang="x-default" href={pathPl} />
      </Helmet>
      <section className="bg-gradient-to-r from-primary-700 to-primary-800 pt-32 pb-12 md:pt-40 md:pb-16 text-primary-foreground">
        <ContentContainer className="text-center">
          <h1 className="font-limelight text-3xl md:text-4xl font-bold mb-4 text-foreground">{t("uploadPage.title")}</h1>
          <div className="w-20 h-1 bg-primary mx-auto mb-6" />
          <p className="text-lg max-w-2xl mx-auto text-foreground">{t("uploadPage.subtitle")}</p>
        </ContentContainer>
      </section>
      <section className="py-12 md:py-16 bg-muted/50 dark:bg-slate-900">
        <ContentContainer>
          <form onSubmit={handleSubmit} className="max-w-2xl mx-auto bg-card text-card-foreground border border-border rounded-xl shadow-lg p-6 space-y-6">
            <div className="space-y-2">
              <label htmlFor="gh-token" className="block text-sm font-medium text-foreground">{t("uploadPage.tokenLabel")}</label>
              <div className="flex gap-2">
                <input
                  id="gh-token" type="password" value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={t("uploadPage.tokenPlaceholder")}
                  className="flex-1 px-3 py-2.5 rounded-lg border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
                {token && (
                  <button type="button" onClick={clearToken} aria-label={t("uploadPage.clearToken")}
                    className="px-3 py-2.5 rounded-lg border border-border bg-muted text-foreground hover:bg-muted/80 flex items-center gap-1.5 text-sm">
                    <FiTrash2 className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{t("uploadPage.clearToken")}</span>
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PhotoSlot id="f-before" label={t("uploadPage.beforeLabel")} dropHint={t("uploadPage.dropHint")} previewUrl={beforeUrl} previewAlt={t("uploadPage.beforeAlt")} onSelect={pickFile(setBeforeFile)} />
              <PhotoSlot id="f-after" label={t("uploadPage.afterLabel")} dropHint={t("uploadPage.dropHint")} previewUrl={afterUrl} previewAlt={t("uploadPage.afterAlt")} onSelect={pickFile(setAfterFile)} />
            </div>
            <p className="text-xs text-muted-foreground">{t("uploadPage.previewHint")}</p>
            <div className="space-y-2">
              <label htmlFor="cat" className="block text-sm font-medium text-foreground">{t("uploadPage.categoryLabel")}</label>
              <select id="cat" value={category} onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <option value="auto">{t("uploadPage.categories.auto")}</option>
                {pipeline.categories.map((c) => <option key={c.key} value={c.key}>{t(c.labelKey)}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="alt-pl" className="block text-sm font-medium text-foreground">{t("uploadPage.altPlLabel")}</label>
                <input id="alt-pl" value={altPl} onChange={(e) => setAltPl(e.target.value)} placeholder={t("uploadPage.altPlPlaceholder")}
                  className="w-full px-3 py-2.5 rounded-lg border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="alt-en" className="block text-sm font-medium text-foreground">{t("uploadPage.altEnLabel")}</label>
                <input id="alt-en" value={altEn} onChange={(e) => setAltEn(e.target.value)} placeholder={t("uploadPage.altEnPlaceholder")}
                  className="w-full px-3 py-2.5 rounded-lg border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </div>
            </div>
            <button type="submit" disabled={busy}
              className="w-full py-3 px-4 rounded-lg font-semibold bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary">
              {busy ? t("uploadPage.submitting") : t("uploadPage.submit")}
            </button>
            <div role="status" className={`flex items-center gap-2 p-3 rounded-lg border text-sm ${
              status.kind === "ok" ? "text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/30"
                : status.kind === "err" ? "text-red-700 dark:text-red-300 bg-red-500/10 border-red-500/30"
                : "text-muted-foreground bg-muted/50 border-border"}`}>
              {status.kind === "ok" && <FiCheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />}
              {status.kind === "err" && <FiAlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />}
              <span>{status.msg || t("uploadPage.status.ready")}</span>
            </div>
          </form>
        </ContentContainer>
      </section>
    </>
  );
};

export default Wrzutka;
