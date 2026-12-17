import {
  MallSummary,
  OnlineCategory,
  OnlineCoupon,
  RetailStore,
  SavingsStats,
} from "../types/coupon";
import { computeTrustScore, evaluateCouponStatus } from "./couponService";

const TIMEOUT_MS = 2500;

function cleanBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function testApiHealth(baseUrl: string): Promise<{
  ok: boolean;
  storesCount?: number;
  mallsCount?: number;
  onlineCouponsCount?: number;
  message: string;
}> {
  const base = cleanBaseUrl(baseUrl);
  if (!base) {
    return { ok: false, message: "Adj meg egy érvényes API címet (pl. http://...)" };
  }
  try {
    const res = await fetchWithTimeout(`${base}/health`);
    if (!res.ok) {
      return { ok: false, message: `HTTP hiba: ${res.status}` };
    }
    const data = (await res.json()) as {
      status?: string;
      stores_count?: number;
      malls_count?: number;
      online_coupons_count?: number;
    };
    return {
      ok: data.status === "ok",
      storesCount: data.stores_count,
      mallsCount: data.malls_count,
      onlineCouponsCount: data.online_coupons_count,
      message: `Elérhető ✓ (${data.stores_count ?? 0} bolt, ${data.online_coupons_count ?? 0} online kupon)`,
    };
  } catch {
    return {
      ok: false,
      message: "Backend nem elérhető — offline demo módban fut az app.",
    };
  }
}

interface ApiStoreCoupon {
  id: string;
  title: string;
  discount_badge: string;
  code: string;
  min_spend_huf: number;
  estimated_saving_huf?: number;
  expires_label: string;
  verified_label: string;
  barcode_digits: string;
  note: string;
}

interface ApiStore {
  id: string;
  name: string;
  brand_short: string;
  category: RetailStore["category"];
  mall_id?: string | null;
  mall_name: string;
  address: string;
  lat: number;
  lng: number;
  radius_meters: number;
  coupons: ApiStoreCoupon[];
}

export async function fetchNearbyFromApi(
  baseUrl: string,
  lat: number,
  lng: number,
  radiusMeters: number
): Promise<{ stores: RetailStore[]; mallSummary: MallSummary | null } | null> {
  const base = cleanBaseUrl(baseUrl);
  if (!base) return null;

  try {
    const url = `${base}/api/v1/stores/nearby?lat=${lat}&lng=${lng}&radius_m=${radiusMeters}&limit=18`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      mall_summary: {
        mall_id: string;
        mall_name: string;
        distance_meters: number;
        total_stores: number;
        stores_with_coupons: number;
        total_active_coupons: number;
        headline: string;
        top_stores: {
          store_id: string;
          store_name: string;
          coupon_count: number;
          top_badge: string;
        }[];
      } | null;
      stores: ApiStore[];
    };

    const stores: RetailStore[] = data.stores.map((s) => ({
      id: s.id,
      name: s.name,
      brandShort: s.brand_short,
      category: s.category,
      mallId: s.mall_id ?? undefined,
      mallName: s.mall_name,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      radiusMeters: s.radius_meters,
      coupons: (s.coupons || []).map((c) => ({
        id: c.id,
        title: c.title,
        discountBadge: c.discount_badge,
        code: c.code,
        minSpendHuf: c.min_spend_huf,
        estimatedSavingHuf: c.estimated_saving_huf,
        expiresLabel: c.expires_label,
        verifiedLabel: c.verified_label,
        barcodeDigits: c.barcode_digits,
        note: c.note,
      })),
    }));

    const mallSummary: MallSummary | null = data.mall_summary
      ? {
          mall: {
            id: data.mall_summary.mall_id,
            name: data.mall_summary.mall_name,
            city: "Budapest",
            lat,
            lng,
            radiusMeters: 300,
          },
          distanceMeters: data.mall_summary.distance_meters,
          totalStores: data.mall_summary.total_stores,
          storesWithCoupons: data.mall_summary.stores_with_coupons,
          totalActiveCoupons: data.mall_summary.total_active_coupons,
          headline: data.mall_summary.headline,
          topStores: data.mall_summary.top_stores.map((t) => ({
            storeId: t.store_id,
            storeName: t.store_name,
            couponCount: t.coupon_count,
            topBadge: t.top_badge,
          })),
        }
      : null;

    return { stores, mallSummary };
  } catch {
    return null;
  }
}

interface ApiOnlineCoupon {
  id: string;
  store_name: string;
  category: OnlineCategory;
  discount_label: string;
  title: string;
  code: string;
  min_spend_huf: number;
  estimated_saving_huf?: number;
  verified_at_iso: string;
  expires_at_iso: string;
  works_count: number;
  failed_count: number;
  status: OnlineCoupon["status"];
  affiliate_url: string;
}

function mapApiOnlineCoupon(c: ApiOnlineCoupon): OnlineCoupon {
  const mapped: OnlineCoupon = {
    id: c.id,
    storeName: c.store_name,
    category: c.category,
    discountLabel: c.discount_label,
    title: c.title,
    code: c.code,
    minSpendHuf: c.min_spend_huf,
    estimatedSavingHuf: c.estimated_saving_huf,
    verifiedAtIso: c.verified_at_iso,
    expiresAtIso: c.expires_at_iso,
    worksCount: c.works_count,
    failedCount: c.failed_count,
    status: c.status,
    affiliateUrl: c.affiliate_url,
  };
  return computeTrustScore(mapped) >= 0 ? evaluateCouponStatus(mapped) : mapped;
}

export async function fetchOnlineCouponsFromApi(
  baseUrl: string
): Promise<{ coupons: OnlineCoupon[]; syncedAtIso: string } | null> {
  const base = cleanBaseUrl(baseUrl);
  if (!base) return null;

  try {
    const res = await fetchWithTimeout(`${base}/api/v1/online-coupons`);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      synced_at_iso: string;
      coupons: ApiOnlineCoupon[];
    };
    return {
      syncedAtIso: data.synced_at_iso,
      coupons: data.coupons.map(mapApiOnlineCoupon),
    };
  } catch {
    return null;
  }
}

export async function postVoteToApi(
  baseUrl: string,
  couponId: string,
  worked: boolean,
  deviceId: string
): Promise<OnlineCoupon | null> {
  const base = cleanBaseUrl(baseUrl);
  if (!base) return null;

  try {
    const res = await fetchWithTimeout(
      `${base}/api/v1/online-coupons/${encodeURIComponent(couponId)}/vote`,
      {
        method: "POST",
        headers: deviceId ? { "X-Device-Id": deviceId } : undefined,
        body: JSON.stringify({ worked, device_id: deviceId }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { coupon: ApiOnlineCoupon };
    return mapApiOnlineCoupon(data.coupon);
  } catch {
    return null;
  }
}

export async function postCouponToApi(
  baseUrl: string,
  payload: {
    storeName: string;
    category: OnlineCategory;
    discountLabel: string;
    title: string;
    code: string;
    minSpendHuf: number;
    deviceId: string;
  }
): Promise<OnlineCoupon | null> {
  const base = cleanBaseUrl(baseUrl);
  if (!base) return null;

  try {
    const res = await fetchWithTimeout(`${base}/api/v1/online-coupons`, {
      method: "POST",
      headers: payload.deviceId ? { "X-Device-Id": payload.deviceId } : undefined,
      body: JSON.stringify({
        store_name: payload.storeName,
        category: payload.category,
        discount_label: payload.discountLabel,
        title: payload.title,
        code: payload.code,
        min_spend_huf: payload.minSpendHuf,
        device_id: payload.deviceId,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { coupon: ApiOnlineCoupon };
    return mapApiOnlineCoupon(data.coupon);
  } catch {
    return null;
  }
}

export async function postRedemptionToApi(
  baseUrl: string,
  payload: {
    deviceId: string;
    couponId: string;
    storeName: string;
    couponCode: string;
    savedHuf: number;
  }
): Promise<SavingsStats | null> {
  const base = cleanBaseUrl(baseUrl);
  if (!base) return null;

  try {
    const res = await fetchWithTimeout(`${base}/api/v1/redemptions`, {
      method: "POST",
      headers: payload.deviceId ? { "X-Device-Id": payload.deviceId } : undefined,
      body: JSON.stringify({
        device_id: payload.deviceId,
        coupon_id: payload.couponId,
        store_name: payload.storeName,
        coupon_code: payload.couponCode,
        saved_huf: payload.savedHuf,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      stats: {
        device_id: string;
        total_saved_huf: number;
        xp: number;
        redemptions_count: number;
        votes_count: number;
        submissions_count: number;
        recent_redemptions: Array<{
          id: number;
          coupon_id: string;
          store_name: string;
          coupon_code: string;
          saved_huf: number;
          xp_awarded: number;
          created_at_iso: string;
        }>;
      };
    };
    return {
      deviceId: data.stats.device_id,
      totalSavedHuf: data.stats.total_saved_huf,
      xp: data.stats.xp,
      redemptionsCount: data.stats.redemptions_count,
      votesCount: data.stats.votes_count,
      submissionsCount: data.stats.submissions_count,
      recentRedemptions: (data.stats.recent_redemptions || []).map((r) => ({
        id: String(r.id),
        couponId: r.coupon_id,
        storeName: r.store_name,
        couponCode: r.coupon_code,
        savedHuf: r.saved_huf,
        xpAwarded: r.xp_awarded,
        createdAtIso: r.created_at_iso,
      })),
    };
  } catch {
    return null;
  }
}
