export const DEFAULT_NOTIFICATION_DWELL_SECONDS = 60;
export const MIN_NOTIFICATION_DWELL_SECONDS = 30;
export const MAX_NOTIFICATION_DWELL_SECONDS = 300;
export const GEOFENCE_EXIT_GRACE_METERS = 25;

export interface PendingGeofenceDwell {
  storeId: string;
  storeName: string;
  storeLat: number;
  storeLng: number;
  radiusMeters: number;
  enteredAtMs: number;
  fireAtMs: number;
  notificationId: string;
  previousCooldownMs: number | null;
}

export type PendingGeofenceDwellMap = Record<string, PendingGeofenceDwell>;

export function clampDwellSeconds(seconds?: number | null): number {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) {
    return DEFAULT_NOTIFICATION_DWELL_SECONDS;
  }
  return Math.max(
    MIN_NOTIFICATION_DWELL_SECONDS,
    Math.min(MAX_NOTIFICATION_DWELL_SECONDS, Math.round(seconds))
  );
}

export function pruneExpiredPendingDwells(
  map: PendingGeofenceDwellMap,
  nowMs: number
): PendingGeofenceDwellMap {
  const next: PendingGeofenceDwellMap = {};
  for (const [storeId, entry] of Object.entries(map)) {
    if (entry && typeof entry.fireAtMs === "number" && entry.fireAtMs > nowMs) {
      next[storeId] = entry;
    }
  }
  return next;
}

export function hasActivePendingDwell(
  map: PendingGeofenceDwellMap,
  storeId: string,
  nowMs: number
): boolean {
  const entry = map[storeId];
  return Boolean(entry && entry.fireAtMs > nowMs);
}

export function registerPendingDwell(
  map: PendingGeofenceDwellMap,
  dwell: PendingGeofenceDwell,
  nowMs: number = dwell.enteredAtMs
): PendingGeofenceDwellMap {
  const cleaned = pruneExpiredPendingDwells(map, nowMs);
  return {
    ...cleaned,
    [dwell.storeId]: dwell,
  };
}

export function handleGeofenceExitForDwell(
  map: PendingGeofenceDwellMap,
  storeId: string,
  nowMs: number
): {
  nextMap: PendingGeofenceDwellMap;
  cancelNotificationId: string | null;
  restoreCooldownMs: number | null | undefined;
} {
  const entry = map[storeId];
  const nextMap = pruneExpiredPendingDwells(map, nowMs);
  delete nextMap[storeId];

  if (!entry) {
    return {
      nextMap,
      cancelNotificationId: null,
      restoreCooldownMs: undefined,
    };
  }

  // Left the store zone before completing the minimum dwell time (pass-by).
  if (nowMs < entry.fireAtMs) {
    return {
      nextMap,
      cancelNotificationId: entry.notificationId,
      restoreCooldownMs: entry.previousCooldownMs,
    };
  }

  // Already dwelled for at least the required time; notification has fired.
  return {
    nextMap,
    cancelNotificationId: null,
    restoreCooldownMs: undefined,
  };
}

export function reconcilePendingDwellsWithPosition(
  map: PendingGeofenceDwellMap,
  userLat: number,
  userLng: number,
  nowMs: number,
  distanceFn: (lat1: number, lng1: number, lat2: number, lng2: number) => number
): {
  nextMap: PendingGeofenceDwellMap;
  cancelled: Array<{
    storeId: string;
    notificationId: string;
    restoreCooldownMs: number | null;
  }>;
} {
  const nextMap: PendingGeofenceDwellMap = {};
  const cancelled: Array<{
    storeId: string;
    notificationId: string;
    restoreCooldownMs: number | null;
  }> = [];

  for (const [storeId, entry] of Object.entries(map)) {
    if (!entry || nowMs >= entry.fireAtMs) {
      continue;
    }
    const dist = distanceFn(userLat, userLng, entry.storeLat, entry.storeLng);
    if (dist > entry.radiusMeters + GEOFENCE_EXIT_GRACE_METERS) {
      cancelled.push({
        storeId,
        notificationId: entry.notificationId,
        restoreCooldownMs: entry.previousCooldownMs,
      });
    } else {
      nextMap[storeId] = entry;
    }
  }

  return { nextMap, cancelled };
}
