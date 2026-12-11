const CATALOG_URL = new URL('../catalog.json', import.meta.url).href;

let cachedCatalog = null;

const round2 = (value) => Math.round(Number(value) * 100) / 100;

export async function loadCatalog() {
  if (cachedCatalog) return cachedCatalog;
  const res = await fetch(CATALOG_URL, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Unable to load catalog.json (HTTP ${res.status})`);
  }
  cachedCatalog = await res.json();
  return cachedCatalog;
}

export function normalizeLocality(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function checkServiceArea(catalog, locality, distanceKm) {
  const radiusKm = catalog.rules.areaRadiusKm;
  const cleanLocality = String(locality || '').trim();

  if (typeof distanceKm === 'number' && Number.isFinite(distanceKm) && distanceKm >= 0) {
    const roundedDist = round2(distanceKm);
    if (roundedDist <= 27) {
      return {
        locality: cleanLocality || `${roundedDist} km od Radomia`,
        radiusKm,
        estimatedDistanceKm: roundedDist,
        inZone: true,
        status: 'in_zone',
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
        status: 'edge_zone',
        notePl: `Odległość ${roundedDist} km znajduje się na granicy strefy ${radiusKm} km — dojazd możliwy zgodnie ze standardową ofertą.`,
        noteEn: `Distance of ${roundedDist} km is near the ${radiusKm} km boundary — within standard coverage.`,
      };
    }
    return {
      locality: cleanLocality || `${roundedDist} km od Radomia`,
      radiusKm,
      estimatedDistanceKm: roundedDist,
      inZone: false,
      status: 'out_of_zone',
      notePl: `Odległość ${roundedDist} km przekracza standardowy promień ${radiusKm} km od Radomia. Przy większych zleceniach warunki ustalane są indywidualnie pod nr ${catalog.telephoneDisplay}.`,
      noteEn: `Distance of ${roundedDist} km exceeds the standard ${radiusKm} km radius from Radom. Larger orders can be arranged individually at ${catalog.telephoneDisplay}.`,
    };
  }

  if (cleanLocality) {
    const normalized = normalizeLocality(cleanLocality);
    const matched = catalog.areaTowns.find(
      (town) => normalizeLocality(town.name) === normalized,
    );
    if (matched) {
      const isEdge = matched.distanceKm >= 28;
      return {
        locality: matched.name,
        radiusKm,
        estimatedDistanceKm: matched.distanceKm,
        inZone: true,
        status: isEdge ? 'edge_zone' : 'in_zone',
        notePl:
          matched.distanceKm === 0
            ? 'Radom — główny obszar działania firmy SUPER PUCUŚ.'
            : `${matched.name} (~${matched.distanceKm} km od Radomia) — w standardowej strefie do ${radiusKm} km.`,
        noteEn:
          matched.distanceKm === 0
            ? 'Radom — core service area for SUPER PUCUŚ.'
            : `${matched.name} (~${matched.distanceKm} km from Radom) — within the standard ${radiusKm} km zone.`,
      };
    }
  }

  return {
    locality: cleanLocality || 'nieznana',
    radiusKm,
    estimatedDistanceKm: null,
    inZone: null,
    status: 'unknown',
    notePl: `Obsługujemy Radom i okolice w promieniu do ${radiusKm} km. Jeśli miejscowość leży dalej lub nie ma jej na liście, zadzwoń pod ${catalog.telephoneDisplay}.`,
    noteEn: `We cover Radom and surroundings within ${radiusKm} km. For unverified towns or longer distances, please call ${catalog.telephoneDisplay}.`,
  };
}

export function estimateServiceQuote(catalog, request) {
  const items = Array.isArray(request && request.items) ? request.items : [];
  const offerMap = new Map(catalog.offers.map((o) => [o.id, o]));
  const lines = [];
  const unknownOfferIds = [];
  let hasFromPrices = false;
  let hasRangePrices = false;
  let eligibleForMinOrder = false;

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    let resolvedId = String(item.offerId || '').trim();
    let qty = 0;

    if (
      typeof item.widthCm === 'number' &&
      typeof item.lengthCm === 'number' &&
      item.widthCm > 0 &&
      item.lengthCm > 0
    ) {
      qty = round2((item.widthCm / 100) * (item.lengthCm / 100));
    } else if (typeof item.areaM2 === 'number' && item.areaM2 > 0) {
      qty = round2(item.areaM2);
    } else if (typeof item.quantity === 'number' && item.quantity > 0) {
      qty = round2(item.quantity);
    }

    if (qty <= 0) continue;

    if (
      resolvedId === 'floor-cleaning-standard' ||
      resolvedId === 'floor-cleaning-large' ||
      resolvedId === 'floor-cleaning'
    ) {
      resolvedId =
        qty > catalog.rules.flooringDiscountThresholdSqm
          ? 'floor-cleaning-large'
          : 'floor-cleaning-standard';
    }

    const offer = offerMap.get(resolvedId);
    if (!offer) {
      if (resolvedId) unknownOfferIds.push(resolvedId);
      continue;
    }

    if (offer.priceType === 'from') hasFromPrices = true;
    if (offer.priceType === 'range') hasRangePrices = true;
    if (catalog.rules.minimumOrderAppliesTo.includes(offer.id)) {
      eligibleForMinOrder = true;
    }

    const unitMax = offer.maxPrice !== null ? offer.maxPrice : offer.minPrice;
    lines.push({
      offerId: offer.id,
      namePl: offer.namePl,
      nameEn: offer.nameEn,
      quantity: qty,
      unitCode: offer.unitCode,
      unitMinPricePln: offer.minPrice,
      unitMaxPricePln: offer.maxPrice,
      lineMinPln: round2(qty * offer.minPrice),
      lineMaxPln: round2(qty * unitMax),
      priceType: offer.priceType,
      sourceUrlPl: `${catalog.baseUrl}/oferta#${offer.hashPl}`,
      sourceUrlEn: `${catalog.baseUrl}/en/services#${offer.hashEn}`,
    });
  }

  if (lines.length === 0) {
    return {
      ok: false,
      reason:
        unknownOfferIds.length > 0
          ? `Unknown service identifier(s): ${unknownOfferIds.join(', ')}. Call get_offer_catalog first.`
          : 'Provide at least one valid service item with positive quantity, areaM2, or widthCm and lengthCm.',
    };
  }

  const subtotalMinPln = round2(lines.reduce((acc, l) => acc + l.lineMinPln, 0));
  const subtotalMaxPln = round2(lines.reduce((acc, l) => acc + l.lineMaxPln, 0));
  const minimumOrderPln = catalog.rules.minimumOrderPln;
  const minimumOrderApplied =
    eligibleForMinOrder && subtotalMinPln > 0 && subtotalMinPln < minimumOrderPln;

  const adjustedMin = minimumOrderApplied
    ? Math.max(subtotalMinPln, minimumOrderPln)
    : subtotalMinPln;
  const adjustedMax = minimumOrderApplied
    ? Math.max(subtotalMaxPln, minimumOrderPln)
    : subtotalMaxPln;

  const includeTransport = Boolean(request && request.includeTransport);
  const transportPln = includeTransport
    ? catalog.rules.carpetTransportRoundTripPln
    : 0;

  const areaCheck =
    (request && request.locality) ||
    (request && typeof request.distanceKm === 'number')
      ? checkServiceArea(catalog, request.locality, request.distanceKm)
      : null;

  return {
    ok: true,
    currency: catalog.currency,
    lines,
    unknownOfferIds,
    subtotalMinPln,
    subtotalMaxPln,
    minimumOrderApplied,
    minimumOrderPln,
    transportPln,
    totalMinPln: round2(adjustedMin + transportPln),
    totalMaxPln: round2(adjustedMax + transportPln),
    hasFromPrices,
    hasRangePrices,
    areaCheck,
    caveatPl:
      'Wycena orientacyjna na podstawie cennika publicznego SUPER PUCUŚ. Ostateczna cena zależy od stopnia zabrudzenia, rodzaju materiału i warunków na miejscu.',
    caveatEn:
      'Indicative estimate based on SUPER PUCUŚ public pricing. Final price depends on soil level, fabric/surface type, and on-site inspection.',
  };
}