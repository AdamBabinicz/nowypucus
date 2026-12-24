import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import {
  FiUploadCloud,
  FiTrash2,
  FiCheckCircle,
  FiAlertCircle,
  FiRefreshCw,
} from "react-icons/fi";
import ContentContainer from "@/components/ContentContainer";
import { getLocalizedPath, PAGE_KEYS } from "@/config/slugs";
import { CATALOG } from "@/data/catalog";
import pipeline from "@shared/portfolio-pipeline.json";

const TOKEN_STORAGE_KEY = "sp_gh_pat";
const JSON_HEADERS = { "Content-Type": "application/json" };
const SHARE_DB = "sp-share-db";
const SHARE_STORE = "files";

const textToBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
};

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|avif|gif|bmp|heic|heif)$/i;

function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith("image/")) return true;
  if (!file.type || file.type === "application/octet-stream") {
    return IMAGE_EXT_RE.test(file.name) || file.size > 0;
  }
  return IMAGE_EXT_RE.test(file.name);
}

function extractImageFiles(
  list: FileList | null | undefined,
  items?: DataTransferItemList | null,
): File[] {
  const collected: File[] = [];
  if (list && list.length > 0) {
    for (const f of Array.from(list)) collected.push(f);
  }
  if (collected.length === 0 && items && items.length > 0) {
    for (const item of Array.from(items)) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) collected.push(f);
      }
    }
  }
  return collected.filter(isImageFile);
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("FileReader returned non-string result"));
    };
    reader.onerror = () => reject(reader.error || new Error("FileReader failed"));
    reader.readAsDataURL(file);
  });
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image decode failed"));
    img.src = url;
  });
}

async function fileToBase64(file: File, maxDim: number, quality: number): Promise<string> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  let srcW = 0;
  let srcH = 0;
  let draw: (w: number, h: number) => void;
  let cleanup = () => {};

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      srcW = bitmap.width;
      srcH = bitmap.height;
      draw = (w, h) => ctx.drawImage(bitmap, 0, 0, w, h);
      cleanup = () => bitmap.close();
    } catch {
      const dataUrl = await readAsDataUrl(file);
      const img = await loadImageFromUrl(dataUrl);
      srcW = img.naturalWidth || img.width;
      srcH = img.naturalHeight || img.height;
      draw = (w, h) => ctx.drawImage(img, 0, 0, w, h);
    }
  } else {
    const dataUrl = await readAsDataUrl(file);
    const img = await loadImageFromUrl(dataUrl);
    srcW = img.naturalWidth || img.width;
    srcH = img.naturalHeight || img.height;
    draw = (w, h) => ctx.drawImage(img, 0, 0, w, h);
  }

  try {
    const scale = Math.min(1, maxDim / Math.max(1, srcW, srcH));
    canvas.width = Math.max(1, Math.round(srcW * scale));
    canvas.height = Math.max(1, Math.round(srcH * scale));
    draw(canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality).split(",")[1];
  } finally {
    cleanup();
  }
}

async function ghRequest<T>(
  path: string,
  token: string,
  init: RequestInit = {},
  ignore = false,
): Promise<T | null> {
  const res = await fetch(`https://api.github.com/repos/${pipeline.repository}/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    if (ignore) return null;
    throw new Error(await res.text());
  }
  return res.status === 204 ? null : ((await res.json()) as T);
}

async function waitForPublish(sha: string): Promise<"ok" | "rejected" | "timeout"> {
  const url = `https://api.github.com/repos/${pipeline.repository}/actions/runs?head_sha=${sha}&per_page=5`;
  for (let i = 0; i < 36; i += 1) {
    await new Promise((r) => setTimeout(r, 4000));
    try {
      const res = await fetch(url, {
        cache: "no-store",
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        workflow_runs?: Array<{ status?: string; conclusion?: string | null }>;
      };
      const run = data.workflow_runs?.[0];
      if (run?.status === "completed") {
        return run.conclusion === "success" ? "ok" : "rejected";
      }
    } catch {
      // ignore transient poll errors
    }
  }
  return "timeout";
}

function popSharedFiles(): Promise<File[]> {
  if (typeof indexedDB === "undefined") return Promise.resolve([]);
  return new Promise((resolve) => {
    const req = indexedDB.open(SHARE_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(SHARE_STORE)) {
        req.result.createObjectStore(SHARE_STORE);
      }
    };
    req.onerror = () => resolve([]);
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction(SHARE_STORE, "readwrite");
        const store = tx.objectStore(SHARE_STORE);
        const getReq = store.get("latest");
        getReq.onsuccess = () => {
          const raw = Array.isArray(getReq.result) ? getReq.result : [];
          const files: File[] = [];
          raw.forEach((item, idx) => {
            if (item instanceof File) {
              files.push(item);
            } else if (item instanceof Blob && item.size > 0) {
              files.push(new File([item], `shared-${idx + 1}.jpg`, { type: item.type || "image/jpeg" }));
            }
          });
          if (files.length > 0) store.delete("latest");
          tx.oncomplete = () => {
            db.close();
            resolve(files);
          };
        };
        tx.onerror = () => {
          db.close();
          resolve([]);
        };
      } catch {
        db.close();
        resolve([]);
      }
    };
  });
}

interface PhotoSlotProps {
  id: string;
  label: string;
  dropHint: string;
  fileName: string | null;
  previewUrl: string | null;
  previewFailed: boolean;
  previewAlt: string;
  onPreviewError: () => void;
  onSelect: (files: FileList | null, items?: DataTransferItemList | null) => void;
}

const PhotoSlot = ({
  id,
  label,
  dropHint,
  fileName,
  previewUrl,
  previewFailed,
  previewAlt,
  onPreviewError,
  onSelect,
}: PhotoSlotProps) => {
  const [dragging, setDragging] = useState(false);
  const borderCls = dragging
    ? "border-primary bg-primary/10"
    : "border-border bg-background hover:border-primary/70 dark:bg-slate-900";
  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-foreground">{label}</span>
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onSelect(e.dataTransfer.files, e.dataTransfer.items);
        }}
        className={`block border-2 border-dashed rounded-lg p-2 cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-primary ${borderCls}`}
      >
        <input
          id={id}
          type="file"
          accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif"
          multiple
          className="sr-only"
          onChange={(e) => {
            const input = e.currentTarget;
            onSelect(input.files, null);
            window.setTimeout(() => {
              input.value = "";
            }, 0);
          }}
        />
        {previewUrl && !previewFailed ? (
          <img
            src={previewUrl}
            alt={previewAlt}
            onError={onPreviewError}
            className="w-full aspect-[4/3] object-cover rounded-md"
          />
        ) : (
          <div className="w-full aspect-[4/3] flex flex-col items-center justify-center gap-2 text-center text-muted-foreground px-2">
            <FiUploadCloud className="w-8 h-8" aria-hidden="true" />
            <span className="text-xs sm:text-sm break-all">
              {fileName || dropHint}
            </span>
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
  const [rememberToken, setRememberToken] = useState(false);
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const [beforeUsedDataUrl, setBeforeUsedDataUrl] = useState(false);
  const [afterUsedDataUrl, setAfterUsedDataUrl] = useState(false);
  const [beforePreviewFailed, setBeforePreviewFailed] = useState(false);
  const [afterPreviewFailed, setAfterPreviewFailed] = useState(false);
  const [category, setCategory] = useState("auto");
  const [altPl, setAltPl] = useState("");
  const [altEn, setAltEn] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "ok" | "err"; msg: string }>({
    kind: "idle",
    msg: "",
  });

  useEffect(() => {
    const savedLocal = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (savedLocal) {
      setToken(savedLocal);
      setRememberToken(true);
      return;
    }
    const savedSession = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (savedSession) {
      setToken(savedSession);
      setRememberToken(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    popSharedFiles().then((files) => {
      if (!alive || files.length === 0) return;
      setBeforeFile(files[0]);
      if (files[1]) setAfterFile(files[1]);
      setStatus({ kind: "ok", msg: t("uploadPage.status.sharedLoaded") });
      if (window.location.search.includes("shared=")) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    });
    return () => {
      alive = false;
    };
  }, [t]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = extractImageFiles(
        e.clipboardData?.files ?? null,
        e.clipboardData?.items ?? null,
      );
      if (files.length === 0) return;
      e.preventDefault();
      if (files.length >= 2) {
        setBeforeFile(files[0]);
        setAfterFile(files[1]);
        setStatus({ kind: "ok", msg: t("uploadPage.status.sharedLoaded") });
      } else if (!beforeFile) {
        setBeforeFile(files[0]);
        setStatus({ kind: "idle", msg: t("uploadPage.status.pastedBefore") });
      } else {
        setAfterFile(files[0]);
        setStatus({ kind: "idle", msg: t("uploadPage.status.pastedAfter") });
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [beforeFile, t]);

  useEffect(() => {
    setBeforeUsedDataUrl(false);
    setBeforePreviewFailed(false);
    if (!beforeFile) {
      setBeforeUrl(null);
      return;
    }
    try {
      const u = URL.createObjectURL(beforeFile);
      setBeforeUrl(u);
      return () => URL.revokeObjectURL(u);
    } catch {
      let alive = true;
      setBeforeUsedDataUrl(true);
      readAsDataUrl(beforeFile)
        .then((d) => {
          if (alive) setBeforeUrl(d);
        })
        .catch(() => {
          if (alive) setBeforePreviewFailed(true);
        });
      return () => {
        alive = false;
      };
    }
  }, [beforeFile]);

  useEffect(() => {
    setAfterUsedDataUrl(false);
    setAfterPreviewFailed(false);
    if (!afterFile) {
      setAfterUrl(null);
      return;
    }
    try {
      const u = URL.createObjectURL(afterFile);
      setAfterUrl(u);
      return () => URL.revokeObjectURL(u);
    } catch {
      let alive = true;
      setAfterUsedDataUrl(true);
      readAsDataUrl(afterFile)
        .then((d) => {
          if (alive) setAfterUrl(d);
        })
        .catch(() => {
          if (alive) setAfterPreviewFailed(true);
        });
      return () => {
        alive = false;
      };
    }
  }, [afterFile]);

  const handlePreviewError = (side: "before" | "after") => {
    const file = side === "before" ? beforeFile : afterFile;
    const usedDataUrl = side === "before" ? beforeUsedDataUrl : afterUsedDataUrl;
    const setUrl = side === "before" ? setBeforeUrl : setAfterUrl;
    const setUsed = side === "before" ? setBeforeUsedDataUrl : setAfterUsedDataUrl;
    const setFailed = side === "before" ? setBeforePreviewFailed : setAfterPreviewFailed;
    if (!file || usedDataUrl) {
      setFailed(true);
      setStatus({ kind: "err", msg: t("uploadPage.status.invalidFile") });
      return;
    }
    setUsed(true);
    readAsDataUrl(file)
      .then((d) => setUrl(d))
      .catch(() => {
        setFailed(true);
        setStatus({ kind: "err", msg: t("uploadPage.status.invalidFile") });
      });
  };

  const pickFiles =
    (setter: (f: File | null) => void) =>
    (list: FileList | null, items?: DataTransferItemList | null) => {
      const imgs = extractImageFiles(list, items);
      if (imgs.length === 0) {
        if ((list && list.length > 0) || (items && items.length > 0)) {
          setStatus({ kind: "err", msg: t("uploadPage.status.invalidFile") });
        }
        return;
      }
      if (imgs.length >= 2) {
        setBeforeFile(imgs[0]);
        setAfterFile(imgs[1]);
      } else {
        setter(imgs[0]);
      }
      setStatus({ kind: "idle", msg: "" });
    };

  const swapPhotos = () => {
    setBeforeFile(afterFile);
    setAfterFile(beforeFile);
  };

  const clearToken = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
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
    if (rememberToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, tok);
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } else {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, tok);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    setBusy(true);
    const put = <T = unknown,>(filePath: string, content: string, message: string) =>
      ghRequest<T>(`contents/${filePath}`, tok, {
        method: "PUT",
        headers: JSON_HEADERS,
        body: JSON.stringify({ message, content, branch: pipeline.incomingBranch }),
      });
    try {
      setStatus({ kind: "idle", msg: t("uploadPage.status.creatingBranch") });
      const ref = await ghRequest<{ object: { sha: string } }>(
        `git/ref/heads/${pipeline.targetBranch}`,
        tok,
      );
      if (!ref) throw new Error("Missing target branch ref");
      const existing = await ghRequest<Array<{ ref: string }>>(
        `git/matching-refs/heads/${pipeline.incomingBranch}`,
        tok,
      );
      if (existing?.some((r) => r.ref === `refs/heads/${pipeline.incomingBranch}`)) {
        await ghRequest(`git/refs/heads/${pipeline.incomingBranch}`, tok, { method: "DELETE" }, true);
      }
      await ghRequest(`git/refs`, tok, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ ref: `refs/heads/${pipeline.incomingBranch}`, sha: ref.object.sha }),
      });
      const maxDim = pipeline.uploadMaxDimensionPx;
      const q = pipeline.uploadJpegQuality;
      setStatus({ kind: "idle", msg: t("uploadPage.status.uploadingBefore") });
      await put(
        `${pipeline.incomingDir}/before.jpg`,
        await fileToBase64(beforeFile, maxDim, q),
        "upload before",
      );
      setStatus({ kind: "idle", msg: t("uploadPage.status.uploadingAfter") });
      await put(
        `${pipeline.incomingDir}/after.jpg`,
        await fileToBase64(afterFile, maxDim, q),
        "upload after",
      );
      const meta: Record<string, string> = { category };
      if (altPl.trim()) meta.altPl = altPl.trim();
      if (altEn.trim()) meta.altEn = altEn.trim();
      setStatus({ kind: "idle", msg: t("uploadPage.status.triggering") });
      const metaRes = await put<{ commit?: { sha?: string } }>(
        `${pipeline.incomingDir}/meta.json`,
        textToBase64(JSON.stringify(meta)),
        "upload meta",
      );
      const sha = metaRes?.commit?.sha;
      const outcome = sha ? await waitForPublish(sha) : "timeout";
      if (outcome === "rejected") {
        setStatus({ kind: "err", msg: t("uploadPage.status.rejected") });
        return;
      }
      setBeforeFile(null);
      setAfterFile(null);
      setAltPl("");
      setAltEn("");
      setStatus({
        kind: "ok",
        msg: outcome === "ok" ? t("uploadPage.status.done") : t("uploadPage.status.donePending"),
      });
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
          <h1 className="font-limelight text-3xl md:text-4xl font-bold mb-4 text-foreground">
            {t("uploadPage.title")}
          </h1>
          <div className="w-20 h-1 bg-primary mx-auto mb-6" />
          <p className="text-lg max-w-2xl mx-auto text-foreground">{t("uploadPage.subtitle")}</p>
        </ContentContainer>
      </section>
      <section className="py-12 md:py-16 bg-muted/50 dark:bg-slate-900">
        <ContentContainer>
          <form
            onSubmit={handleSubmit}
            className="max-w-2xl mx-auto bg-card text-card-foreground border border-border rounded-xl shadow-lg p-6 space-y-6"
          >
            <div className="space-y-2">
              <label htmlFor="gh-token" className="block text-sm font-medium text-foreground">
                {t("uploadPage.tokenLabel")}
              </label>
              <div className="flex gap-2">
                <input
                  id="gh-token"
                  type="password"
                  autoComplete="off"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={t("uploadPage.tokenPlaceholder")}
                  className="flex-1 px-3 py-2.5 rounded-lg border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
                {token && (
                  <button
                    type="button"
                    onClick={clearToken}
                    aria-label={t("uploadPage.clearToken")}
                    className="px-3 py-2.5 rounded-lg border border-border bg-muted text-foreground hover:bg-muted/80 flex items-center gap-1.5 text-sm"
                  >
                    <FiTrash2 className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{t("uploadPage.clearToken")}</span>
                  </button>
                )}
              </div>
              <label
                htmlFor="gh-remember"
                className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none"
              >
                <input
                  id="gh-remember"
                  type="checkbox"
                  checked={rememberToken}
                  onChange={(e) => setRememberToken(e.target.checked)}
                  className="rounded border-border text-primary focus-visible:ring-2 focus-visible:ring-primary"
                />
                <span>{t("uploadPage.rememberToken")}</span>
              </label>
              <p className="text-xs text-muted-foreground">{t("uploadPage.tokenScopeHint")}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PhotoSlot
                id="f-before"
                label={t("uploadPage.beforeLabel")}
                dropHint={t("uploadPage.dropHint")}
                fileName={beforeFile?.name ?? null}
                previewUrl={beforeUrl}
                previewFailed={beforePreviewFailed}
                previewAlt={t("uploadPage.beforeAlt")}
                onPreviewError={() => handlePreviewError("before")}
                onSelect={pickFiles(setBeforeFile)}
              />
              <PhotoSlot
                id="f-after"
                label={t("uploadPage.afterLabel")}
                dropHint={t("uploadPage.dropHint")}
                fileName={afterFile?.name ?? null}
                previewUrl={afterUrl}
                previewFailed={afterPreviewFailed}
                previewAlt={t("uploadPage.afterAlt")}
                onPreviewError={() => handlePreviewError("after")}
                onSelect={pickFiles(setAfterFile)}
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5 text-xs text-muted-foreground">
                <p>{t("uploadPage.previewHint")}</p>
                <p>{t("uploadPage.multiDropHint")}</p>
              </div>
              <button
                type="button"
                onClick={swapPhotos}
                disabled={!beforeFile && !afterFile}
                className="shrink-0 self-start sm:self-auto px-3 py-1.5 rounded-lg border border-border bg-muted text-foreground hover:bg-muted/80 disabled:opacity-40 flex items-center gap-1.5 text-xs font-medium transition-colors"
              >
                <FiRefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("uploadPage.swapPhotos")}</span>
              </button>
            </div>
            <div className="space-y-2">
              <label htmlFor="cat" className="block text-sm font-medium text-foreground">
                {t("uploadPage.categoryLabel")}
              </label>
              <select
                id="cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="auto">{t("uploadPage.categories.auto")}</option>
                {pipeline.categories.map((c) => (
                  <option key={c.key} value={c.key}>
                    {t(c.labelKey)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="alt-pl" className="block text-sm font-medium text-foreground">
                  {t("uploadPage.altPlLabel")}
                </label>
                <input
                  id="alt-pl"
                  value={altPl}
                  onChange={(e) => setAltPl(e.target.value)}
                  placeholder={t("uploadPage.altPlPlaceholder")}
                  className="w-full px-3 py-2.5 rounded-lg border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="alt-en" className="block text-sm font-medium text-foreground">
                  {t("uploadPage.altEnLabel")}
                </label>
                <input
                  id="alt-en"
                  value={altEn}
                  onChange={(e) => setAltEn(e.target.value)}
                  placeholder={t("uploadPage.altEnPlaceholder")}
                  className="w-full px-3 py-2.5 rounded-lg border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 rounded-lg font-semibold bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
            >
              {busy ? t("uploadPage.submitting") : t("uploadPage.submit")}
            </button>
            <div
              role="status"
              className={`flex items-center gap-2 p-3 rounded-lg border text-sm ${
                status.kind === "ok"
                  ? "text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/30"
                  : status.kind === "err"
                    ? "text-red-700 dark:text-red-300 bg-red-500/10 border-red-500/30"
                    : "text-muted-foreground bg-muted/50 border-border"
              }`}
            >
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
