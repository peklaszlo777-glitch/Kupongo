import AsyncStorage from "@react-native-async-storage/async-storage";

import { OnlineCategory, OnlineCoupon, RadarSettings } from "../types/coupon";
import { DEFAULT_RADAR_SETTINGS } from "./geofenceService";

const SAVED_IDS_KEY = "kupongo.saved.online.ids.v1";
const SETTINGS_KEY = "kupongo.radar.settings.v1";
const CUSTOM_COUPONS_KEY = "kupongo.custom.online.coupons.v1";

export function getCouponVoteCount(coupon: Pick<OnlineCoupon, "worksCount" | "failedCount">): number {
  return Math.max(0, coupon.worksCount || 0) + Math.max(0, coupon.failedCount || 0);
}

export function computeTrustScore(coupon: OnlineCoupon): number {
  const total = getCouponVoteCount(coupon);
  if (total <= 0) return 100;
  return Math.round((Math.max(0, coupon.worksCount || 0) / total) * 100);
}

export function formatCouponTrustBadge(coupon: OnlineCoupon): string {
  if (coupon.status === "expired") return "Lejárt";
  const total = getCouponVoteCount(coupon);
  if (total <= 0) {
    return coupon.sourceLabel
      ? `Ellenőrizve · ${coupon.sourceLabel}`
      : "Forrás ellenőrizve";
  }
  const trust = computeTrustScore(coupon);
  return coupon.status === "warning"
    ? `Ellenőrizendő · ${trust}% (${total})`
    : `Ellenőrzött · ${trust}% (${total})`;
}

export function evaluateCouponStatus(coupon: OnlineCoupon): OnlineCoupon {
  const nowMs = Date.now();
  const expMs = Date.parse(coupon.expiresAtIso);
  if (!Number.isNaN(expMs) && expMs < nowMs) {
    return { ...coupon, status: "expired" };
  }
  const total = getCouponVoteCount(coupon);
  if (total <= 0) {
    return { ...coupon, status: "verified" };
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

const DEFAULT_COUPONS_FEED_URL =
  "https://peklaszlo777-glitch.github.io/Kupongo/coupons-feed.json";

function getFeedCandidateUrls(): string[] {
  const urls: string[] = [];
  if (typeof window !== "undefined" && window.location?.origin) {
    const path = window.location.pathname || "/";
    const base = path.startsWith("/Kupongo") ? "/Kupongo" : "";
    urls.push(`${window.location.origin}${base}/coupons-feed.json`);
  }
  if (!urls.includes(DEFAULT_COUPONS_FEED_URL)) {
    urls.push(DEFAULT_COUPONS_FEED_URL);
  }
  return urls;
}

function isValidFeedCoupon(raw: unknown): raw is OnlineCoupon {
  if (!raw || typeof raw !== "object") return false;
  const item = raw as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.storeName === "string" &&
    typeof item.code === "string" &&
    item.code.trim().length > 0 &&
    typeof item.discountLabel === "string"
  );
}

export function mergeRemoteCouponWithLocalVotes(
  remote: OnlineCoupon,
  prev?: OnlineCoupon
): OnlineCoupon {
  const sameCode =
    Boolean(prev) &&
    prev!.code.trim().toUpperCase() === remote.code.trim().toUpperCase();
  const merged: OnlineCoupon = {
    ...remote,
    worksCount: sameCode
      ? Math.max(remote.worksCount ?? 0, prev!.worksCount ?? 0)
      : remote.worksCount ?? 0,
    failedCount: sameCode
      ? Math.max(remote.failedCount ?? 0, prev!.failedCount ?? 0)
      : remote.failedCount ?? 0,
  };
  return evaluateCouponStatus(merged);
}

// Napi automatikusan frissülő magyar kupon feed szinkron (GitHub Pages JSON + offline tartalék)
export async function refreshVerifiedOnlineCoupons(
  current: OnlineCoupon[]
): Promise<{ coupons: OnlineCoupon[]; syncedAtIso: string }> {
  const customCoupons = current.filter((c) => c.id.startsWith("custom-"));
  const currentMap = new Map(current.map((c) => [c.id, c]));

  for (const baseUrl of getFeedCandidateUrls()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      const sep = baseUrl.includes("?") ? "&" : "?";
      const res = await fetch(`${baseUrl}${sep}t=${Date.now()}`, {
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        syncedAtIso?: string;
        coupons?: unknown[];
      };
      if (!Array.isArray(json.coupons) || json.coupons.length === 0) continue;

      const remoteList = json.coupons
        .filter(isValidFeedCoupon)
        .map((remote) =>
          mergeRemoteCouponWithLocalVotes(remote, currentMap.get(remote.id))
        )
        .filter((c) => c.status === "verified");

      if (remoteList.length > 0) {
        return {
          coupons: [
            ...customCoupons
              .map(evaluateCouponStatus)
              .filter((c) => c.status !== "expired"),
            ...remoteList,
          ],
          syncedAtIso: json.syncedAtIso || new Date().toISOString(),
        };
      }
    } catch {
      // következő végpont vagy offline tartalék
    } finally {
      clearTimeout(timer);
    }
  }

  const nowIso = new Date().toISOString();
  const refreshed = current
    .map((item) => evaluateCouponStatus({ ...item, verifiedAtIso: nowIso }))
    .filter((c) => c.status === "verified" || (c.id.startsWith("custom-") && c.status !== "expired"));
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
    const stored = JSON.parse(raw) as Partial<RadarSettings>;
    const usedLegacyStrictDefaults =
      (stored.smartArrivalCoreRadiusMeters === 10 &&
        stored.smartArrivalMaxAccuracyMeters === 15 &&
        stored.smartArrivalMinConfirmations === 3) ||
      (stored.smartArrivalCoreRadiusMeters === 18 &&
        stored.smartArrivalMaxAccuracyMeters === 25 &&
        stored.smartArrivalMinConfirmations === 3);
    const rawDwell =
      typeof stored.dwellSeconds === "number" && Number.isFinite(stored.dwellSeconds)
        ? Math.max(30, Math.min(300, Math.round(stored.dwellSeconds)))
        : DEFAULT_RADAR_SETTINGS.dwellSeconds;
    const merged = {
      ...DEFAULT_RADAR_SETTINGS,
      ...stored,
      dwellSeconds: rawDwell,
      ...(usedLegacyStrictDefaults
        ? {
            smartArrivalCoreRadiusMeters: 25,
            smartArrivalMaxAccuracyMeters: 35,
            smartArrivalMinConfirmations: 2,
          }
        : {}),
    };
    if (usedLegacyStrictDefaults) {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(merged)).catch(() => {});
    }
    return merged;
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
