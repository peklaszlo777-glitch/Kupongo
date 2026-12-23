export type StoreCategory =
  | "Drogéria & Szépség"
  | "Elektronika"
  | "Divat"
  | "Étel & Kávé"
  | "Sport"
  | "Könyv & Ajándék"
  | "Szupermarket"
  | "Étterem & Kávé"
  | "Gyógyszertár"
  | "Üzemanyag"
  | "Sport & Otthon"
  | "Üzlet";

export type OnlineCategory =
  | "Elektronika"
  | "Szépség & Drogéria"
  | "Divat"
  | "Étel & Kiszállítás"
  | "Sport & Otthon"
  | "Utazás";

export type CouponRedemptionType = "code" | "app_redirect";

export type StoreOfferKind = "coupon" | "loyalty_app";

export interface StoreCoupon {
  id: string;
  title: string;
  discountBadge: string;
  code: string;
  minSpendHuf: number;
  estimatedSavingHuf?: number;
  expiresLabel: string;
  verifiedLabel: string;
  barcodeDigits: string;
  note: string;
  offerKind?: StoreOfferKind;
  redemptionType?: CouponRedemptionType;
  appName?: string;
  officialUrl?: string;
  playStoreUrl?: string;
  appStoreUrl?: string;
}

export interface RetailStore {
  id: string;
  name: string;
  brandShort: string;
  category: StoreCategory;
  mallId?: string;
  mallName: string;
  address: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  coupons: StoreCoupon[];
}

export interface StoreProximityResult {
  store: RetailStore;
  distanceMeters: number;
  insideZone: boolean;
  hasCoupons: boolean;
}

export interface GeofenceAlertEvent {
  id: string;
  storeId: string;
  storeName: string;
  hasCoupons: boolean;
  couponCount: number;
  headline: string;
  subline: string;
  timestampIso: string;
  loyaltyCardId?: string;
  alertKind?: "coupon" | "smart_arrival";
}

export interface MallZone {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  radiusMeters: number;
}

export interface MallSummaryTopStore {
  storeId: string;
  storeName: string;
  couponCount: number;
  topBadge: string;
}

export interface MallSummary {
  mall: MallZone;
  distanceMeters: number;
  totalStores: number;
  storesWithCoupons: number;
  totalActiveCoupons: number;
  headline: string;
  topStores: MallSummaryTopStore[];
}

export interface LoyaltyCard {
  id: string;
  brandName: string;
  brandShort: string;
  /** Legacy numeric reference if migrated from earlier versions; not rendered as generated bars */
  cardNumber?: string;
  /** Unmodified original photo or screenshot URI / local persistent storage reference */
  imageUri?: string;
  imageMimeType?: string;
  imageFileName?: string;
  accentHex: string;
  matchKeywords: string[];
  note: string;
  createdAtIso: string;
  updatedAtIso?: string;
  isDemo?: boolean;
}

export interface RedemptionRecord {
  id: string;
  couponId: string;
  storeName: string;
  couponCode: string;
  savedHuf: number;
  xpAwarded: number;
  createdAtIso: string;
}

export interface ViceRank {
  level: number;
  title: string;
  nextLevelXp: number;
  progressPct: number;
}

export interface SavingsStats {
  deviceId: string;
  totalSavedHuf: number;
  xp: number;
  redemptionsCount: number;
  votesCount: number;
  submissionsCount: number;
  recentRedemptions: RedemptionRecord[];
}

export type CouponVerificationStatus = "verified" | "warning" | "expired";

export interface OnlineCoupon {
  id: string;
  storeName: string;
  category: OnlineCategory;
  discountLabel: string;
  title: string;
  code: string;
  minSpendHuf: number;
  estimatedSavingHuf?: number;
  verifiedAtIso: string;
  expiresAtIso: string;
  worksCount: number;
  failedCount: number;
  status: CouponVerificationStatus;
  affiliateUrl: string;
  sourceLabel?: string;
}

export type SmartArrivalVisitStatus = "outside" | "approaching" | "notified";

export interface SmartArrivalVisitState {
  storeId: string;
  storeLat?: number;
  storeLng?: number;
  status: SmartArrivalVisitStatus;
  consecutiveInsideCount: number;
  consecutiveOutsideCount: number;
  firstInsideAtMs?: number | null;
  lastEligibleSampleAtMs?: number | null;
  smoothedDistanceMeters: number | null;
  lastRawDistanceMeters: number | null;
  lastAccuracyMeters: number | null;
  lastSeenAtMs: number;
  lastNotifiedAtMs: number | null;
  lastNotifiedCardId: string | null;
}

export interface SmartArrivalTelemetry {
  nearestStoreName: string | null;
  nearestCardBrand: string | null;
  rawDistanceMeters: number | null;
  smoothedDistanceMeters: number | null;
  accuracyMeters: number | null;
  status: SmartArrivalVisitStatus | "idle" | "low_accuracy";
  consecutiveHits: number;
  requiredHits: number;
  updatedAtIso: string | null;
}

export interface RadarSettings {
  radiusMeters: number;
  dwellSeconds: number;
  notifyWhenNoCoupon: boolean;
  backgroundAlertsEnabled: boolean;
  smartArrivalEnabled: boolean;
  smartArrivalCoreRadiusMeters: number;
  smartArrivalMaxAccuracyMeters: number;
  smartArrivalMinConfirmations: number;
  minTrustPercent: number;
  cooldownHours: number;
  mallSummaryEnabled: boolean;
  apiBaseUrl: string;
}
