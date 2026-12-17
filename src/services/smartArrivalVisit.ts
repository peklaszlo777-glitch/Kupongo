import type {
  LoyaltyCard,
  RadarSettings,
  RetailStore,
  SmartArrivalVisitState,
} from "../types/coupon";

export const SMART_ARRIVAL_MIN_SAMPLE_SPACING_MS = 3_500;
export const SMART_ARRIVAL_MIN_CONFIRM_SPAN_MS = 60_000;
export const SMART_ARRIVAL_REARM_DISTANCE_METERS = 45;

export type SmartArrivalPolicy = Pick<
  RadarSettings,
  | "smartArrivalCoreRadiusMeters"
  | "smartArrivalMaxAccuracyMeters"
  | "smartArrivalMinConfirmations"
> & {
  dwellSeconds?: number;
};

export function resolveSmartArrivalDwellMs(settings: SmartArrivalPolicy): number {
  if (
    typeof settings.dwellSeconds === "number" &&
    Number.isFinite(settings.dwellSeconds)
  ) {
    const clampedSec = Math.max(30, Math.min(300, Math.round(settings.dwellSeconds)));
    return clampedSec * 1000;
  }
  return SMART_ARRIVAL_MIN_CONFIRM_SPAN_MS;
}

export function distanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const radius = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function makeInitialVisit(storeId: string, timestamp: number): SmartArrivalVisitState {
  return {
    storeId,
    status: "outside",
    consecutiveInsideCount: 0,
    consecutiveOutsideCount: 0,
    firstInsideAtMs: null,
    lastEligibleSampleAtMs: null,
    smoothedDistanceMeters: null,
    lastRawDistanceMeters: null,
    lastAccuracyMeters: null,
    lastSeenAtMs: timestamp,
    lastNotifiedAtMs: null,
    lastNotifiedCardId: null,
  };
}

export function advanceSmartArrivalVisit(
  previous: SmartArrivalVisitState | undefined,
  store: RetailStore,
  card: LoyaltyCard,
  lat: number,
  lng: number,
  accuracyMeters: number | null,
  timestamp: number,
  settings: SmartArrivalPolicy
): { visit: SmartArrivalVisitState; shouldNotify: boolean } {
  const prior = {
    ...(previous ?? makeInitialVisit(store.id, timestamp)),
    storeLat: store.lat,
    storeLng: store.lng,
  };
  const rawDistance = distanceMeters(lat, lng, store.lat, store.lng);
  const accurate =
    accuracyMeters !== null &&
    Number.isFinite(accuracyMeters) &&
    accuracyMeters <= settings.smartArrivalMaxAccuracyMeters;
  const spaced =
    prior.lastEligibleSampleAtMs == null ||
    timestamp - prior.lastEligibleSampleAtMs >= SMART_ARRIVAL_MIN_SAMPLE_SPACING_MS;
  const smoothedDistance =
    prior.smoothedDistanceMeters === null
      ? rawDistance
      : Math.round(prior.smoothedDistanceMeters * 0.35 + rawDistance * 0.65);
  const coreRadius = Math.max(5, Math.min(35, settings.smartArrivalCoreRadiusMeters));
  const minDwellMs = resolveSmartArrivalDwellMs(settings);
  const alreadyNotifiedThisVisit =
    prior.status !== "outside" && prior.lastNotifiedCardId === card.id;

  if (!accurate) {
    // Preserve dwell progress through brief indoor GPS accuracy dips while still near the store.
    const stillNearStore = rawDistance <= SMART_ARRIVAL_REARM_DISTANCE_METERS;
    return {
      shouldNotify: false,
      visit: {
        ...prior,
        status:
          alreadyNotifiedThisVisit
            ? "notified"
            : stillNearStore
              ? "approaching"
              : prior.status,
        consecutiveInsideCount: stillNearStore ? prior.consecutiveInsideCount : 0,
        firstInsideAtMs: stillNearStore ? prior.firstInsideAtMs ?? null : null,
        consecutiveOutsideCount: 0,
        smoothedDistanceMeters: smoothedDistance,
        lastRawDistanceMeters: rawDistance,
        lastAccuracyMeters: accuracyMeters,
        lastSeenAtMs: timestamp,
        lastEligibleSampleAtMs: spaced ? timestamp : prior.lastEligibleSampleAtMs,
      },
    };
  }

  // Subtract the device's reported uncertainty. A reading at 45 m with ±15 m
  // accuracy does not prove the user has left the 45 m rearm boundary.
  if (
    accuracyMeters !== null &&
    rawDistance - accuracyMeters >= SMART_ARRIVAL_REARM_DISTANCE_METERS
  ) {
    const outsideCount = spaced
      ? prior.consecutiveOutsideCount + 1
      : prior.consecutiveOutsideCount;
    const rearmed = outsideCount >= 2;
    return {
      shouldNotify: false,
      visit: {
        ...prior,
        status: rearmed
          ? "outside"
          : alreadyNotifiedThisVisit
            ? "notified"
            : "approaching",
        consecutiveInsideCount: rearmed ? 0 : prior.consecutiveInsideCount,
        consecutiveOutsideCount: outsideCount,
        firstInsideAtMs: rearmed ? null : prior.firstInsideAtMs ?? null,
        smoothedDistanceMeters: rearmed ? rawDistance : smoothedDistance,
        lastRawDistanceMeters: rawDistance,
        lastAccuracyMeters: accuracyMeters,
        lastSeenAtMs: timestamp,
        lastEligibleSampleAtMs: spaced ? timestamp : prior.lastEligibleSampleAtMs,
        lastNotifiedCardId: rearmed ? null : prior.lastNotifiedCardId,
      },
    };
  }

  if (rawDistance > coreRadius || smoothedDistance > coreRadius) {
    return {
      shouldNotify: false,
      visit: {
        ...prior,
        status: alreadyNotifiedThisVisit ? "notified" : "approaching",
        consecutiveInsideCount: 0,
        consecutiveOutsideCount: 0,
        firstInsideAtMs: null,
        smoothedDistanceMeters: smoothedDistance,
        lastRawDistanceMeters: rawDistance,
        lastAccuracyMeters: accuracyMeters,
        lastSeenAtMs: timestamp,
        lastEligibleSampleAtMs: spaced ? timestamp : prior.lastEligibleSampleAtMs,
      },
    };
  }

  const firstInsideAtMs = prior.firstInsideAtMs ?? timestamp;
  const insideCount = spaced
    ? prior.consecutiveInsideCount + 1
    : prior.consecutiveInsideCount;
  const confirmed =
    !alreadyNotifiedThisVisit &&
    insideCount >= Math.max(2, settings.smartArrivalMinConfirmations) &&
    timestamp - firstInsideAtMs >= minDwellMs;

  return {
    shouldNotify: confirmed,
    visit: {
      ...prior,
      status: confirmed || alreadyNotifiedThisVisit ? "notified" : "approaching",
      consecutiveInsideCount: insideCount,
      consecutiveOutsideCount: 0,
      firstInsideAtMs,
      smoothedDistanceMeters: smoothedDistance,
      lastRawDistanceMeters: rawDistance,
      lastAccuracyMeters: accuracyMeters,
      lastSeenAtMs: timestamp,
      lastEligibleSampleAtMs: spaced ? timestamp : prior.lastEligibleSampleAtMs,
      lastNotifiedAtMs: confirmed ? timestamp : prior.lastNotifiedAtMs,
      lastNotifiedCardId: confirmed ? card.id : prior.lastNotifiedCardId,
    },
  };
}

export function advanceInactiveNotifiedVisit(
  previous: SmartArrivalVisitState,
  lat: number,
  lng: number,
  accuracyMeters: number | null,
  timestamp: number,
  maxAccuracyMeters: number
): SmartArrivalVisitState {
  if (
    typeof previous.storeLat !== "number" ||
    typeof previous.storeLng !== "number"
  ) {
    return previous;
  }

  const rawDistance = distanceMeters(lat, lng, previous.storeLat, previous.storeLng);
  const accurate =
    accuracyMeters !== null &&
    Number.isFinite(accuracyMeters) &&
    accuracyMeters <= maxAccuracyMeters;
  const spaced =
    previous.lastEligibleSampleAtMs == null ||
    timestamp - previous.lastEligibleSampleAtMs >= SMART_ARRIVAL_MIN_SAMPLE_SPACING_MS;
  const smoothedDistance =
    previous.smoothedDistanceMeters === null
      ? rawDistance
      : Math.round(previous.smoothedDistanceMeters * 0.35 + rawDistance * 0.65);
  const confidentlyOutside =
    accurate &&
    accuracyMeters !== null &&
    rawDistance - accuracyMeters >= SMART_ARRIVAL_REARM_DISTANCE_METERS;

  if (!confidentlyOutside) {
    return {
      ...previous,
      status: "notified",
      consecutiveOutsideCount: 0,
      smoothedDistanceMeters: smoothedDistance,
      lastRawDistanceMeters: rawDistance,
      lastAccuracyMeters: accuracyMeters,
      lastSeenAtMs: timestamp,
      lastEligibleSampleAtMs: spaced ? timestamp : previous.lastEligibleSampleAtMs,
    };
  }

  const outsideCount = spaced
    ? previous.consecutiveOutsideCount + 1
    : previous.consecutiveOutsideCount;
  const rearmed = outsideCount >= 2;
  return {
    ...previous,
    status: rearmed ? "outside" : "notified",
    consecutiveInsideCount: rearmed ? 0 : previous.consecutiveInsideCount,
    consecutiveOutsideCount: outsideCount,
    firstInsideAtMs: rearmed ? null : previous.firstInsideAtMs ?? null,
    smoothedDistanceMeters: rearmed ? rawDistance : smoothedDistance,
    lastRawDistanceMeters: rawDistance,
    lastAccuracyMeters: accuracyMeters,
    lastSeenAtMs: timestamp,
    lastEligibleSampleAtMs: spaced ? timestamp : previous.lastEligibleSampleAtMs,
    lastNotifiedCardId: rearmed ? null : previous.lastNotifiedCardId,
  };
}
