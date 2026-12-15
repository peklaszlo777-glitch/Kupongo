import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import {
  LoyaltyCard,
  RadarSettings,
  RetailStore,
  SmartArrivalVisitState,
} from "../types/coupon";
import {
  getStoresWithMatchingLoyaltyCards,
  loadLoyaltyCards,
} from "./walletService";

export const SMART_ARRIVAL_TASK = "KUPONGO_SMART_ARRIVAL_LOCATION_TASK";
export const SMART_ARRIVAL_STORES_KEY = "kupongo.smart-arrival.stores.v1";
const SETTINGS_STORAGE_KEY = "kupongo.radar.settings.v1";
const VISITS_STORAGE_KEY = "kupongo.smart-arrival.visits.v1";
const PROCESS_LOCK_KEY = "kupongo.smart-arrival.process-lock.v1";
const ARRIVAL_CHANNEL_ID = "kupongo-radar-alerts";
const MIN_SAMPLE_SPACING_MS = 3_500;
const MIN_CONFIRM_SPAN_MS = 8_000;
const REARM_DISTANCE_METERS = 90;
const LOCK_TTL_MS = 5_000;

type SmartArrivalLocationFix = {
  coords: Pick<Location.LocationObjectCoords, "latitude" | "longitude" | "accuracy">;
  timestamp: number;
};

type SmartArrivalSettings = Pick<
  RadarSettings,
  | "backgroundAlertsEnabled"
  | "smartArrivalEnabled"
  | "smartArrivalCoreRadiusMeters"
  | "smartArrivalMaxAccuracyMeters"
  | "smartArrivalMinConfirmations"
  | "cooldownHours"
>;

const DEFAULT_SMART_ARRIVAL_SETTINGS: SmartArrivalSettings = {
  backgroundAlertsEnabled: true,
  smartArrivalEnabled: true,
  smartArrivalCoreRadiusMeters: 18,
  smartArrivalMaxAccuracyMeters: 25,
  smartArrivalMinConfirmations: 3,
  cooldownHours: 12,
};

export async function saveSmartArrivalStores(stores: RetailStore[]): Promise<void> {
  try {
    await AsyncStorage.setItem(SMART_ARRIVAL_STORES_KEY, JSON.stringify(stores));
  } catch {
    // The feature stays available in the foreground even if the cache cannot be saved.
  }
}

async function loadSmartArrivalStores(): Promise<RetailStore[]> {
  try {
    const raw = await AsyncStorage.getItem(SMART_ARRIVAL_STORES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as RetailStore[]) : [];
  } catch {
    return [];
  }
}

async function loadSmartArrivalSettings(): Promise<
  SmartArrivalSettings
> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
    return raw
      ? {
          ...DEFAULT_SMART_ARRIVAL_SETTINGS,
          ...(JSON.parse(raw) as Partial<RadarSettings>),
        }
      : DEFAULT_SMART_ARRIVAL_SETTINGS;
  } catch {
    return DEFAULT_SMART_ARRIVAL_SETTINGS;
  }
}

async function loadVisits(): Promise<Record<string, SmartArrivalVisitState>> {
  try {
    const raw = await AsyncStorage.getItem(VISITS_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, SmartArrivalVisitState>)
      : {};
  } catch {
    return {};
  }
}

async function saveVisits(
  visits: Record<string, SmartArrivalVisitState>
): Promise<void> {
  try {
    await AsyncStorage.setItem(VISITS_STORAGE_KEY, JSON.stringify(visits));
  } catch {
    // Storage failure must not stop location updates or the map.
  }
}

export async function clearSmartArrivalData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      SMART_ARRIVAL_STORES_KEY,
      VISITS_STORAGE_KEY,
      PROCESS_LOCK_KEY,
    ]);
  } catch {
    // The local feature can recover by creating new state on the next location fix.
  }
}

function distanceMeters(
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

function advanceVisit(
  previous: SmartArrivalVisitState | undefined,
  store: RetailStore,
  card: LoyaltyCard,
  lat: number,
  lng: number,
  accuracyMeters: number | null,
  timestamp: number,
  settings: SmartArrivalSettings
): { visit: SmartArrivalVisitState; shouldNotify: boolean } {
  const prior = previous ?? makeInitialVisit(store.id, timestamp);
  const rawDistance = distanceMeters(lat, lng, store.lat, store.lng);
  const accurate =
    accuracyMeters !== null &&
    Number.isFinite(accuracyMeters) &&
    accuracyMeters <= settings.smartArrivalMaxAccuracyMeters;
  const spaced =
    prior.lastEligibleSampleAtMs == null ||
    timestamp - prior.lastEligibleSampleAtMs >= MIN_SAMPLE_SPACING_MS;
  const smoothedDistance =
    prior.smoothedDistanceMeters === null
      ? rawDistance
      : Math.round(prior.smoothedDistanceMeters * 0.35 + rawDistance * 0.65);
  const coreRadius = Math.max(5, Math.min(35, settings.smartArrivalCoreRadiusMeters));
  const cooldownMs = Math.max(0, settings.cooldownHours) * 3_600_000;

  if (!accurate) {
    return {
      shouldNotify: false,
      visit: {
        ...prior,
        status: rawDistance <= REARM_DISTANCE_METERS ? "approaching" : prior.status,
        consecutiveInsideCount: 0,
        firstInsideAtMs: null,
        consecutiveOutsideCount: 0,
        smoothedDistanceMeters: smoothedDistance,
        lastRawDistanceMeters: rawDistance,
        lastAccuracyMeters: accuracyMeters,
        lastSeenAtMs: timestamp,
        lastEligibleSampleAtMs: spaced ? timestamp : prior.lastEligibleSampleAtMs,
      },
    };
  }

  if (rawDistance >= REARM_DISTANCE_METERS) {
    const outsideCount = spaced ? prior.consecutiveOutsideCount + 1 : prior.consecutiveOutsideCount;
    const rearmed = outsideCount >= 2;
    return {
      shouldNotify: false,
      visit: {
        ...prior,
        status: rearmed ? "outside" : prior.status === "notified" ? "notified" : "approaching",
        consecutiveInsideCount: rearmed ? 0 : prior.consecutiveInsideCount,
        consecutiveOutsideCount: outsideCount,
        firstInsideAtMs: rearmed ? null : prior.firstInsideAtMs ?? null,
        smoothedDistanceMeters: rearmed ? rawDistance : smoothedDistance,
        lastRawDistanceMeters: rawDistance,
        lastAccuracyMeters: accuracyMeters,
        lastSeenAtMs: timestamp,
        lastEligibleSampleAtMs: spaced ? timestamp : prior.lastEligibleSampleAtMs,
      },
    };
  }

  if (rawDistance > coreRadius || smoothedDistance > coreRadius) {
    return {
      shouldNotify: false,
      visit: {
        ...prior,
        status: prior.status === "notified" ? "notified" : "approaching",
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
  const sameCardAlreadyNotified =
    prior.status === "notified" && prior.lastNotifiedCardId === card.id;
  const confirmed =
    !sameCardAlreadyNotified &&
    insideCount >= Math.max(2, settings.smartArrivalMinConfirmations) &&
    timestamp - firstInsideAtMs >= MIN_CONFIRM_SPAN_MS;
  const cooldownPassed =
    !prior.lastNotifiedAtMs ||
    cooldownMs === 0 ||
    timestamp - prior.lastNotifiedAtMs >= cooldownMs;
  const shouldNotify = confirmed && cooldownPassed;
  const suppressedByCooldown = confirmed && !cooldownPassed;

  return {
    shouldNotify,
    visit: {
      ...prior,
      status: shouldNotify || suppressedByCooldown ? "notified" : "approaching",
      consecutiveInsideCount: insideCount,
      consecutiveOutsideCount: 0,
      firstInsideAtMs,
      smoothedDistanceMeters: smoothedDistance,
      lastRawDistanceMeters: rawDistance,
      lastAccuracyMeters: accuracyMeters,
      lastSeenAtMs: timestamp,
      lastEligibleSampleAtMs: spaced ? timestamp : prior.lastEligibleSampleAtMs,
      lastNotifiedAtMs: shouldNotify ? timestamp : prior.lastNotifiedAtMs,
      lastNotifiedCardId:
        shouldNotify || suppressedByCooldown ? card.id : prior.lastNotifiedCardId,
    },
  };
}

async function acquireProcessingLock(): Promise<string | null> {
  const now = Date.now();
  try {
    const raw = await AsyncStorage.getItem(PROCESS_LOCK_KEY);
    const existing = raw ? (JSON.parse(raw) as { token?: string; expiresAt?: number }) : null;
    if (existing?.expiresAt && existing.expiresAt > now) return null;

    const token = `${now}-${Math.random().toString(36).slice(2)}`;
    await AsyncStorage.setItem(
      PROCESS_LOCK_KEY,
      JSON.stringify({ token, expiresAt: now + LOCK_TTL_MS })
    );
    const verifyRaw = await AsyncStorage.getItem(PROCESS_LOCK_KEY);
    const verify = verifyRaw ? (JSON.parse(verifyRaw) as { token?: string }) : null;
    return verify?.token === token ? token : null;
  } catch {
    return null;
  }
}

async function releaseProcessingLock(token: string): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(PROCESS_LOCK_KEY);
    const current = raw ? (JSON.parse(raw) as { token?: string }) : null;
    if (current?.token === token) await AsyncStorage.removeItem(PROCESS_LOCK_KEY);
  } catch {
    // Expiration clears a stale lock if storage cannot be read.
  }
}

async function scheduleArrivalNotification(
  store: RetailStore,
  card: LoyaltyCard
): Promise<boolean> {
  try {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.status !== "granted") return false;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Kupongo · ${store.name}`,
        body: `Megérkeztél a közelben. Koppints ide a saját ${card.brandName} kártyád megnyitásához.`,
        data: {
          smartArrival: true,
          storeId: store.id,
          storeName: store.name,
          cardId: card.id,
        },
        sound: true,
      },
      trigger:
        Platform.OS === "android"
          ? { channelId: ARRIVAL_CHANNEL_ID }
          : null,
    });
    return true;
  } catch {
    return false;
  }
}

/** Processes one real GPS fix. It never uses the demo location or seeded store coordinates. */
export async function processSmartArrivalLocation(
  location: SmartArrivalLocationFix,
  requireBackgroundEnabled = false
): Promise<void> {
  const token = await acquireProcessingLock();
  if (!token) return;

  try {
    const [settings, cards, stores, visits] = await Promise.all([
      loadSmartArrivalSettings(),
      loadLoyaltyCards(),
      loadSmartArrivalStores(),
      loadVisits(),
    ]);
    if (
      !settings.smartArrivalEnabled ||
      (requireBackgroundEnabled && !settings.backgroundAlertsEnabled) ||
      !cards.length ||
      !stores.length
    ) {
      return;
    }

    const matched = getStoresWithMatchingLoyaltyCards(stores, cards);
    if (matched.length === 0) return;

    const timestamp = Number.isFinite(location.timestamp)
      ? location.timestamp
      : Date.now();
    const accuracy = location.coords.accuracy;
    const accuracyMeters = typeof accuracy === "number" ? accuracy : null;
    const nextVisits = { ...visits };
    let arrival: { store: RetailStore; card: LoyaltyCard; distance: number } | null = null;

    for (const { store, card } of matched) {
      if (visits[store.id]?.lastSeenAtMs && timestamp <= visits[store.id].lastSeenAtMs) {
        continue;
      }
      const step = advanceVisit(
        visits[store.id],
        store,
        card,
        location.coords.latitude,
        location.coords.longitude,
        accuracyMeters,
        timestamp,
        settings
      );
      nextVisits[store.id] = step.visit;
      if (step.shouldNotify) {
        const distance = distanceMeters(
          location.coords.latitude,
          location.coords.longitude,
          store.lat,
          store.lng
        );
        if (!arrival || distance < arrival.distance) {
          arrival = { store, card, distance };
        }
      }
    }

    await saveVisits(nextVisits);
    if (arrival) {
      const scheduled = await scheduleArrivalNotification(arrival.store, arrival.card);
      if (!scheduled) {
        const retryable = { ...nextVisits };
        const visit = retryable[arrival.store.id];
        retryable[arrival.store.id] = {
          ...visit,
          status: "approaching",
          lastNotifiedAtMs: visits[arrival.store.id]?.lastNotifiedAtMs ?? null,
          lastNotifiedCardId: visits[arrival.store.id]?.lastNotifiedCardId ?? null,
        };
        await saveVisits(retryable);
      }
    }
  } finally {
    await releaseProcessingLock(token);
  }
}

export async function startSmartArrivalBackgroundUpdates(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    const [foreground, background] = await Promise.all([
      Location.getForegroundPermissionsAsync(),
      Location.getBackgroundPermissionsAsync(),
    ]);
    if (foreground.status !== "granted" || background.status !== "granted") {
      return false;
    }
    const running = await Location.hasStartedLocationUpdatesAsync(SMART_ARRIVAL_TASK);
    if (!running) {
      await Location.startLocationUpdatesAsync(SMART_ARRIVAL_TASK, {
        accuracy: Location.Accuracy.High,
        timeInterval: 10_000,
        distanceInterval: 10,
        deferredUpdatesInterval: 0,
        deferredUpdatesDistance: 0,
        pausesUpdatesAutomatically: false,
        activityType: Location.ActivityType.OtherNavigation,
        showsBackgroundLocationIndicator: Platform.OS === "ios",
        foregroundService:
          Platform.OS === "android"
            ? {
                notificationTitle: "Kupongo Smart Arrival",
                notificationBody: "A közelben lévő hűségkártyás üzleteket figyeli.",
                notificationColor: "#D44682",
              }
            : undefined,
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function stopSmartArrivalBackgroundUpdates(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const running = await Location.hasStartedLocationUpdatesAsync(SMART_ARRIVAL_TASK);
    if (running) await Location.stopLocationUpdatesAsync(SMART_ARRIVAL_TASK);
  } catch {
    // Ignore unavailable native background location APIs.
  }
}

if (Platform.OS !== "web" && !TaskManager.isTaskDefined(SMART_ARRIVAL_TASK)) {
  TaskManager.defineTask(
    SMART_ARRIVAL_TASK,
    async ({ data, error }: TaskManager.TaskManagerTaskBody<{ locations: Location.LocationObject[] }>) => {
      if (error || !data?.locations?.length) return;
      for (const location of data.locations) {
        await processSmartArrivalLocation(location, true);
      }
    }
  );
}
