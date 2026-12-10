import AsyncStorage from "@react-native-async-storage/async-storage";

import { INITIAL_LOYALTY_CARDS, LOYALTY_BRAND_PRESETS } from "../data/malls";
import {
  LoyaltyCard,
  RedemptionRecord,
  RetailStore,
  SavingsStats,
  ViceRank,
} from "../types/coupon";

const LOYALTY_CARDS_KEY = "kupongo.loyalty.cards.v1";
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

export interface BarcodeSegment {
  dark: boolean;
  width: number;
}

const DIGIT_PATTERNS = [
  [3, 2, 1, 1],
  [2, 2, 2, 1],
  [2, 1, 2, 2],
  [1, 4, 1, 1],
  [1, 1, 3, 2],
  [1, 2, 3, 1],
  [1, 1, 1, 4],
  [1, 3, 1, 2],
  [1, 2, 1, 3],
  [3, 1, 1, 2],
];

export function encodeBarcodeBars(digits: string): BarcodeSegment[] {
  const clean = (digits || "5990001204882").trim();
  const segments: BarcodeSegment[] = [
    // Left guard: 1-0-1
    { dark: true, width: 2 },
    { dark: false, width: 2 },
    { dark: true, width: 2 },
  ];

  const chars = clean.split("");
  const mid = Math.floor(chars.length / 2);

  chars.forEach((ch, idx) => {
    if (idx === mid && chars.length >= 6) {
      // Center guard: 0-1-0-1-0
      segments.push(
        { dark: false, width: 2 },
        { dark: true, width: 2 },
        { dark: false, width: 2 },
        { dark: true, width: 2 },
        { dark: false, width: 2 }
      );
    }
    const code = ch.charCodeAt(0);
    const val = ch >= "0" && ch <= "9" ? Number(ch) : code % 10;
    const pat = DIGIT_PATTERNS[val] ?? DIGIT_PATTERNS[0];
    pat.forEach((w, pIdx) => {
      segments.push({
        dark: pIdx % 2 === 0,
        width: w * 1.6,
      });
    });
  });

  // Right guard: 1-0-1
  segments.push(
    { dark: true, width: 2 },
    { dark: false, width: 2 },
    { dark: true, width: 2 }
  );

  return segments;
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

export async function loadLoyaltyCards(): Promise<LoyaltyCard[]> {
  try {
    const raw = await AsyncStorage.getItem(LOYALTY_CARDS_KEY);
    if (!raw) return INITIAL_LOYALTY_CARDS;
    const parsed = JSON.parse(raw) as LoyaltyCard[];
    return Array.isArray(parsed) ? parsed : INITIAL_LOYALTY_CARDS;
  } catch {
    return INITIAL_LOYALTY_CARDS;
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
  brandName: string;
  cardNumber: string;
  accentHex?: string;
  note?: string;
}): LoyaltyCard {
  const brand = input.brandName.trim();
  const preset = LOYALTY_BRAND_PRESETS.find(
    (p) => p.brandName.toLowerCase() === brand.toLowerCase()
  );
  const words = brand.split(/\s+/).filter(Boolean);
  const derivedShort =
    preset?.brandShort ??
    (words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : brand.slice(0, 2).toUpperCase());

  return {
    id: `lc-${Date.now()}`,
    brandName: brand,
    brandShort: derivedShort,
    cardNumber: input.cardNumber.trim(),
    accentHex: input.accentHex || preset?.accentHex || "#46BFA8",
    matchKeywords: preset?.matchKeywords ?? [brand.toLowerCase()],
    note: input.note?.trim() || preset?.defaultNote || "Mutasd fel a pénztárnál!",
    createdAtIso: new Date().toISOString(),
  };
}

export function findMatchingLoyaltyCardForStore(
  store: RetailStore | null,
  cards: LoyaltyCard[]
): LoyaltyCard | null {
  if (!store || cards.length === 0) return null;
  const target = store.name.toLowerCase();
  for (const card of cards) {
    if (card.matchKeywords.some((kw) => target.includes(kw.toLowerCase()))) {
      return card;
    }
    const brandToken = card.brandName.replace("+", "").trim().toLowerCase();
    if (brandToken && target.includes(brandToken)) {
      return card;
    }
  }
  return null;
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
