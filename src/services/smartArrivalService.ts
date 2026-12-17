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
import {
  advanceInactiveNotifiedVisit,
  advanceSmartArrivalVisit,
  distanceMeters,
} from "./smartArrivalVisit";
import {
  clampDwellSeconds,
  DEFAULT_NOTIFICATION_DWELL_SECONDS,
} from "./dwellGuard";
import {
  reconcilePendingGeofenceDwells,
  setupWatchNotificationCategories,
} from "./geofenceService";

export const SMART_ARRIVAL_TASK = "KUPONGO_SMART_ARRIVAL_LOCATION_TASK";
export const SMART_ARRIVAL_STORES_KEY = "kupongo.smart-arrival.stores.v1";
const SETTINGS_STORAGE_KEY = "kupongo.radar.settings.v1";
const VISITS_STORAGE_KEY = "kupongo.smart-arrival.visits.v1";
const PROCESS_LOCK_KEY = "kupongo.smart-arrival.process-lock.v1";
const ARRIVAL_CHANNEL_ID = "kupongo-radar-alerts";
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
  | "dwellSeconds"
>;

const DEFAULT_SMART_ARRIVAL_SETTINGS: SmartArrivalSettings = {
  backgroundAlertsEnabled: true,
  smartArrivalEnabled: true,
  smartArrivalCoreRadiusMeters: 25,
  smartArrivalMaxAccuracyMeters: 35,
  smartArrivalMinConfirmations: 2,
  dwellSeconds: DEFAULT_NOTIFICATION_DWELL_SECONDS,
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
    if (!raw) return DEFAULT_SMART_ARRIVAL_SETTINGS;
    const stored = JSON.parse(raw) as Partial<RadarSettings>;
    const usedLegacyStrictDefaults =
      (stored.smartArrivalCoreRadiusMeters === 10 &&
        stored.smartArrivalMaxAccuracyMeters === 15 &&
        stored.smartArrivalMinConfirmations === 3) ||
      (stored.smartArrivalCoreRadiusMeters === 18 &&
        stored.smartArrivalMaxAccuracyMeters === 25 &&
        stored.smartArrivalMinConfirmations === 3);
    return {
      ...DEFAULT_SMART_ARRIVAL_SETTINGS,
      ...stored,
      dwellSeconds: clampDwellSeconds(stored.dwellSeconds),
      ...(usedLegacyStrictDefaults
        ? {
            smartArrivalCoreRadiusMeters: 25,
            smartArrivalMaxAccuracyMeters: 35,
            smartArrivalMinConfirmations: 2,
          }
        : {}),
    };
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
        body: `Megérkeztél a közelébe! Koppints ide a saját ${card.brandName} kártyád megnyitásához.`,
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

export async function sendSmartArrivalCardTestNotification(
  card: LoyaltyCard,
  delaySeconds = 5,
  store?: RetailStore | null
): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    let permission = await Notifications.getPermissionsAsync();
    if (permission.status !== "granted") {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (permission.status !== "granted") return false;

    await setupWatchNotificationCategories();
    const cleanDelay = Math.max(0, Math.round(delaySeconds));
    const storeLabel = store?.name || card.brandName;
    const trigger: Notifications.NotificationTriggerInput =
      cleanDelay > 0
        ? {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: cleanDelay,
            repeats: false,
            ...(Platform.OS === "android"
              ? { channelId: ARRIVAL_CHANNEL_ID }
              : {}),
          }
        : Platform.OS === "android"
          ? { channelId: ARRIVAL_CHANNEL_ID }
          : null;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Kupongo · ${storeLabel}`,
        body: `Teszt: koppints ide a saját ${card.brandName} kártyád azonnali megnyitásához!`,
        data: {
          smartArrival: true,
          storeId: store?.id ?? "",
          storeName: storeLabel,
          cardId: card.id,
        },
        sound: true,
      },
      trigger,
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
      (requireBackgroundEnabled && !settings.backgroundAlertsEnabled)
    ) {
      return;
    }

    const matched = getStoresWithMatchingLoyaltyCards(stores, cards);

    const timestamp = Number.isFinite(location.timestamp)
      ? location.timestamp
      : Date.now();
    await reconcilePendingGeofenceDwells(
      location.coords.latitude,
      location.coords.longitude,
      timestamp
    );
    const accuracy = location.coords.accuracy;
    const accuracyMeters = typeof accuracy === "number" ? accuracy : null;
    const nextVisits = { ...visits };
    const activeStoreIds = new Set(matched.map(({ store }) => store.id));
    let arrival: { store: RetailStore; card: LoyaltyCard; distance: number } | null = null;

    for (const { store, card } of matched) {
      if (visits[store.id]?.lastSeenAtMs && timestamp <= visits[store.id].lastSeenAtMs) {
        continue;
      }
      const step = advanceSmartArrivalVisit(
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

    for (const [storeId, visit] of Object.entries(visits)) {
      if (
        activeStoreIds.has(storeId) ||
        visit.status === "outside" ||
        !visit.lastNotifiedCardId ||
        timestamp <= visit.lastSeenAtMs
      ) {
        continue;
      }
      nextVisits[storeId] = advanceInactiveNotifiedVisit(
        visit,
        location.coords.latitude,
        location.coords.longitude,
        accuracyMeters,
        timestamp,
        settings.smartArrivalMaxAccuracyMeters
      );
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
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 20_000,
        distanceInterval: 0,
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
