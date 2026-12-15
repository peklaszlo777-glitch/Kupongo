import AsyncStorage from "@react-native-async-storage/async-storage";

import { LOYALTY_BRAND_PRESETS } from "../data/malls";
import {
  LoyaltyCard,
  RedemptionRecord,
  RetailStore,
  SavingsStats,
  ViceRank,
} from "../types/coupon";
import { deleteStoredLoyaltyImage } from "./loyaltyImageStorage";

export const LOYALTY_CARDS_KEY = "kupongo.loyalty.cards.v1";
const SAVINGS_STATS_KEY = "kupongo.savings.stats.v1";

export const DEFAULT_SAVINGS_STATS: SavingsStats = {
  deviceId: "kupongo-device-local",
  totalSavedHuf: 0,
  xp: 0,
  redemptionsCount: 0,
  votesCount: 0,
  submissionsCount: 0,
  recentRedemptions: [],
};

function normalizeMatchText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function computeViceRank(xp: number): ViceRank {
  const safeXp = Math.max(0, Math.round(xp));
  if (safeXp < 200) {
    return {
      level: 1,
      title: "Utca Újonca",
      nextLevelXp: 200,
      progressPct: Math.min(100, Math.round((safeXp / 200) * 100)),
    };
  }
  if (safeXp < 500) {
    return {
      level: 2,
      title: "Kupon Vadász",
      nextLevelXp: 500,
      progressPct: Math.min(100, Math.round(((safeXp - 200) / 300) * 100)),
    };
  }
  if (safeXp < 1000) {
    return {
      level: 3,
      title: "Pláza Fantom",
      nextLevelXp: 1000,
      progressPct: Math.min(100, Math.round(((safeXp - 500) / 500) * 100)),
    };
  }
  if (safeXp < 2000) {
    return {
      level: 4,
      title: "Vice Mester",
      nextLevelXp: 2000,
      progressPct: Math.min(100, Math.round(((safeXp - 1000) / 1000) * 100)),
    };
  }
  return {
    level: 5,
    title: "Kupongo Legenda",
    nextLevelXp: 2000,
    progressPct: 100,
  };
}

export function estimateSavingFromBadge(label: string, minSpendHuf = 0): number {
  const clean = label.replace(/\s+/g, "").toLowerCase();
  const hufMatch = clean.match(/(\d+)ft/);
  if (hufMatch) {
    return Math.max(500, Number(hufMatch[1]));
  }
  const pctMatch = clean.match(/(\d+)%/);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = minSpendHuf > 0 ? minSpendHuf : 10000;
    return Math.max(500, Math.round((base * pct) / 100));
  }
  if (clean.includes("száll")) return 1490;
  if (clean.includes("1+1")) return 1190;
  return 1500;
}

function deriveBrandMeta(brandName: string, accentHex?: string, note?: string) {
  const brand = brandName.trim();
  const preset = LOYALTY_BRAND_PRESETS.find(
    (p) => normalizeMatchText(p.brandName) === normalizeMatchText(brand)
  );
  const words = brand.split(/\s+/).filter(Boolean);
  const derivedShort =
    preset?.brandShort ??
    (words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : brand.slice(0, 2).toUpperCase());

  const keywordSet = new Set<string>([
    ...(preset?.matchKeywords ?? []),
    brand.toLowerCase(),
    normalizeMatchText(brand),
  ]);

  return {
    brand,
    brandShort: derivedShort || "KP",
    accentHex: accentHex || preset?.accentHex || "#3FD0B8",
    matchKeywords: Array.from(keywordSet).filter(Boolean),
    note: note?.trim() || preset?.defaultNote || "Mutasd fel a pénztárnál!",
  };
}

function normalizeLoadedCard(raw: Partial<LoyaltyCard>, idx: number): LoyaltyCard | null {
  const brandName = (raw.brandName || "").trim();
  if (!brandName) return null;
  const meta = deriveBrandMeta(brandName, raw.accentHex, raw.note);
  const existingKeywords = Array.isArray(raw.matchKeywords)
    ? raw.matchKeywords.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
    : [];

  return {
    id: raw.id || `lc-migrated-${idx}-${Date.now()}`,
    brandName: meta.brand,
    brandShort: raw.brandShort || meta.brandShort,
    cardNumber: raw.cardNumber ? String(raw.cardNumber).trim() : undefined,
    imageUri: raw.imageUri ? String(raw.imageUri) : undefined,
    imageMimeType: raw.imageMimeType ? String(raw.imageMimeType) : undefined,
    imageFileName: raw.imageFileName ? String(raw.imageFileName) : undefined,
    accentHex: raw.accentHex || meta.accentHex,
    matchKeywords: existingKeywords.length > 0 ? existingKeywords : meta.matchKeywords,
    note: raw.note?.trim() || meta.note,
    createdAtIso: raw.createdAtIso || new Date().toISOString(),
    updatedAtIso: raw.updatedAtIso,
    isDemo: raw.isDemo,
  };
}

export async function loadLoyaltyCards(): Promise<LoyaltyCard[]> {
  try {
    const raw = await AsyncStorage.getItem(LOYALTY_CARDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Partial<LoyaltyCard>>;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item, idx) => normalizeLoadedCard(item, idx))
      .filter((c): c is LoyaltyCard => c !== null);
  } catch {
    return [];
  }
}

export async function saveLoyaltyCards(cards: LoyaltyCard[]): Promise<void> {
  try {
    await AsyncStorage.setItem(LOYALTY_CARDS_KEY, JSON.stringify(cards));
  } catch {
    // ignore storage errors
  }
}

export function createLoyaltyCard(input: {
  id?: string;
  brandName: string;
  imageUri?: string;
  imageMimeType?: string;
  imageFileName?: string;
  cardNumber?: string;
  accentHex?: string;
  note?: string;
}): LoyaltyCard {
  const meta = deriveBrandMeta(input.brandName, input.accentHex, input.note);
  const nowIso = new Date().toISOString();

  return {
    id: input.id || `lc-${Date.now()}`,
    brandName: meta.brand,
    brandShort: meta.brandShort,
    cardNumber: input.cardNumber?.trim() || undefined,
    imageUri: input.imageUri,
    imageMimeType: input.imageMimeType,
    imageFileName: input.imageFileName,
    accentHex: meta.accentHex,
    matchKeywords: meta.matchKeywords,
    note: meta.note,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export function updateLoyaltyCard(
  existing: LoyaltyCard,
  patch: {
    brandName: string;
    imageUri?: string;
    imageMimeType?: string;
    imageFileName?: string;
    cardNumber?: string;
    accentHex?: string;
    note?: string;
  }
): LoyaltyCard {
  const meta = deriveBrandMeta(patch.brandName, patch.accentHex, patch.note);
  return {
    ...existing,
    brandName: meta.brand,
    brandShort: meta.brandShort,
    accentHex: meta.accentHex,
    matchKeywords: meta.matchKeywords,
    note: meta.note,
    cardNumber:
      patch.cardNumber !== undefined
        ? patch.cardNumber.trim() || undefined
        : existing.cardNumber,
    imageUri: patch.imageUri !== undefined ? patch.imageUri : existing.imageUri,
    imageMimeType:
      patch.imageMimeType !== undefined ? patch.imageMimeType : existing.imageMimeType,
    imageFileName:
      patch.imageFileName !== undefined ? patch.imageFileName : existing.imageFileName,
    updatedAtIso: new Date().toISOString(),
    isDemo: false,
  };
}

export async function removeLoyaltyCardWithAsset(
  cards: LoyaltyCard[],
  cardId: string
): Promise<LoyaltyCard[]> {
  const target = cards.find((c) => c.id === cardId);
  const next = cards.filter((c) => c.id !== cardId);
  await saveLoyaltyCards(next);
  if (target?.imageUri) {
    const stillReferenced = next.some((c) => c.imageUri === target.imageUri);
    if (!stillReferenced) {
      await deleteStoredLoyaltyImage(target.imageUri);
    }
  }
  return next;
}

export function findMatchingLoyaltyCardForStore(
  store: RetailStore | null,
  cards: LoyaltyCard[]
): LoyaltyCard | null {
  if (!store || cards.length === 0) return null;
  const target = normalizeMatchText(store.name);
  if (!target) return null;

  const matches: LoyaltyCard[] = [];
  for (const card of cards) {
    const keywordMatch = card.matchKeywords.some((kw) => {
      const cleanKw = normalizeMatchText(kw);
      return cleanKw.length > 0 && target.includes(cleanKw);
    });
    const brandToken = normalizeMatchText(card.brandName.replace(/\+/g, ""));
    const brandMatch = brandToken.length > 0 && target.includes(brandToken);
    if (keywordMatch || brandMatch) {
      matches.push(card);
    }
  }

  if (matches.length === 0) return null;
  // Prefer cards that have a real uploaded image (and non-demo cards)
  return (
    matches.find((c) => Boolean(c.imageUri) && !c.isDemo) ??
    matches.find((c) => !c.isDemo) ??
    matches[0]
  );
}

export function getStoresWithMatchingLoyaltyCards(
  stores: RetailStore[],
  cards: LoyaltyCard[]
): Array<{ store: RetailStore; card: LoyaltyCard }> {
  const realCards = cards.filter((c) => !c.isDemo);
  if (realCards.length === 0) return [];
  const result: Array<{ store: RetailStore; card: LoyaltyCard }> = [];
  for (const store of stores) {
    const card = findMatchingLoyaltyCardForStore(store, realCards);
    if (card) {
      result.push({ store, card });
    }
  }
  return result;
}

export async function loadSavingsStats(): Promise<SavingsStats> {
  try {
    const raw = await AsyncStorage.getItem(SAVINGS_STATS_KEY);
    if (!raw) return DEFAULT_SAVINGS_STATS;
    const parsed = JSON.parse(raw) as Partial<SavingsStats>;
    const merged: SavingsStats = { ...DEFAULT_SAVINGS_STATS, ...parsed };
    const isLegacyFakeSeed =
      merged.totalSavedHuf === 4500 &&
      merged.redemptionsCount === 2 &&
      (!Array.isArray(merged.recentRedemptions) ||
        merged.recentRedemptions.length === 0);
    if (isLegacyFakeSeed) {
      await saveSavingsStats(DEFAULT_SAVINGS_STATS);
      return DEFAULT_SAVINGS_STATS;
    }
    return merged;
  } catch {
    return DEFAULT_SAVINGS_STATS;
  }
}

export async function saveSavingsStats(stats: SavingsStats): Promise<void> {
  try {
    await AsyncStorage.setItem(SAVINGS_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

export function recordRedemptionLocally(
  stats: SavingsStats,
  input: {
    couponId: string;
    storeName: string;
    couponCode: string;
    savedHuf: number;
  }
): SavingsStats {
  const rec: RedemptionRecord = {
    id: `red-${Date.now()}`,
    couponId: input.couponId,
    storeName: input.storeName,
    couponCode: input.couponCode.toUpperCase(),
    savedHuf: Math.max(0, Math.round(input.savedHuf)),
    xpAwarded: 40,
    createdAtIso: new Date().toISOString(),
  };
  return {
    ...stats,
    totalSavedHuf: stats.totalSavedHuf + rec.savedHuf,
    xp: stats.xp + 40,
    redemptionsCount: stats.redemptionsCount + 1,
    recentRedemptions: [rec, ...stats.recentRedemptions].slice(0, 10),
  };
}

export function awardXpLocally(
  stats: SavingsStats,
  deltaXp: number,
  type: "vote" | "submission"
): SavingsStats {
  return {
    ...stats,
    xp: stats.xp + Math.max(0, deltaXp),
    votesCount: type === "vote" ? stats.votesCount + 1 : stats.votesCount,
    submissionsCount:
      type === "submission" ? stats.submissionsCount + 1 : stats.submissionsCount,
  };
}
