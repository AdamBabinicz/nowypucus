import {
  loadCatalog,
  checkServiceArea,
  estimateServiceQuote,
} from './pricing-core.js';

class BridgeActions {
  static EVERY_SITE = ['*'];

  static registerActions(actions) {
    actions.register(BridgeActions.getOfferCatalogAction());
    actions.register(BridgeActions.estimateServiceQuoteAction());
    actions.register(BridgeActions.checkServiceAreaAction());
  }

  static getOfferCatalogAction() {
    return {
      name: 'get_offer_catalog',
      description:
        'Read the public SUPER PUCUŚ service catalog, unit prices (PLN), UN/CEFACT unit codes (MTK/C62), minimum order and transport rules, working hours, contact channels, and 30 km Radom coverage.',
      effect: 'read',
      availability: 'bridge',
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.getOfferCatalog,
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
        'Deterministically calculate an indicative PLN quote from SUPER PUCUŚ catalog items (by quantity, areaM2, or widthCm x lengthCm), enforcing the 100 PLN minimum for carpets/linings, >50 sq m threshold, optional 25 PLN transport, and 30 km area check.',
      effect: 'read',
      availability: 'bridge',
      callerOrigins: BridgeActions.EVERY_SITE,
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
      execute: BridgeActions.estimateServiceQuote,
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
        'Deterministically verify whether a given locality or road distance in km falls within SUPER PUCUŚ Radom + 30 km service coverage.',
      effect: 'read',
      availability: 'bridge',
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          locality: { type: 'string' },
          distanceKm: { type: 'number', minimum: 0 },
        },
      },
      execute: BridgeActions.checkServiceArea,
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
}

export const registerActions = BridgeActions.registerActions;