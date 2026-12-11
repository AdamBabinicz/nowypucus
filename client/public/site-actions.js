import {
  loadCatalog,
  checkServiceArea,
  estimateServiceQuote,
} from './bridge/pricing-core.js';

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getOfferCatalogAction());
    actions.register(SiteActions.estimateServiceQuoteAction());
    actions.register(SiteActions.checkServiceAreaAction());
    actions.register(SiteActions.addToEstimateAction());
    actions.register(SiteActions.prepareInquiryDraftAction());
  }

  static getOfferCatalogAction() {
    return {
      name: 'get_offer_catalog',
      description:
        'Read the verified SUPER PUCUŚ service catalog, unit prices (PLN), units (MTK/C62), minimum order and transport rules, 8-stage carpet laundry technology, working hours, and Radom + 30 km coverage.',
      effect: 'read',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.getOfferCatalog,
    };
  }

  static async getOfferCatalog() {
    try {
      const catalog = await loadCatalog();
      return {
        ok: true,
        brand: catalog.brand,
        baseUrl: catalog.baseUrl,
        telephone: catalog.telephoneDisplay,
        email: catalog.email,
        currency: catalog.currency,
        rules: catalog.rules,
        openingHours: catalog.openingHours,
        areaTowns: catalog.areaTowns,
        offers: catalog.offers,
        notSupported: [
          'car_upholstery_cleaning',
          'online_payment',
          'instant_calendar_booking',
        ],
      };
    } catch (err) {
      return {
        ok: false,
        reason: err instanceof Error ? err.message : 'Unable to load catalog.',
      };
    }
  }

  static estimateServiceQuoteAction() {
    return {
      name: 'estimate_service_quote',
      description:
        'Deterministically calculate an indicative PLN quote from SUPER PUCUŚ catalog items (quantity, areaM2, or widthCm x lengthCm), applying the 100 PLN minimum for carpets/linings, >50 sq m threshold, optional 25 PLN transport, and optional 30 km check.',
      effect: 'read',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['items'],
        properties: {
          items: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['offerId'],
              properties: {
                offerId: { type: 'string' },
                quantity: { type: 'number', minimum: 0.01 },
                areaM2: { type: 'number', minimum: 0.01 },
                widthCm: { type: 'number', minimum: 1 },
                lengthCm: { type: 'number', minimum: 1 },
              },
            },
          },
          includeTransport: { type: 'boolean' },
          locality: { type: 'string' },
          distanceKm: { type: 'number', minimum: 0 },
        },
      },
      execute: SiteActions.estimateServiceQuote,
    };
  }

  static async estimateServiceQuote(args) {
    try {
      const catalog = await loadCatalog();
      return estimateServiceQuote(catalog, args);
    } catch (err) {
      return {
        ok: false,
        reason: err instanceof Error ? err.message : 'Unable to estimate quote.',
      };
    }
  }

  static checkServiceAreaAction() {
    return {
      name: 'check_service_area',
      description:
        'Deterministically verify whether a locality or distance in km is within the Radom + 30 km SUPER PUCUŚ coverage area.',
      effect: 'read',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          locality: { type: 'string' },
          distanceKm: { type: 'number', minimum: 0 },
        },
      },
      execute: SiteActions.checkServiceArea,
    };
  }

  static async checkServiceArea(args) {
    try {
      const catalog = await loadCatalog();
      const result = checkServiceArea(
        catalog,
        args && args.locality,
        args && args.distanceKm,
      );
      return { ok: true, ...result };
    } catch (err) {
      return {
        ok: false,
        reason: err instanceof Error ? err.message : 'Unable to check service area.',
      };
    }
  }

  static addToEstimateAction() {
    return {
      name: 'add_to_estimate',
      description:
        'Synchronize the selected service items, dimensions/quantities, transport option, and locality with the visible SUPER PUCUŚ calculator on the page.',
      effect: 'write',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['items'],
        properties: {
          items: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['offerId'],
              properties: {
                offerId: { type: 'string' },
                quantity: { type: 'number', minimum: 0.01 },
                areaM2: { type: 'number', minimum: 0.01 },
                widthCm: { type: 'number', minimum: 1 },
                lengthCm: { type: 'number', minimum: 1 },
              },
            },
          },
          includeTransport: { type: 'boolean' },
          locality: { type: 'string' },
        },
      },
      execute: SiteActions.addToEstimate,
    };
  }

  static async addToEstimate(args) {
    try {
      const catalog = await loadCatalog();
      const estimate = estimateServiceQuote(catalog, args);
      if (!estimate.ok) return estimate;

      if (
        typeof window !== 'undefined' &&
        window.__superPucusActions &&
        typeof window.__superPucusActions.applyEstimate === 'function'
      ) {
        window.__superPucusActions.applyEstimate({
          args,
          estimate,
        });
      }

      return {
        ok: true,
        syncedWithPage:
          typeof window !== 'undefined' &&
          Boolean(
            window.__superPucusActions &&
              typeof window.__superPucusActions.applyEstimate === 'function',
          ),
        estimate,
      };
    } catch (err) {
      return {
        ok: false,
        reason:
          err instanceof Error ? err.message : 'Unable to synchronize estimate.',
      };
    }
  }

  static prepareInquiryDraftAction() {
    return {
      name: 'prepare_inquiry_draft',
      description:
        'Prepare a structured inquiry draft (for phone call, email, or the contact form) with deterministic quote summary and optional private notes ONLY when explicitly approved by the visitor.',
      effect: 'irreversible',
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        required: ['items'],
        properties: {
          items: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['offerId'],
              properties: {
                offerId: { type: 'string' },
                quantity: { type: 'number', minimum: 0.01 },
                areaM2: { type: 'number', minimum: 0.01 },
                widthCm: { type: 'number', minimum: 1 },
                lengthCm: { type: 'number', minimum: 1 },
              },
            },
          },
          includeTransport: { type: 'boolean' },
          locality: { type: 'string' },
          customerNote: { type: 'string', maxLength: 400 },
          includeCustomerNote: { type: 'boolean' },
          lang: { type: 'string', enum: ['pl', 'en'] },
        },
      },
      execute: SiteActions.prepareInquiryDraft,
    };
  }

  static async prepareInquiryDraft(args) {
    try {
      const catalog = await loadCatalog();
      const estimate = estimateServiceQuote(catalog, args);
      if (!estimate.ok) return estimate;

      const isEn = args && args.lang === 'en';
      const linesSummary = estimate.lines
        .map((line) => {
          const name = isEn ? line.nameEn : line.namePl;
          const unit = line.unitCode === 'MTK' ? 'm²' : isEn ? 'pc' : 'szt.';
          const priceLabel =
            line.lineMinPln === line.lineMaxPln
              ? `${line.lineMinPln} PLN`
              : `${line.lineMinPln}-${line.lineMaxPln} PLN`;
          return `- ${name}: ${line.quantity} ${unit} (~${priceLabel})`;
        })
        .join('\n');

      const totalText =
        estimate.totalMinPln === estimate.totalMaxPln
          ? `${estimate.totalMinPln} PLN`
          : `${estimate.totalMinPln}-${estimate.totalMaxPln} PLN`;

      const areaText = estimate.areaCheck
        ? isEn
          ? `Locality: ${estimate.areaCheck.locality} (${estimate.areaCheck.noteEn})`
          : `Miejscowość: ${estimate.areaCheck.locality} (${estimate.areaCheck.notePl})`
        : isEn
          ? 'Locality: to be confirmed (Radom + 30 km)'
          : 'Miejscowość: do potwierdzenia (Radom + 30 km)';

      const noteSection =
        args && args.includeCustomerNote && args.customerNote
          ? isEn
            ? `\nVisitor note: ${args.customerNote.trim()}`
            : `\nUwagi klienta: ${args.customerNote.trim()}`
          : '';

      const subject = isEn
        ? 'Quote inquiry — SUPER PUCUŚ'
        : 'Zapytanie o wycenę — SUPER PUCUŚ';

      const body = isEn
        ? `Hello,\nI would like to ask about cleaning services:\n${linesSummary}\n${areaText}\nEstimated indicative total: ${totalText}${estimate.transportPln > 0 ? ` (includes ${estimate.transportPln} PLN round-trip carpet transport)` : ''}${noteSection}\n\nPlease confirm availability and final pricing.`
        : `Dzień dobry,\nproszę o potwierdzenie terminu i wyceny na usługi:\n${linesSummary}\n${areaText}\nOrientacyjna suma z cennika: ${totalText}${estimate.transportPln > 0 ? ` (w tym transport dywanu ${estimate.transportPln} zł w obie strony)` : ''}${noteSection}\n\nProszę o kontakt zwrotny.`;

      const mailtoUrl = `mailto:${catalog.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      if (
        typeof window !== 'undefined' &&
        window.__superPucusActions &&
        typeof window.__superPucusActions.setDraft === 'function'
      ) {
        window.__superPucusActions.setDraft({
          subject,
          body,
          mailtoUrl,
          telephone: catalog.telephone,
          estimate,
        });
      }

      return {
        ok: true,
        subject,
        body,
        mailtoUrl,
        telephone: catalog.telephoneDisplay,
        estimate,
      };
    } catch (err) {
      return {
        ok: false,
        reason:
          err instanceof Error
            ? err.message
            : 'Unable to prepare inquiry draft.',
      };
    }
  }
}

export const registerActions = SiteActions.registerActions;