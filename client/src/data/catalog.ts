import rawCatalog from "@shared/catalog.json";

export type OfferPriceType = "from" | "fixed" | "range";
export type UnitCode = "MTK" | "C62" | "E48";

export interface CatalogOffer {
  id: string;
  category: string;
  hashPl: string;
  hashEn: string;
  namePl: string;
  nameEn: string;
  descriptionPl: string;
  descriptionEn: string;
  priceType: OfferPriceType;
  minPrice: number;
  maxPrice: number | null;
  unitCode: UnitCode;
  unitLabelPl: string;
  unitLabelEn: string;
}

export interface AreaTown {
  name: string;
  type: "City" | "AdministrativeArea";
  distanceKm: number;
}

export interface CatalogData {
  version: string;
  brand: string;
  baseUrl: string;
  telephone: string;
  telephoneDisplay: string;
  email: string;
  currency: string;
  priceRange: string;
  paymentAccepted: string;
  address: {
    streetPl: string;
    streetEn: string;
    locality: string;
    postalCode: string;
    country: string;
  };
  geo: {
    latitude: number;
    longitude: number;
  };
  rules: {
    areaRadiusKm: number;
    minimumOrderPln: number;
    minimumOrderAppliesTo: string[];
    carpetTransportRoundTripPln: number;
    flooringDiscountThresholdSqm: number;
  };
  openingHours: Array<{
    dayOfWeek: string[];
    opens: string;
    closes: string;
  }>;
  areaTowns: AreaTown[];
  offers: CatalogOffer[];
}

export const CATALOG: CatalogData = rawCatalog as CatalogData;

export interface ServiceAreaResult {
  locality: string;
  radiusKm: number;
  estimatedDistanceKm: number | null;
  inZone: boolean | null;
  status: "in_zone" | "edge_zone" | "out_of_zone" | "unknown";
  notePl: string;
  noteEn: string;
}

export interface QuoteItemInput {
  offerId: string;
  quantity?: number;
  areaM2?: number;
  widthCm?: number;
  lengthCm?: number;
}

export interface QuoteLineResult {
  offerId: string;
  namePl: string;
  nameEn: string;
  quantity: number;
  unitCode: UnitCode;
  unitMinPricePln: number;
  unitMaxPricePln: number | null;
  lineMinPln: number;
  lineMaxPln: number;
  priceType: OfferPriceType;
  sourceUrlPl: string;
  sourceUrlEn: string;
}

export interface QuoteEstimateResult {
  currency: "PLN";
  lines: QuoteLineResult[];
  subtotalMinPln: number;
  subtotalMaxPln: number;
  minimumOrderApplied: boolean;
  minimumOrderPln: number;
  transportPln: number;
  totalMinPln: number;
  totalMaxPln: number;
  hasFromPrices: boolean;
  hasRangePrices: boolean;
  areaCheck: ServiceAreaResult | null;
  caveatPl: string;
  caveatEn: string;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

export function normalizeLocality(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function checkServiceArea(
  locality?: string,
  distanceKm?: number,
): ServiceAreaResult {
  const radiusKm = CATALOG.rules.areaRadiusKm;
  const cleanLocality = (locality || "").trim();

  if (
    typeof distanceKm === "number" &&
    Number.isFinite(distanceKm) &&
    distanceKm >= 0
  ) {
    const roundedDist = round2(distanceKm);
    if (roundedDist <= 27) {
      return {
        locality: cleanLocality || `${roundedDist} km od Radomia`,
        radiusKm,
        estimatedDistanceKm: roundedDist,
        inZone: true,
        status: "in_zone",
        notePl: `Odległość ${roundedDist} km mieści się w standardowej strefie dojazdu (Radom + ${radiusKm} km).`,
        noteEn: `Distance of ${roundedDist} km is within the standard service area (Radom + ${radiusKm} km).`,
      };
    }
    if (roundedDist <= radiusKm) {
      return {
        locality: cleanLocality || `${roundedDist} km od Radomia`,
        radiusKm,
        estimatedDistanceKm: roundedDist,
        inZone: true,
        status: "edge_zone",
        notePl: `Odległość ${roundedDist} km znajduje się na granicy strefy ${radiusKm} km — dojazd możliwy zgodnie ze standardową ofertą.`,
        noteEn: `Distance of ${roundedDist} km is near the ${radiusKm} km boundary — within standard coverage.`,
      };
    }
    return {
      locality: cleanLocality || `${roundedDist} km od Radomia`,
      radiusKm,
      estimatedDistanceKm: roundedDist,
      inZone: false,
      status: "out_of_zone",
      notePl: `Odległość ${roundedDist} km przekracza standardowy promień ${radiusKm} km od Radomia. Przy większych zleceniach warunki ustalane są indywidualnie pod nr ${CATALOG.telephoneDisplay}.`,
      noteEn: `Distance of ${roundedDist} km exceeds the standard ${radiusKm} km radius from Radom. Larger orders can be arranged individually at ${CATALOG.telephoneDisplay}.`,
    };
  }

  if (cleanLocality) {
    const normalized = normalizeLocality(cleanLocality);
    const matched = CATALOG.areaTowns.find(
      (town) => normalizeLocality(town.name) === normalized,
    );
    if (matched) {
      const isEdge = matched.distanceKm >= 28;
      return {
        locality: matched.name,
        radiusKm,
        estimatedDistanceKm: matched.distanceKm,
        inZone: true,
        status: isEdge ? "edge_zone" : "in_zone",
        notePl:
          matched.distanceKm === 0
            ? "Radom — główny obszar działania firmy SUPER PUCUŚ."
            : `${matched.name} (~${matched.distanceKm} km od Radomia) — w standardowej strefie do ${radiusKm} km.`,
        noteEn:
          matched.distanceKm === 0
            ? "Radom — core service area for SUPER PUCUŚ."
            : `${matched.name} (~${matched.distanceKm} km from Radom) — within the standard ${radiusKm} km zone.`,
      };
    }
  }

  return {
    locality: cleanLocality || "nieznana",
    radiusKm,
    estimatedDistanceKm: null,
    inZone: null,
    status: "unknown",
    notePl: `Obsługujemy Radom i okolice w promieniu do ${radiusKm} km. Jeśli miejscowość leży dalej lub nie ma jej na liście, zadzwoń pod ${CATALOG.telephoneDisplay} w celu ustalenia warunków.`,
    noteEn: `We cover Radom and surroundings within ${radiusKm} km. For unverified towns or longer distances, please call ${CATALOG.telephoneDisplay}.`,
  };
}

export function estimateServiceQuote(request: {
  items: QuoteItemInput[];
  includeTransport?: boolean;
  locality?: string;
  distanceKm?: number;
}): QuoteEstimateResult {
  const offerMap = new Map(CATALOG.offers.map((o) => [o.id, o]));
  const lines: QuoteLineResult[] = [];
  let hasFromPrices = false;
  let hasRangePrices = false;
  let eligibleForMinOrder = false;

  for (const item of request.items) {
    let resolvedId = item.offerId;
    let qty = 0;

    if (
      typeof item.widthCm === "number" &&
      typeof item.lengthCm === "number" &&
      item.widthCm > 0 &&
      item.lengthCm > 0
    ) {
      qty = round2((item.widthCm / 100) * (item.lengthCm / 100));
    } else if (typeof item.areaM2 === "number" && item.areaM2 > 0) {
      qty = round2(item.areaM2);
    } else if (typeof item.quantity === "number" && item.quantity > 0) {
      qty = round2(item.quantity);
    }

    if (qty <= 0) continue;

    if (
      resolvedId === "floor-cleaning-standard" ||
      resolvedId === "floor-cleaning-large" ||
      resolvedId === "floor-cleaning"
    ) {
      resolvedId =
        qty > CATALOG.rules.flooringDiscountThresholdSqm
          ? "floor-cleaning-large"
          : "floor-cleaning-standard";
    }

    const offer = offerMap.get(resolvedId);
    if (!offer) continue;

    if (offer.priceType === "from") hasFromPrices = true;
    if (offer.priceType === "range") hasRangePrices = true;
    if (CATALOG.rules.minimumOrderAppliesTo.includes(offer.id)) {
      eligibleForMinOrder = true;
    }

    const unitMax = offer.maxPrice ?? offer.minPrice;
    const lineMinPln = round2(qty * offer.minPrice);
    const lineMaxPln = round2(qty * unitMax);

    lines.push({
      offerId: offer.id,
      namePl: offer.namePl,
      nameEn: offer.nameEn,
      quantity: qty,
      unitCode: offer.unitCode,
      unitMinPricePln: offer.minPrice,
      unitMaxPricePln: offer.maxPrice,
      lineMinPln,
      lineMaxPln,
      priceType: offer.priceType,
      sourceUrlPl: `${CATALOG.baseUrl}/oferta#${offer.hashPl}`,
      sourceUrlEn: `${CATALOG.baseUrl}/en/services#${offer.hashEn}`,
    });
  }

  const subtotalMinPln = round2(
    lines.reduce((acc, line) => acc + line.lineMinPln, 0),
  );
  const subtotalMaxPln = round2(
    lines.reduce((acc, line) => acc + line.lineMaxPln, 0),
  );

  const minimumOrderPln = CATALOG.rules.minimumOrderPln;
  const minimumOrderApplied =
    eligibleForMinOrder && subtotalMinPln > 0 && subtotalMinPln < minimumOrderPln;

  const adjustedMin = minimumOrderApplied
    ? Math.max(subtotalMinPln, minimumOrderPln)
    : subtotalMinPln;
  const adjustedMax = minimumOrderApplied
    ? Math.max(subtotalMaxPln, minimumOrderPln)
    : subtotalMaxPln;

  const transportPln = request.includeTransport
    ? CATALOG.rules.carpetTransportRoundTripPln
    : 0;

  const totalMinPln = round2(adjustedMin + transportPln);
  const totalMaxPln = round2(adjustedMax + transportPln);
  const areaCheck =
    request.locality || typeof request.distanceKm === "number"
      ? checkServiceArea(request.locality, request.distanceKm)
      : null;

  return {
    currency: "PLN",
    lines,
    subtotalMinPln,
    subtotalMaxPln,
    minimumOrderApplied,
    minimumOrderPln,
    transportPln,
    totalMinPln,
    totalMaxPln,
    hasFromPrices,
    hasRangePrices,
    areaCheck,
    caveatPl:
      "Wycena orientacyjna na podstawie cennika publicznego SUPER PUCUŚ. Ostateczna cena zależy od stopnia zabrudzenia, rodzaju materiału i warunków na miejscu.",
    caveatEn:
      "Indicative estimate based on SUPER PUCUŚ public pricing. Final price depends on soil level, fabric/surface type, and on-site inspection.",
  };
}