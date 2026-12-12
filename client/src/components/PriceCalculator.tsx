import { useState, useEffect, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  FiX,
  FiZap,
  FiPlus,
  FiTrash2,
  FiMapPin,
  FiMessageSquare,
  FiCopy,
  FiCheck,
  FiMail,
  FiPhone,
  FiInfo,
  FiKey,
  FiArrowRight,
} from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";
import {
  CATALOG,
  estimateServiceQuote,
  checkServiceArea,
  type QuoteItemInput,
  type QuoteEstimateResult,
} from "@/data/catalog";

interface PriceCalculatorProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: CalculatorTab;
}

type ServiceType = "carpet" | "lining";
type CalculatorTab = "quick" | "full" | "assistant";

interface EstimateLineDraft {
  offerId: string;
  quantity: number;
}

interface InquiryDraft {
  subject: string;
  body: string;
  mailtoUrl: string;
  telephone: string;
}

interface AssistantDialogContent {
  title: string;
  sentence: string;
  confirm: string;
  decline: string;
  details: Record<string, string>;
  refusal?: string;
  exact: string;
  technicalLabel: string;
}

interface RuntimeDynamicTemplate {
  prefixEn: string;
  suffixEn: string;
  prefixPl: string;
  suffixPl: string;
}

interface RuntimeLabels {
  exact?: Record<string, string>;
  exactPairs?: Array<[string, string]>;
  fragmentPairs?: Array<[string, string]>;
  dynamicTemplates?: RuntimeDynamicTemplate[];
  placeholders?: Record<string, string>;
  actionsConnectedSingular?: string;
  actionsConnectedTemplate?: string;
  actionsZero?: string;
  actionsListPrefix?: string;
  asksYouFirst?: string;
  inUsePrefix?: string;
  eventsSuffix?: string;
  actionNames?: Record<string, string>;
}

interface ScenarioPreset {
  id: string;
  labelKey: string;
  promptKey: string;
  items: EstimateLineDraft[];
  includeTransport: boolean;
  locality: string;
}

const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: "carpet-radom",
    labelKey: "calculator.presetCarpetLabel",
    promptKey: "calculator.presetCarpetPrompt",
    items: [{ offerId: "carpet-cleaning", quantity: 6 }],
    includeTransport: true,
    locality: "Radom",
  },
  {
    id: "floor-60",
    labelKey: "calculator.presetFloorLabel",
    promptKey: "calculator.presetFloorPrompt",
    items: [{ offerId: "floor-cleaning-standard", quantity: 60 }],
    includeTransport: false,
    locality: "Radom",
  },
  {
    id: "sofa-kozienice",
    labelKey: "calculator.presetSofaLabel",
    promptKey: "calculator.presetSofaPrompt",
    items: [
      { offerId: "upholstery-corner", quantity: 1 },
      { offerId: "upholstery-chair", quantity: 4 },
    ],
    includeTransport: false,
    locality: "Kozienice",
  },
];

const CARPET_FLOOR_IDS = new Set([
  "carpet-cleaning",
  "oriental-carpet-cleaning",
  "floor-cleaning-standard",
  "floor-cleaning-large",
]);

declare global {
  interface Window {
    __superPucusActions?: {
      applyEstimate?: (payload: {
        args?: {
          items?: QuoteItemInput[];
          includeTransport?: boolean;
          locality?: string;
        };
        estimate?: QuoteEstimateResult;
      }) => void;
      setDraft?: (payload: {
        subject: string;
        body: string;
        mailtoUrl: string;
        telephone: string;
      }) => void;
    };
  }
}

const PriceCalculator = ({
  isOpen,
  onClose,
  initialTab = "quick",
}: PriceCalculatorProps) => {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language.startsWith("en");

  const [activeTab, setActiveTab] = useState<CalculatorTab>(initialTab);

  // Tab 1: Quick quote
  const [serviceType, setServiceType] = useState<ServiceType>("carpet");
  const [width, setWidth] = useState<string>("");
  const [length, setLength] = useState<string>("");
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickEstimate, setQuickEstimate] =
    useState<QuoteEstimateResult | null>(null);

  // Tab 2: Full deterministic estimator + 30 km zone + inquiry draft
  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    CATALOG.offers[0]?.id || "carpet-cleaning",
  );
  const [itemQuantity, setItemQuantity] = useState<string>("6");
  const [fullItems, setFullItems] = useState<EstimateLineDraft[]>([]);
  const [includeTransport, setIncludeTransport] = useState<boolean>(false);
  const [locality, setLocality] = useState<string>("");
  const [distanceKmInput, setDistanceKmInput] = useState<string>("");
  const [includeNote, setIncludeNote] = useState<boolean>(false);
  const [customerNote, setCustomerNote] = useState<string>("");
  const [draft, setDraft] = useState<InquiryDraft | null>(null);
  const [copiedDraft, setCopiedDraft] = useState<boolean>(false);

  // Tab 3: Open Agentic Web browser runtime
  const [assistantActivated, setAssistantActivated] = useState<boolean>(
    initialTab === "assistant",
  );
  const [assistantHasKey, setAssistantHasKey] = useState<boolean>(false);
  const [assistantStatus, setAssistantStatus] = useState<string>("");
  const [assistantNotice, setAssistantNotice] = useState<string>("");
  const [bootNonce, setBootNonce] = useState<number>(0);
  const agentMountRef = useRef<HTMLDivElement | null>(null);
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    setWidth("");
    setLength("");
    setQuickError(null);
    setQuickEstimate(null);
  }, [i18n.language, serviceType, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setAssistantActivated(false);
      setAssistantHasKey(false);
      setAssistantNotice("");
      setActiveTab(initialTab);
      return;
    }
    if (initialTab === "assistant") {
      setActiveTab("assistant");
      setAssistantActivated(true);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (activeTab === "assistant") {
      setAssistantActivated(true);
    }
  }, [activeTab]);

  useEffect(() => {
    if (!isOpen) {
      delete window.__superPucusActions;
      return;
    }

    window.__superPucusActions = {
      applyEstimate: ({ args }) => {
        if (args?.items && Array.isArray(args.items)) {
          const normalized: EstimateLineDraft[] = [];
          for (const raw of args.items) {
            let qty = 0;
            if (
              typeof raw.widthCm === "number" &&
              typeof raw.lengthCm === "number" &&
              raw.widthCm > 0 &&
              raw.lengthCm > 0
            ) {
              qty =
                Math.round((raw.widthCm / 100) * (raw.lengthCm / 100) * 100) /
                100;
            } else if (typeof raw.areaM2 === "number" && raw.areaM2 > 0) {
              qty = raw.areaM2;
            } else if (typeof raw.quantity === "number" && raw.quantity > 0) {
              qty = raw.quantity;
            }
            if (qty > 0 && raw.offerId) {
              normalized.push({ offerId: raw.offerId, quantity: qty });
            }
          }
          if (normalized.length > 0) {
            setFullItems(normalized);
          }
        }
        if (typeof args?.includeTransport === "boolean") {
          setIncludeTransport(args.includeTransport);
        }
        if (typeof args?.locality === "string") {
          setLocality(args.locality);
        }
        setAssistantNotice(tRef.current("calculator.dialogSyncSuccess"));
      },
      setDraft: (payload) => {
        setDraft({
          subject: payload.subject,
          body: payload.body,
          mailtoUrl: payload.mailtoUrl,
          telephone: payload.telephone,
        });
        setAssistantNotice(tRef.current("calculator.dialogDraftSuccess"));
      },
    };

    return () => {
      delete window.__superPucusActions;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !assistantActivated || !agentMountRef.current) return;

    let cancelled = false;
    let observer: MutationObserver | null = null;
    let applyingLocalization = false;
    const mountEl = agentMountRef.current;
    mountEl.innerHTML = "";
    setAssistantStatus(tRef.current("calculator.assistantLoading"));

    const localizeRuntimeDom = (hasActiveProvider: boolean) => {
      if (applyingLocalization) return;
      applyingLocalization = true;
      try {
        const labels = tRef.current("calculator.runtimeLabels", {
          returnObjects: true,
        }) as RuntimeLabels | null;

        const firstBot = mountEl.querySelector(
          "#ns-msgs > .ns-msg.bot:first-child",
        ) as HTMLElement | null;
        if (firstBot) {
          const desiredMode = hasActiveProvider ? "ready" : "nokey";
          if (firstBot.dataset.pucusWelcome !== desiredMode) {
            firstBot.dataset.pucusWelcome = desiredMode;
            firstBot.textContent = hasActiveProvider
              ? tRef.current("calculator.assistantGreeting")
              : tRef.current("calculator.assistantWelcomeNoKey");
          }
        }

        if (!labels || typeof labels !== "object") return;

        const norm = (s: string) =>
          s.replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim();
        const exactMap = new Map<string, string>();
        for (const [k, v] of Object.entries(labels.exact || {})) {
          if (k && v) exactMap.set(norm(k), v);
        }
        for (const pair of labels.exactPairs || []) {
          if (Array.isArray(pair) && pair[0] && pair[1]) {
            exactMap.set(norm(pair[0]), pair[1]);
          }
        }
        const fragmentPairs = labels.fragmentPairs || [];
        const dynamicTemplates = labels.dynamicTemplates || [];
        const applyDynamicAndExact = (rawStr: string): string | undefined => {
          const cleaned = norm(rawStr);
          const direct = exactMap.get(cleaned);
          if (direct) return direct;
          for (const tpl of dynamicTemplates) {
            const pEn = norm(tpl.prefixEn || "");
            const sEn = norm(tpl.suffixEn || "");
            if (
              pEn &&
              cleaned.startsWith(pEn) &&
              (!sEn || cleaned.endsWith(sEn)) &&
              cleaned.length >= pEn.length + sEn.length
            ) {
              const mid = cleaned
                .slice(pEn.length, sEn ? cleaned.length - sEn.length : undefined)
                .trim();
              return `${tpl.prefixPl}${mid}${tpl.suffixPl}`;
            }
          }
          return undefined;
        };

        const placeholders = labels.placeholders || {};
        const actionNames = labels.actionNames || {};

        const actionStatusEl = mountEl.querySelector(".ns-action-status");
        if (actionStatusEl) {
          const summaryEl = actionStatusEl.querySelector("summary");
          if (summaryEl) {
            const rawSum = norm(summaryEl.textContent || "");
            const m = rawSum.match(/^(\d+)\s+website actions connected$/);
            if (m) {
              summaryEl.textContent =
                m[1] === "1" && labels.actionsConnectedSingular
                  ? labels.actionsConnectedSingular
                  : (labels.actionsConnectedTemplate || rawSum).replace(
                      "{{count}}",
                      m[1],
                    );
            } else if (
              rawSum === "No website actions connected" &&
              labels.actionsZero
            ) {
              summaryEl.textContent = labels.actionsZero;
            }
          }

          const detailEl = actionStatusEl.querySelector(
            "p:not(.ns-action-list)",
          );
          if (detailEl) {
            const mappedDet = applyDynamicAndExact(detailEl.textContent || "");
            if (mappedDet && norm(detailEl.textContent || "") !== norm(mappedDet)) {
              detailEl.textContent = mappedDet;
            }
          }

          const listEl = actionStatusEl.querySelector(".ns-action-list");
          if (listEl) {
            const rawList = norm(listEl.textContent || "");
            if (rawList.startsWith("Actions:") && labels.actionsListPrefix) {
              const itemsStr = rawList
                .replace(/^Actions:\s*/, "")
                .replace(/\.$/, "");
              const translatedItems = itemsStr
                .split(",")
                .map((part) => part.trim())
                .filter(Boolean)
                .map((part) => {
                  const asksSuffix = " (asks you first)";
                  const hasAsks = part.endsWith(asksSuffix);
                  const baseName = hasAsks
                    ? part.slice(0, -asksSuffix.length).trim()
                    : part;
                  const mappedName = actionNames[baseName] || baseName;
                  return hasAsks && labels.asksYouFirst
                    ? `${mappedName} (${labels.asksYouFirst})`
                    : mappedName;
                });
              listEl.textContent = `${labels.actionsListPrefix} ${translatedItems.join(", ")}.`;
            }
          }
        }

        const walker = document.createTreeWalker(
          mountEl,
          NodeFilter.SHOW_TEXT,
          null,
        );
        let node: Node | null = walker.nextNode();
        while (node) {
          const parentEl = node.parentElement;
          const insideSkip =
            parentEl &&
            (parentEl.closest("pre, code, .ns-action-status") !== null ||
              parentEl.closest("#ns-msgs > .ns-msg.bot:first-child") !== null);
          if (!insideSkip && node.nodeValue) {
            const raw = node.nodeValue;
            const trimmed = norm(raw);
            if (trimmed) {
              let translated = applyDynamicAndExact(trimmed);
              if (!translated && parentEl?.id === "ns-in-use") {
                if (
                  trimmed.startsWith("In use:") &&
                  labels.inUsePrefix &&
                  !trimmed.startsWith(norm(labels.inUsePrefix))
                ) {
                  let rest = trimmed.slice("In use:".length).trim();
                  for (const pair of fragmentPairs) {
                    if (Array.isArray(pair) && pair[0] && pair[1]) {
                      rest = rest.split(norm(pair[0])).join(pair[1]);
                    }
                  }
                  translated = `${labels.inUsePrefix} ${rest}`;
                }
              } else if (!translated && parentEl?.id === "ns-count") {
                const evMatch = trimmed.match(/^(\d+)\s+events?$/i);
                if (evMatch && labels.eventsSuffix) {
                  translated = `${evMatch[1]} ${labels.eventsSuffix}`;
                }
              }
              if (translated && norm(translated) !== trimmed) {
                const lead = raw.match(/^\s*/)?.[0] || "";
                const trail = raw.match(/\s*$/)?.[0] || "";
                node.nodeValue = `${lead}${translated}${trail}`;
              }
            }
          }
          node = walker.nextNode();
        }

        mountEl
          .querySelectorAll<HTMLElement>(".ns-hint, #ns-profile-hint, #ns-in-use")
          .forEach((el) => {
            const mapped = applyDynamicAndExact(el.textContent || "");
            if (mapped && norm(el.textContent || "") !== norm(mapped)) {
              el.textContent = mapped;
            }
          });

        mountEl
          .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
            "input[placeholder], textarea[placeholder]",
          )
          .forEach((field) => {
            const ph = field.getAttribute("placeholder") || "";
            if (placeholders[ph] && placeholders[ph] !== ph) {
              field.setAttribute("placeholder", placeholders[ph]);
            }
          });
      } finally {
        applyingLocalization = false;
      }
    };

    const openReviewDialog = (
      content: AssistantDialogContent,
    ): Promise<boolean> =>
      new Promise((resolve) => {
        const dialog = document.createElement("dialog");
        dialog.className = "assistant-review";
        dialog.setAttribute("aria-labelledby", "assistant-review-title");

        const heading = document.createElement("h2");
        heading.id = "assistant-review-title";
        heading.textContent = content.title;
        heading.tabIndex = -1;
        heading.autofocus = true;

        const sentence = document.createElement("p");
        sentence.textContent = content.sentence;
        dialog.append(heading, sentence);

        const exact = document.createElement("details");
        const exactLabel = document.createElement("summary");
        exactLabel.textContent = content.technicalLabel;
        const exactText = document.createElement("pre");
        exactText.textContent = content.exact;
        exact.append(exactLabel, exactText);

        const entries = Object.entries(content.details);
        if (entries.length > 0) {
          const list = document.createElement("dl");
          for (const [label, value] of entries) {
            const term = document.createElement("dt");
            term.textContent = label;
            const desc = document.createElement("dd");
            desc.textContent = value;
            list.append(term, desc);
          }
          dialog.append(list);
        } else {
          exact.open = true;
        }

        const actionsWrap = document.createElement("div");
        actionsWrap.className = "assistant-review-actions";

        const confirmBtn = document.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.textContent = content.confirm;
        confirmBtn.addEventListener("click", () => dialog.close("confirm"));

        const declineBtn = document.createElement("button");
        declineBtn.type = "button";
        declineBtn.className = "assistant-decline";
        declineBtn.textContent = content.decline;
        declineBtn.addEventListener("click", () => dialog.close("decline"));

        actionsWrap.append(confirmBtn, declineBtn);
        dialog.append(exact, actionsWrap);

        dialog.addEventListener("close", () => {
          const confirmed = dialog.returnValue === "confirm";
          dialog.remove();
          resolve(confirmed);
        });

        document.body.append(dialog);
        dialog.showModal();
      });

    const keepFocusInChat = () => {
      if (
        document.activeElement === document.body ||
        document.activeElement === null
      ) {
        const input = mountEl.querySelector("#ns-input") as HTMLElement | null;
        input?.focus();
      }
    };

    const focusConsentCard = () => {
      const cards = mountEl.querySelectorAll("#ns-msgs .ns-consent");
      const card = cards[cards.length - 1] as HTMLElement | undefined;
      const title = card?.querySelector(".ns-consent-title") as
        | HTMLElement
        | null;
      if (!card || !title) return;
      card.setAttribute("role", "group");
      card.setAttribute("aria-label", title.textContent || "");
      const active = document.activeElement;
      if (active && active !== document.body && !active.closest("#agent-app")) {
        return;
      }
      title.tabIndex = -1;
      title.focus();
    };

    (async () => {
      try {
        const siteBase = `${window.location.origin}/`;
        const runtimeUrl = `${window.location.origin}/runtime/index.js`;
        const runtimeMod = await import(/* @vite-ignore */ runtimeUrl);
        if (cancelled) return;

        const booted = await runtimeMod.boot(mountEl, {
          originUrl: siteBase,
          sandboxWorkerUrl: `${window.location.origin}/runtime/sandbox-worker.js`,
        });

        if (cancelled) return;

        const engine = booted.engine;
        const defaultReview = engine.onActionConfirm;
        const defaultConsent = engine.onConsent;
        const pageOrigin = new URL(document.URL).origin;

        engine.onConsent = async (info: unknown) => {
          const answer = defaultConsent(info);
          focusConsentCard();
          const decision = await answer;
          keepFocusInChat();
          return decision;
        };

        engine.onActionConfirm = async (
          items: Array<{
            action: string;
            origin: string;
            effect: string;
            arguments?: {
              items?: QuoteItemInput[];
              includeTransport?: boolean;
              locality?: string;
              includeCustomerNote?: boolean;
              customerNote?: string;
            };
          }>,
        ) => {
          let confirmed = false;
          const tr = tRef.current;

          if (items.length > 1) {
            for (const item of items) {
              if (
                item.origin === pageOrigin &&
                item.action === "prepare_inquiry_draft"
              ) {
                throw new Error(
                  tr("calculator.dialogBundleError", {
                    confirm: tr("calculator.dialogPrepareConfirm"),
                  }),
                );
              }
            }
          }

          const ownPrepare =
            items.length === 1 &&
            items[0].origin === pageOrigin &&
            items[0].action === "prepare_inquiry_draft";

          if (ownPrepare) {
            const target = items[0];
            const args = target.arguments || {};
            const est = estimateServiceQuote({
              items: args.items || [],
              includeTransport: Boolean(args.includeTransport),
              locality: args.locality,
            });
            const servicesSummary = est.lines
              .map(
                (line) =>
                  `${i18n.language.startsWith("en") ? line.nameEn : line.namePl} (${line.quantity})`,
              )
              .join(", ");
            const totalLabel =
              est.totalMinPln === est.totalMaxPln
                ? `${est.totalMinPln} PLN`
                : `${est.totalMinPln}-${est.totalMaxPln} PLN`;

            const details: Record<string, string> = {};
            if (servicesSummary) {
              details[tr("calculator.dialogDetailServices")] = servicesSummary;
              details[tr("calculator.dialogDetailTotal")] = totalLabel;
            }
            details[tr("calculator.dialogDetailTransport")] =
              args.includeTransport
                ? tr("calculator.transportYes")
                : tr("calculator.transportNo");
            if (args.locality) {
              details[tr("calculator.dialogDetailLocality")] = args.locality;
            }
            details[tr("calculator.dialogDetailNoteIncluded")] =
              args.includeCustomerNote && args.customerNote
                ? tr("calculator.dialogDetailNoteYes")
                : tr("calculator.dialogDetailNoteNo");

            confirmed = await openReviewDialog({
              title: tr("calculator.dialogPrepareTitle"),
              sentence: tr("calculator.dialogPrepareSentence"),
              confirm: tr("calculator.dialogPrepareConfirm"),
              decline: tr("calculator.dialogPrepareDecline"),
              details,
              exact: `${target.action} (${target.effect})\n${JSON.stringify(args, null, 2)}`,
              technicalLabel: tr("calculator.dialogTechnicalDetails"),
            });
          } else {
            confirmed = await defaultReview(items);
          }

          keepFocusInChat();
          return confirmed;
        };

        const computeHasKey = () =>
          Boolean(
            engine.mockLLM ||
              engine.publisherFundedLLM ||
              (engine.byokKey && engine.byokKey !== "demo"),
          );

        const initialHasKey = computeHasKey();
        setAssistantHasKey(initialHasKey);
        setAssistantStatus(
          initialHasKey
            ? tRef.current("calculator.assistantStatusConnected")
            : tRef.current("calculator.assistantStatusNeedsKey"),
        );

        localizeRuntimeDom(initialHasKey);

        observer = new MutationObserver(() => {
          const liveHasKey = computeHasKey();
          setAssistantHasKey(liveHasKey);
          localizeRuntimeDom(liveHasKey);
        });
        observer.observe(mountEl, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ["placeholder", "class"],
        });
      } catch (err) {
        if (!cancelled) {
          console.error("Agentic runtime startup error:", err);
          setAssistantStatus(tRef.current("calculator.assistantStatusError"));
        }
      }
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [isOpen, assistantActivated, bootNonce, i18n.language]);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat(i18n.language, {
      style: "currency",
      currency: "PLN",
    }).format(value);

  const selectedOffer = useMemo(
    () =>
      CATALOG.offers.find((o) => o.id === selectedOfferId) || CATALOG.offers[0],
    [selectedOfferId],
  );

  const offerGroups = useMemo(
    () => [
      {
        labelKey: "calculator.groupCarpetsFlooring",
        offers: CATALOG.offers.filter((o) => CARPET_FLOOR_IDS.has(o.id)),
      },
      {
        labelKey: "calculator.groupUpholstery",
        offers: CATALOG.offers.filter((o) => o.id.startsWith("upholstery-")),
      },
      {
        labelKey: "calculator.groupOther",
        offers: CATALOG.offers.filter(
          (o) =>
            !CARPET_FLOOR_IDS.has(o.id) && !o.id.startsWith("upholstery-"),
        ),
      },
    ],
    [],
  );

  const renderOfferOption = (offer: (typeof CATALOG.offers)[number]) => {
    const label = isEn ? offer.nameEn : offer.namePl;
    const unit =
      offer.unitCode === "MTK"
        ? t("calculator.unitSqm")
        : t("calculator.unitPiece");
    const currency = t("calculator.currencyShort");
    const priceLabel =
      offer.priceType === "range" && offer.maxPrice
        ? `${offer.minPrice}–${offer.maxPrice}\u00A0${currency}/${unit}`
        : `${offer.priceType === "from" ? `${t("calculator.priceFromPrefix")}\u00A0` : ""}${offer.minPrice}\u00A0${currency}/${unit}`;
    return (
      <option key={offer.id} value={offer.id}>
        {`${label} — ${priceLabel}`}
      </option>
    );
  };

  const parsedDistance = useMemo(() => {
    const val = parseFloat(distanceKmInput);
    return Number.isFinite(val) && val >= 0 ? val : undefined;
  }, [distanceKmInput]);

  const fullEstimate = useMemo(() => {
    return estimateServiceQuote({
      items: fullItems,
      includeTransport,
      locality: locality.trim() || undefined,
      distanceKm: parsedDistance,
    });
  }, [fullItems, includeTransport, locality, parsedDistance]);

  const standaloneAreaCheck = useMemo(() => {
    if (!locality.trim() && parsedDistance === undefined) return null;
    return checkServiceArea(locality.trim() || undefined, parsedDistance);
  }, [locality, parsedDistance]);

  const handleCalculateQuick = () => {
    const w = parseFloat(width);
    const l = parseFloat(length);

    if (isNaN(w) || isNaN(l) || w <= 0 || l <= 0) {
      setQuickEstimate(null);
      setQuickError(t("calculator.validationError"));
      return;
    }

    setQuickError(null);
    const offerId =
      serviceType === "carpet" ? "carpet-cleaning" : "floor-cleaning-standard";
    const result = estimateServiceQuote({
      items: [{ offerId, widthCm: w, lengthCm: l }],
    });
    setQuickEstimate(result);
  };

  const handleTransferToFull = () => {
    const w = parseFloat(width);
    const l = parseFloat(length);
    if (!Number.isFinite(w) || !Number.isFinite(l) || w <= 0 || l <= 0) return;
    const areaM2 = Math.round((w / 100) * (l / 100) * 100) / 100;
    const offerId =
      serviceType === "carpet" ? "carpet-cleaning" : "floor-cleaning-standard";
    setFullItems((prev) => {
      const idx = prev.findIndex((p) => p.offerId === offerId);
      if (idx >= 0) {
        return prev.map((p, i) =>
          i === idx
            ? { ...p, quantity: Math.round((p.quantity + areaM2) * 100) / 100 }
            : p,
        );
      }
      return [...prev, { offerId, quantity: areaM2 }];
    });
    setActiveTab("full");
  };

  const handleApplyPreset = (preset: ScenarioPreset) => {
    setFullItems(preset.items);
    setIncludeTransport(preset.includeTransport);
    setLocality(preset.locality);
    setDistanceKmInput("");
    setDraft(null);

    if (assistantHasKey && agentMountRef.current) {
      const inputEl = agentMountRef.current.querySelector(
        "#ns-input",
      ) as HTMLInputElement | null;
      const sendBtn = agentMountRef.current.querySelector(
        "#ns-send",
      ) as HTMLButtonElement | null;
      if (inputEl && sendBtn) {
        inputEl.value = t(preset.promptKey);
        inputEl.dispatchEvent(new Event("input", { bubbles: true }));
        sendBtn.click();
        return;
      }
    }

    setActiveTab("full");
  };

  const handleSelectOfferChange = (nextId: string) => {
    const prevUnit = selectedOffer?.unitCode;
    const nextOffer = CATALOG.offers.find((o) => o.id === nextId);
    setSelectedOfferId(nextId);
    if (nextOffer && prevUnit !== nextOffer.unitCode) {
      setItemQuantity(nextOffer.unitCode === "MTK" ? "6" : "1");
    }
  };

  const handleAddItem = () => {
    const qty = parseFloat(itemQuantity);
    if (!Number.isFinite(qty) || qty <= 0 || !selectedOffer) return;
    const rounded = Math.round(qty * 100) / 100;
    setFullItems((prev) => {
      const idx = prev.findIndex((p) => p.offerId === selectedOffer.id);
      if (idx >= 0) {
        return prev.map((p, i) =>
          i === idx
            ? {
                ...p,
                quantity: Math.round((p.quantity + rounded) * 100) / 100,
              }
            : p,
        );
      }
      return [...prev, { offerId: selectedOffer.id, quantity: rounded }];
    });
    setDraft(null);
  };

  const handleRemoveItem = (offerId: string) => {
    setFullItems((prev) => prev.filter((item) => item.offerId !== offerId));
    setDraft(null);
  };

  const handlePrepareLocalDraft = () => {
    if (fullEstimate.lines.length === 0) return;
    const linesSummary = fullEstimate.lines
      .map((line) => {
        const name = isEn ? line.nameEn : line.namePl;
        const unit =
          line.unitCode === "MTK"
            ? t("calculator.unitSqm")
            : t("calculator.unitPiece");
        const linePrice =
          line.lineMinPln === line.lineMaxPln
            ? formatCurrency(line.lineMinPln)
            : `${formatCurrency(line.lineMinPln)} - ${formatCurrency(line.lineMaxPln)}`;
        return `- ${name}: ${line.quantity} ${unit} (~${linePrice})`;
      })
      .join("\n");

    const totalText =
      fullEstimate.totalMinPln === fullEstimate.totalMaxPln
        ? formatCurrency(fullEstimate.totalMinPln)
        : `${formatCurrency(fullEstimate.totalMinPln)} - ${formatCurrency(fullEstimate.totalMaxPln)}`;

    const areaLine = fullEstimate.areaCheck
      ? `\n${t("calculator.areaResultTitle")} ${fullEstimate.areaCheck.locality} (${isEn ? fullEstimate.areaCheck.noteEn : fullEstimate.areaCheck.notePl})`
      : "";

    const transportPart =
      fullEstimate.transportPln > 0
        ? ` (${t("calculator.draftTransportIncluded", {
            price: formatCurrency(fullEstimate.transportPln),
          })})`
        : "";

    const notePart =
      includeNote && customerNote.trim()
        ? `\n\n${t("calculator.dialogDetailNoteIncluded")}: ${customerNote.trim()}`
        : "";

    const subject = isEn
      ? `Quote inquiry — ${CATALOG.brand}`
      : `Zapytanie o wycenę — ${CATALOG.brand}`;

    const body = isEn
      ? `Hello,\n\nI would like to request an estimate and availability check:\n${linesSummary}${areaLine}\n${t("calculator.totalLabel")} ${totalText}${transportPart}${notePart}`
      : `Dzień dobry,\n\nproszę o potwierdzenie terminu oraz wyceny usług:\n${linesSummary}${areaLine}\n${t("calculator.totalLabel")} ${totalText}${transportPart}${notePart}`;

    const mailtoUrl = `mailto:${CATALOG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setDraft({
      subject,
      body,
      mailtoUrl,
      telephone: CATALOG.telephone,
    });
    setCopiedDraft(false);
  };

  const handleCopyDraft = async () => {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(`${draft.subject}\n\n${draft.body}`);
      setCopiedDraft(true);
      window.setTimeout(() => setCopiedDraft(false), 2000);
    } catch {
      setCopiedDraft(false);
    }
  };

  const handleClearSavedKey = () => {
    try {
      localStorage.removeItem("nsweb-byok-profiles-v1");
      sessionStorage.removeItem("nsweb-byok-tab-key");
      sessionStorage.removeItem("nsweb-byok-key");
      sessionStorage.removeItem("nsweb-byok-router");
      sessionStorage.removeItem("nsweb-byok-model");
      document.cookie =
        "nsweb_byok_profiles_v1=; Path=/; Max-Age=0; SameSite=Lax";
    } catch {
      // ignore storage access issues
    }
    setAssistantHasKey(false);
    setAssistantNotice(t("calculator.assistantKeyCleared"));
    setBootNonce((n) => n + 1);
  };

  const modalWidthClass =
    activeTab === "assistant"
      ? "max-w-4xl"
      : activeTab === "full"
        ? "max-w-2xl"
        : "max-w-md";

  const modalVariants = {
    hidden: { opacity: 0, scale: 0.94 },
    visible: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.94, transition: { duration: 0.18 } },
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[60] bg-black/50 dark:bg-black/70 flex items-center justify-center p-1.5 sm:p-4"
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
        >
          <motion.div
            variants={modalVariants}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pucus-calc-title"
            className={`bg-card text-card-foreground w-full ${modalWidthClass} rounded-lg sm:rounded-xl shadow-2xl relative overflow-hidden max-h-[96dvh] sm:max-h-[92vh] flex flex-col transition-all duration-200`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-3.5 py-2.5 sm:p-5 border-b border-border">
              <h2
                id="pucus-calc-title"
                className="text-lg sm:text-xl font-semibold font-heading flex items-center"
              >
                <FiZap className="w-5 h-5 sm:w-6 sm:h-6 mr-2 text-primary shrink-0" />
                {t("calculator.title")}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                aria-label={t("common.close")}
              >
                <FiX className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>

            {/* 3-Tab Switcher */}
            <div
              role="tablist"
              aria-label={t("calculator.title")}
              className="grid grid-cols-3 gap-1 p-1.5 sm:p-2 bg-muted/60 border-b border-border text-xs sm:text-sm"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "quick"}
                aria-label={t("calculator.tabQuick")}
                onClick={() => setActiveTab("quick")}
                className={`py-2 px-1.5 sm:px-2 rounded-md font-medium transition-colors truncate ${
                  activeTab === "quick"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span className="sm:hidden">{t("calculator.tabQuickShort")}</span>
                <span className="hidden sm:inline">{t("calculator.tabQuick")}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "full"}
                aria-label={t("calculator.tabFull")}
                onClick={() => setActiveTab("full")}
                className={`py-2 px-1.5 sm:px-2 rounded-md font-medium transition-colors truncate ${
                  activeTab === "full"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span className="sm:hidden">{t("calculator.tabFullShort")}</span>
                <span className="hidden sm:inline">{t("calculator.tabFull")}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "assistant"}
                aria-label={t("calculator.tabAssistant")}
                onClick={() => setActiveTab("assistant")}
                className={`py-2 px-1.5 sm:px-2 rounded-md font-medium transition-colors inline-flex items-center justify-center gap-1 sm:gap-1.5 truncate ${
                  activeTab === "assistant"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <FiMessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden truncate">{t("calculator.tabAssistantShort")}</span>
                <span className="hidden sm:inline truncate">{t("calculator.tabAssistant")}</span>
              </button>
            </div>

            {/* Body */}
            <div className="p-3 sm:p-6 overflow-y-auto overflow-x-hidden flex-1 min-w-0 space-y-4 sm:space-y-5">
              {/* TAB 1: Quick Quote */}
              {activeTab === "quick" && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-foreground/80 mb-1">
                      {t("calculator.serviceType")}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setServiceType("carpet")}
                        className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                          serviceType === "carpet"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted hover:bg-muted/80 text-muted-foreground"
                        }`}
                      >
                        {t("services.carpetCleaning")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setServiceType("lining")}
                        className={`py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                          serviceType === "lining"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted hover:bg-muted/80 text-muted-foreground"
                        }`}
                      >
                        {t("services.floorCleaning")}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="calc-width"
                        className="block text-sm font-medium text-foreground/80 mb-1"
                      >
                        {t("calculator.width")}
                      </label>
                      <input
                        type="number"
                        id="calc-width"
                        value={width}
                        onChange={(e) => setWidth(e.target.value)}
                        placeholder={t("calculator.widthPlaceholder")}
                        className="w-full px-3 py-2 border border-input rounded-md focus:ring-2 focus:ring-primary focus:border-primary bg-background text-foreground"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="calc-length"
                        className="block text-sm font-medium text-foreground/80 mb-1"
                      >
                        {t("calculator.length")}
                      </label>
                      <input
                        type="number"
                        id="calc-length"
                        value={length}
                        onChange={(e) => setLength(e.target.value)}
                        placeholder={t("calculator.lengthPlaceholder")}
                        className="w-full px-3 py-2 border border-input rounded-md focus:ring-2 focus:ring-primary focus:border-primary bg-background text-foreground"
                      />
                    </div>
                  </div>

                  {quickError && (
                    <p
                      role="alert"
                      className="text-sm font-medium text-red-600 dark:text-red-400 bg-destructive/15 px-3 py-2 rounded-md"
                    >
                      {quickError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleCalculateQuick}
                    className="w-full font-semibold py-3 px-4 rounded-lg transition-colors duration-300 flex items-center justify-center
                      bg-[hsl(var(--marine-h)_var(--marine-s)_65%)] text-[hsl(var(--marine-h)_30%_15%)]
                      border-2 border-transparent
                      hover:bg-transparent
                      hover:text-[hsl(var(--marine-h)_var(--marine-s)_var(--marine-l))]
                      hover:border-[hsl(var(--marine-h)_var(--marine-s)_var(--marine-l))]
                      dark:hover:text-[hsl(var(--foreground))]
                      dark:hover:border-[hsl(var(--foreground))]"
                  >
                    {t("calculator.calculate")}
                  </button>

                  {quickEstimate !== null && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 bg-muted rounded-lg text-center space-y-2"
                    >
                      <p className="text-sm text-muted-foreground">
                        {t("calculator.estimatedPrice")}
                      </p>
                      <p className="text-2xl font-bold text-primary">
                        {formatCurrency(quickEstimate.totalMinPln)}
                      </p>
                      {quickEstimate.minimumOrderApplied && (
                        <p className="text-xs font-medium text-red-600 dark:text-red-400">
                          (
                          {t("calculator.minOrderNote", {
                            minPrice: formatCurrency(
                              CATALOG.rules.minimumOrderPln,
                            ),
                          })}
                          )
                        </p>
                      )}
                      {quickEstimate.lines[0]?.offerId ===
                        "floor-cleaning-large" && (
                        <p className="text-xs font-medium text-primary">
                          {t("calculator.floorDiscountBadge")}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={handleTransferToFull}
                        className="mt-1 text-xs font-semibold text-primary hover:underline"
                      >
                        {t("calculator.transferToFull")}
                      </button>
                    </motion.div>
                  )}
                </div>
              )}

              {/* TAB 2: Full Deterministic Estimator + 30 km Area Check + Inquiry Draft */}
              {activeTab === "full" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-end">
                    <div className="col-span-2 sm:col-span-7 min-w-0">
                      <label
                        htmlFor="full-offer-select"
                        className="block text-sm font-medium text-foreground/80 mb-1"
                      >
                        {t("calculator.selectService")}
                      </label>
                      <select
                        id="full-offer-select"
                        value={selectedOfferId}
                        onChange={(e) => handleSelectOfferChange(e.target.value)}
                        className="w-full max-w-full min-w-0 px-3 py-2 border border-input rounded-md bg-background text-foreground text-sm focus:ring-2 focus:ring-primary"
                      >
                        {offerGroups.map(
                          (group) =>
                            group.offers.length > 0 && (
                              <optgroup key={group.labelKey} label={t(group.labelKey)}>
                                {group.offers.map(renderOfferOption)}
                              </optgroup>
                            ),
                        )}
                      </select>
                    </div>

                    <div className="col-span-1 sm:col-span-2 min-w-0">
                      <label
                        htmlFor="full-offer-qty"
                        className="block text-sm font-medium text-foreground/80 mb-1"
                      >
                        {t("calculator.quantityOrArea", {
                          unit:
                            selectedOffer?.unitCode === "MTK"
                              ? t("calculator.unitSqm")
                              : t("calculator.unitPiece"),
                        })}
                      </label>
                      <input
                        id="full-offer-qty"
                        type="number"
                        min={selectedOffer?.unitCode === "MTK" ? "0.5" : "1"}
                        step={selectedOffer?.unitCode === "MTK" ? "0.5" : "1"}
                        value={itemQuantity}
                        onChange={(e) => setItemQuantity(e.target.value)}
                        className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground text-sm focus:ring-2 focus:ring-primary"
                      />
                    </div>

                    <div className="col-span-1 sm:col-span-3 min-w-0">
                      <button
                        type="button"
                        onClick={handleAddItem}
                        className="w-full py-2 px-3 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-1.5"
                      >
                        <FiPlus className="w-4 h-4 shrink-0" />
                        {t("calculator.addItem")}
                      </button>
                    </div>
                  </div>

                  {/* Selected Items */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-foreground">
                        {t("calculator.selectedItems")}
                      </h3>
                      {fullItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setFullItems([]);
                            setDraft(null);
                          }}
                          className="text-xs text-muted-foreground hover:text-destructive transition-colors"
                        >
                          {t("calculator.clearAll")}
                        </button>
                      )}
                    </div>

                    {fullEstimate.lines.length === 0 ? (
                      <p className="text-xs text-muted-foreground bg-muted/60 rounded-lg p-3">
                        {t("calculator.emptyItems")}
                      </p>
                    ) : (
                      <ul className="divide-y divide-border border border-border rounded-lg overflow-hidden">
                        {fullEstimate.lines.map((line) => {
                          const unit =
                            line.unitCode === "MTK"
                              ? t("calculator.unitSqm")
                              : t("calculator.unitPiece");
                          const priceText =
                            line.lineMinPln === line.lineMaxPln
                              ? formatCurrency(line.lineMinPln)
                              : `${formatCurrency(line.lineMinPln)} – ${formatCurrency(line.lineMaxPln)}`;
                          return (
                            <li
                              key={line.offerId}
                              className="flex items-center justify-between gap-3 px-3 py-2.5 bg-background text-sm"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-foreground truncate">
                                  {isEn ? line.nameEn : line.namePl}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {`${line.quantity} ${unit} × ${formatCurrency(line.unitMinPricePln)}`}
                                  {line.offerId === "floor-cleaning-large" && (
                                    <span className="ml-2 text-primary font-medium">
                                      ({t("calculator.floorDiscountBadge")})
                                    </span>
                                  )}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-semibold text-foreground">
                                  {priceText}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(line.offerId)}
                                  aria-label={t("calculator.removeItem")}
                                  className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-muted transition-colors"
                                >
                                  <FiTrash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Transport & Radom + 30 km Locality Verification */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-muted/50 border border-border">
                    <div className="sm:col-span-2">
                      <label className="inline-flex items-center gap-2 text-sm text-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeTransport}
                          onChange={(e) => {
                            setIncludeTransport(e.target.checked);
                            setDraft(null);
                          }}
                          className="rounded border-input text-primary focus:ring-primary"
                        />
                        <span>
                          {t("calculator.transportToggle", {
                            price: formatCurrency(
                              CATALOG.rules.carpetTransportRoundTripPln,
                            ),
                          })}
                        </span>
                      </label>
                    </div>

                    <div>
                      <label
                        htmlFor="full-locality"
                        className="block text-xs font-medium text-foreground/80 mb-1"
                      >
                        {t("calculator.localityLabel")}
                      </label>
                      <input
                        id="full-locality"
                        type="text"
                        list="pucus-towns-list"
                        value={locality}
                        onChange={(e) => {
                          setLocality(e.target.value);
                          setDraft(null);
                        }}
                        placeholder={t("calculator.localityPlaceholder")}
                        className="w-full px-3 py-1.5 border border-input rounded-md bg-background text-foreground text-sm focus:ring-2 focus:ring-primary"
                      />
                      <datalist id="pucus-towns-list">
                        {CATALOG.areaTowns.map((town) => (
                          <option key={town.name} value={town.name} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label
                        htmlFor="full-distance"
                        className="block text-xs font-medium text-foreground/80 mb-1"
                      >
                        {t("calculator.distanceLabel")}
                      </label>
                      <input
                        id="full-distance"
                        type="number"
                        min="0"
                        step="1"
                        value={distanceKmInput}
                        onChange={(e) => {
                          setDistanceKmInput(e.target.value);
                          setDraft(null);
                        }}
                        placeholder={t("calculator.distancePlaceholder")}
                        className="w-full px-3 py-1.5 border border-input rounded-md bg-background text-foreground text-sm focus:ring-2 focus:ring-primary"
                      />
                    </div>

                    {standaloneAreaCheck && (
                      <div
                        className={`sm:col-span-2 flex items-start gap-2 rounded-md px-3 py-2 text-xs ${
                          standaloneAreaCheck.inZone === true
                            ? "bg-primary/10 text-foreground border border-primary/25"
                            : standaloneAreaCheck.inZone === false
                              ? "bg-destructive/15 text-red-600 dark:text-red-400 border border-destructive/30"
                              : "bg-background text-muted-foreground border border-border"
                        }`}
                      >
                        <FiMapPin className="w-4 h-4 mt-0.5 shrink-0" />
                        <div>
                          <span className="font-semibold mr-1">
                            {t("calculator.areaResultTitle")}
                          </span>
                          <span>
                            {isEn
                              ? standaloneAreaCheck.noteEn
                              : standaloneAreaCheck.notePl}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Summary Totals */}
                  {fullEstimate.lines.length > 0 && (
                    <div className="p-4 rounded-lg bg-muted space-y-2 text-sm">
                      <div className="flex justify-between text-muted-foreground">
                        <span>{t("calculator.subtotalLabel")}</span>
                        <span>
                          {fullEstimate.subtotalMinPln ===
                          fullEstimate.subtotalMaxPln
                            ? formatCurrency(fullEstimate.subtotalMinPln)
                            : `${formatCurrency(fullEstimate.subtotalMinPln)} – ${formatCurrency(fullEstimate.subtotalMaxPln)}`}
                        </span>
                      </div>
                      {fullEstimate.transportPln > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>{t("calculator.transportRowLabel")}</span>
                          <span>
                            {formatCurrency(fullEstimate.transportPln)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between items-baseline pt-2 border-t border-border">
                        <span className="font-semibold text-foreground">
                          {t("calculator.totalLabel")}
                        </span>
                        <span className="text-xl font-bold text-primary">
                          {fullEstimate.totalMinPln === fullEstimate.totalMaxPln
                            ? formatCurrency(fullEstimate.totalMinPln)
                            : `${formatCurrency(fullEstimate.totalMinPln)} – ${formatCurrency(fullEstimate.totalMaxPln)}`}
                        </span>
                      </div>
                      {fullEstimate.minimumOrderApplied && (
                        <p className="text-xs font-medium text-red-600 dark:text-red-400">
                          {t("calculator.minOrderNote", {
                            minPrice: formatCurrency(
                              CATALOG.rules.minimumOrderPln,
                            ),
                          })}
                        </p>
                      )}
                      {fullEstimate.hasFromPrices && (
                        <p className="text-xs text-muted-foreground">
                          {t("calculator.fromPriceHint")}
                        </p>
                      )}

                      {/* Optional Visitor Note & Draft Generator */}
                      <div className="pt-3 border-t border-border space-y-2.5">
                        <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                          <input
                            type="checkbox"
                            checked={includeNote}
                            onChange={(e) => {
                              setIncludeNote(e.target.checked);
                              setDraft(null);
                            }}
                            className="rounded border-input text-primary focus:ring-primary"
                          />
                          <span>{t("calculator.includeNoteLabel")}</span>
                        </label>
                        {includeNote && (
                          <textarea
                            rows={2}
                            maxLength={400}
                            value={customerNote}
                            onChange={(e) => {
                              setCustomerNote(e.target.value);
                              setDraft(null);
                            }}
                            placeholder={t("calculator.notePlaceholder")}
                            className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground text-xs focus:ring-2 focus:ring-primary"
                          />
                        )}
                        <button
                          type="button"
                          onClick={handlePrepareLocalDraft}
                          className="w-full py-2.5 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity"
                        >
                          {t("calculator.prepareDraftBtn")}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Generated Draft Preview */}
                  {draft && (
                    <div className="p-4 rounded-lg border border-primary/30 bg-background space-y-3">
                      <h4 className="text-sm font-semibold text-foreground">
                        {t("calculator.draftTitle")}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground mr-1">
                          {t("calculator.draftSubjectPrefix")}
                        </span>
                        {draft.subject}
                      </p>
                      <pre className="whitespace-pre-wrap text-xs bg-muted p-3 rounded-md text-foreground font-sans">
                        {draft.body}
                      </pre>
                      <p className="text-xs text-muted-foreground">
                        {t("calculator.draftNoPersonalData")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleCopyDraft}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-muted hover:bg-muted/80 text-foreground text-xs font-medium transition-colors"
                        >
                          {copiedDraft ? (
                            <FiCheck className="w-3.5 h-3.5 text-primary" />
                          ) : (
                            <FiCopy className="w-3.5 h-3.5" />
                          )}
                          {copiedDraft
                            ? t("calculator.copiedDraft")
                            : t("calculator.copyDraft")}
                        </button>
                        <a
                          href={draft.mailtoUrl}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity"
                        >
                          <FiMail className="w-3.5 h-3.5" />
                          {t("calculator.openMailto")}
                        </a>
                        <a
                          href={`tel:${draft.telephone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-foreground text-xs font-medium transition-colors"
                        >
                          <FiPhone className="w-3.5 h-3.5" />
                          {t("calculator.callNow", {
                            phone: CATALOG.telephoneDisplay,
                          })}
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Open Agentic Web AI Advisor (BYOK) */}
              <div className={activeTab === "assistant" ? "space-y-3 min-w-0" : "hidden"}>
                {/* Zero-Key fallback CTA + 3 One-Click Presets */}
                <div className="p-2.5 sm:p-3 rounded-lg bg-muted/60 border border-border space-y-2 text-xs">
                  {!assistantHasKey && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border">
                      <span className="font-medium text-foreground">
                        {t("calculator.assistantNoKeyCta")}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab("full")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity"
                      >
                        <span>{t("calculator.assistantGoZeroKey")}</span>
                        <FiArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <p className="font-medium text-muted-foreground">
                      {t("calculator.assistantPresetsTitle")}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SCENARIO_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyPreset(preset)}
                          className="px-2.5 py-1.5 rounded-md border border-border bg-background hover:bg-primary/10 hover:border-primary/40 text-foreground font-medium transition-colors"
                        >
                          {t(preset.labelKey)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="flex items-start gap-1.5 text-muted-foreground">
                    <FiInfo className="w-3.5 h-3.5 mt-0.5 text-primary shrink-0" />
                    <span>{t("calculator.assistantPrivacyBadge")}</span>
                  </p>
                  <p className="flex items-start gap-1.5 text-muted-foreground">
                    <FiKey className="w-3.5 h-3.5 mt-0.5 text-primary shrink-0" />
                    <span>{t("calculator.assistantOtariHint")}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <p id="assistant-status" className="font-medium text-foreground">
                    {assistantStatus}
                  </p>
                  <button
                    type="button"
                    onClick={handleClearSavedKey}
                    className="px-2.5 py-1 rounded border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {t("calculator.assistantClearKey")}
                  </button>
                </div>

                {assistantNotice && (
                  <div className="p-2.5 rounded-md bg-primary/10 border border-primary/25 text-xs text-foreground flex items-center justify-between gap-2">
                    <span>{assistantNotice}</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab("full")}
                      className="font-semibold text-primary hover:underline shrink-0"
                    >
                      {t("calculator.tabFull")}
                    </button>
                  </div>
                )}

                <div
                  id="agent-app"
                  ref={agentMountRef}
                  className="ns-composed-app min-w-0 max-w-full overflow-x-hidden"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-3 py-2 sm:p-5 border-t border-border text-center bg-card">
              <p className="mb-0.5 sm:mb-1 text-[11px] leading-snug sm:text-sm font-semibold text-red-600 dark:text-red-400">
                {t("calculator.minOrderInfoAlwaysVisible", {
                  minPrice: formatCurrency(CATALOG.rules.minimumOrderPln),
                })}
              </p>
              <p className="text-[11px] leading-snug sm:text-xs text-muted-foreground">
                {t("calculator.transportInfo", {
                  price: formatCurrency(
                    CATALOG.rules.carpetTransportRoundTripPln,
                  ),
                })}{" "}
                {t("calculator.finalPriceNote")}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PriceCalculator;