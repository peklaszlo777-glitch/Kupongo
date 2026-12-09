import AsyncStorage from "@react-native-async-storage/async-storage";

import { OnlineCategory, OnlineCoupon, RadarSettings } from "../types/coupon";
import { DEFAULT_RADAR_SETTINGS } from "./geofenceService";

const SAVED_IDS_KEY = "kupongo.saved.online.ids.v1";
const SETTINGS_KEY = "kupongo.radar.settings.v1";
const CUSTOM_COUPONS_KEY = "kupongo.custom.online.coupons.v1";

export function computeTrustScore(coupon: OnlineCoupon): number {
  const total = coupon.worksCount + coupon.failedCount;
  if (total <= 0) return 100;
  return Math.round((coupon.worksCount / total) * 100);
}

export function evaluateCouponStatus(coupon: OnlineCoupon): OnlineCoupon {
  const nowMs = Date.now();
  const expMs = Date.parse(coupon.expiresAtIso);
  if (!Number.isNaN(expMs) && expMs < nowMs) {
    return { ...coupon, status: "expired" };
  }
  const trust = computeTrustScore(coupon);
  return {
    ...coupon,
    status: trust < 75 ? "warning" : "verified",
  };
}

export function voteOnCoupon(
  coupons: OnlineCoupon[],
  couponId: string,
  worked: boolean
): OnlineCoupon[] {
  return coupons.map((c) => {
    if (c.id !== couponId) return c;
    const updated: OnlineCoupon = {
      ...c,
      worksCount: worked ? c.worksCount + 1 : c.worksCount,
      failedCount: worked ? c.failedCount : c.failedCount + 1,
      verifiedAtIso: new Date().toISOString(),
    };
    return evaluateCouponStatus(updated);
  });
}

// Folyamatos online frissítés szimulátor / magyar affiliate API hook pont (Dognet / Awin / CJ)
export async function refreshVerifiedOnlineCoupons(
  current: OnlineCoupon[]
): Promise<{ coupons: OnlineCoupon[]; syncedAtIso: string }> {
  const nowIso = new Date().toISOString();
  const refreshed = current.map((item) => evaluateCouponStatus({ ...item, verifiedAtIso: nowIso }));
  return {
    coupons: refreshed,
    syncedAtIso: nowIso,
  };
}

export function createUserSubmittedCoupon(input: {
  storeName: string;
  category: OnlineCategory;
  discountLabel: string;
  title: string;
  code: string;
  minSpendHuf: number;
}): OnlineCoupon {
  const now = Date.now();
  return {
    id: `custom-${now}`,
    storeName: input.storeName.trim(),
    category: input.category,
    discountLabel: input.discountLabel.trim() || "KUPON",
    title: input.title.trim(),
    code: input.code.trim().toUpperCase(),
    minSpendHuf: Math.max(0, input.minSpendHuf || 0),
    verifiedAtIso: new Date(now).toISOString(),
    expiresAtIso: new Date(now + 14 * 86_400_000).toISOString(),
    worksCount: 1,
    failedCount: 0,
    status: "verified",
    affiliateUrl: "https://www.google.hu",
  };
}

export function formatRelativeMinutes(iso: string): string {
  const diffMin = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (diffMin <= 1) return "Épp most ellenőrizve";
  if (diffMin < 60) return `${diffMin} perce ellenőrizve`;
  const hrs = Math.round(diffMin / 60);
  return `${hrs} órája ellenőrizve`;
}

export function formatExpiryDays(iso: string): string {
  const diffDays = Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000);
  if (diffDays <= 0) return "Lejárt";
  if (diffDays === 1) return "Holnap lejár";
  return `${diffDays} napig érvényes`;
}

export async function loadSavedCouponIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_IDS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export async function saveSavedCouponIds(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(SAVED_IDS_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

export async function loadRadarSettings(): Promise<RadarSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_RADAR_SETTINGS;
    return { ...DEFAULT_RADAR_SETTINGS, ...(JSON.parse(raw) as Partial<RadarSettings>) };
  } catch {
    return DEFAULT_RADAR_SETTINGS;
  }
}

export async function saveRadarSettings(settings: RadarSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export async function loadCustomCoupons(): Promise<OnlineCoupon[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_COUPONS_KEY);
    return raw ? (JSON.parse(raw) as OnlineCoupon[]) : [];
  } catch {
    return [];
  }
}

export async function saveCustomCoupons(coupons: OnlineCoupon[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CUSTOM_COUPONS_KEY, JSON.stringify(coupons));
  } catch {
    // ignore
  }
}
