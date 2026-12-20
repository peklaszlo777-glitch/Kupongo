import type { LoyaltyCard, RetailStore } from "../types/coupon";

const GENERIC_MATCH_TERMS = new Set([
  "aruhaz",
  "bolt",
  "card",
  "drogeria",
  "huseg",
  "husegkartya",
  "kartya",
  "loyalty",
  "shop",
  "store",
  "uzlet",
]);

function normalizeMatchText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function foldAccentsLower(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function termScore(target: string, rawTarget: string, value: string): number {
  const rawTerm = foldAccentsLower(value);
  if (!rawTerm) return 0;
  // Preserve '+' qualifiers (e.g. "Alma+") so "Zöldség és Alma" never matches Alma+ pharmacy cards.
  if (rawTerm.includes("+")) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(rawTerm)}(?=$|[^a-z0-9])`);
    if (!pattern.test(rawTarget)) return 0;
    return rawTerm.replace(/\s/g, "").length;
  }

  const term = normalizeMatchText(value);
  if (!term || GENERIC_MATCH_TERMS.has(term)) return 0;
  if (!(` ${target} `).includes(` ${term} `)) return 0;
  return term.replace(/\s/g, "").length;
}

function loyaltyCardMatchScore(store: RetailStore, card: LoyaltyCard): number {
  const rawTarget = foldAccentsLower(store.name);
  const target = normalizeMatchText(store.name);
  if (!target) return 0;

  const brandScore = termScore(target, rawTarget, card.brandName);
  const scores = [brandScore > 0 ? brandScore * 2 + 1 : 0];
  for (const keyword of card.matchKeywords) {
    scores.push(termScore(target, rawTarget, keyword) * 2);
  }
  return Math.max(...scores);
}

export function findMatchingLoyaltyCardForStore(
  store: RetailStore | null,
  cards: LoyaltyCard[]
): LoyaltyCard | null {
  if (!store) return null;

  const ranked = cards
    .filter((card) => card.isDemo !== true)
    .map((card) => ({ card, score: loyaltyCardMatchScore(store, card) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
  if (ranked.length === 0) return null;

  const bestScore = ranked[0].score;
  const topMatches = ranked.filter((entry) => entry.score === bestScore);
  const identities = new Set(
    topMatches.map(({ card }) => normalizeMatchText(card.brandName))
  );
  if (identities.size > 1) return null;

  return (
    topMatches.find(({ card }) => Boolean(card.imageUri))?.card ??
    topMatches[0].card
  );
}

export function getStoresWithMatchingLoyaltyCards(
  stores: RetailStore[],
  cards: LoyaltyCard[]
): Array<{ store: RetailStore; card: LoyaltyCard }> {
  const realCards = cards.filter((card) => card.isDemo !== true);
  if (realCards.length === 0) return [];

  const result: Array<{ store: RetailStore; card: LoyaltyCard }> = [];
  for (const store of stores) {
    const card = findMatchingLoyaltyCardForStore(store, realCards);
    if (card) result.push({ store, card });
  }
  return result;
}

function coordinatesAreValid(store: RetailStore): boolean {
  return (
    Number.isFinite(store.lat) &&
    store.lat >= -90 &&
    store.lat <= 90 &&
    Number.isFinite(store.lng) &&
    store.lng >= -180 &&
    store.lng <= 180
  );
}

function distanceMeters(a: RetailStore, b: RetailStore): number {
  const radius = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) *
      Math.cos(toRad(b.lat)) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(radius * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

/**
 * OSM stores take precedence, with known local branch records filling card-only
 * gaps. Call only while GPS is live; local records are never demo-location data.
 */
export function buildRadarMapStoreCandidates(
  osmStores: RetailStore[],
  localStoreCatalog: RetailStore[],
  cards: LoyaltyCard[]
): RetailStore[] {
  const realCards = cards.filter((card) => card.isDemo !== true);
  const osmCandidates = osmStores.filter(
    (store) =>
      coordinatesAreValid(store) &&
      (store.coupons.length > 0 ||
        Boolean(findMatchingLoyaltyCardForStore(store, realCards)))
  );
  const candidates = [...osmCandidates];
  const seenIds = new Set(osmCandidates.map((store) => store.id));

  for (const localStore of localStoreCatalog) {
    if (!coordinatesAreValid(localStore) || seenIds.has(localStore.id)) continue;
    const card = findMatchingLoyaltyCardForStore(localStore, realCards);
    if (!card) continue;

    const alreadyRepresented = osmCandidates.some((osmStore) => {
      const osmCard = findMatchingLoyaltyCardForStore(osmStore, realCards);
      return osmCard?.id === card.id && distanceMeters(osmStore, localStore) <= 80;
    });
    if (alreadyRepresented) continue;

    candidates.push(localStore);
    seenIds.add(localStore.id);
  }

  return candidates;
}
