import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import { HUNGARIAN_STORES } from "../data/stores";
import {
  GeofenceAlertEvent,
  MallSummary,
  MallZone,
  RadarSettings,
  RetailStore,
  StoreProximityResult,
} from "../types/coupon";
import {
  estimateSavingFromBadge,
  findMatchingLoyaltyCardForStore,
  loadLoyaltyCards,
} from "./walletService";
import {
  clampDwellSeconds,
  DEFAULT_NOTIFICATION_DWELL_SECONDS,
  handleGeofenceExitForDwell,
  hasActivePendingDwell,
  PendingGeofenceDwellMap,
  reconcilePendingDwellsWithPosition,
  registerPendingDwell,
} from "./dwellGuard";

export const KUPONGO_GEOFENCE_TASK = "KUPONGO_STORE_GEOFENCE_TASK";
export const MAX_DYNAMIC_GEOFENCES = 18;

export const WATCH_CATEGORY_HAS_COUPON = "KUPONGO_WATCH_HAS_COUPON";
export const WATCH_CATEGORY_NO_COUPON = "KUPONGO_WATCH_NO_COUPON";
export const KUPONGO_WATCH_CHANNEL_ID = "kupongo-radar-alerts";

export const WATCH_ACTION_OPEN_COUPON = "OPEN_COUPON";
export const WATCH_ACTION_REDEEM_QUICK = "REDEEM_QUICK";
export const WATCH_ACTION_SNOOZE_12H = "SNOOZE_12H";
export const WATCH_ACTION_OPEN_ONLINE = "OPEN_ONLINE";

const SETTINGS_STORAGE_KEY = "kupongo.radar.settings.v1";
const ALERT_COOLDOWNS_KEY = "kupongo.alert.cooldowns.v1";
const ONBOARDING_DONE_KEY = "kupongo.onboarding.done.v1";
const GEOFENCE_STORES_SNAPSHOT_KEY = "kupongo.geofence.stores.v1";
const GEOFENCE_PENDING_DWELLS_KEY = "kupongo.geofence.pending.dwells.v1";

const ENV_API_BASE_URL =
  typeof process !== "undefined" && process.env?.EXPO_PUBLIC_API_BASE_URL
    ? process.env.EXPO_PUBLIC_API_BASE_URL
    : "";

export const DEFAULT_RADAR_SETTINGS: RadarSettings = {
  radiusMeters: 150,
  dwellSeconds: DEFAULT_NOTIFICATION_DWELL_SECONDS,
  notifyWhenNoCoupon: false,
  backgroundAlertsEnabled: true,
  smartArrivalEnabled: true,
  smartArrivalCoreRadiusMeters: 25,
  smartArrivalMaxAccuracyMeters: 35,
  smartArrivalMinConfirmations: 2,
  minTrustPercent: 75,
  cooldownHours: 12,
  mallSummaryEnabled: true,
  apiBaseUrl: ENV_API_BASE_URL,
};

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const behavior = {
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      };
      return behavior;
    },
  });
}

export async function setupWatchNotificationCategories(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(KUPONGO_WATCH_CHANNEL_ID, {
        name: "Kupongo közeli kuponok (Telefon & Óra)",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 180, 100, 180],
        lightColor: "#C94A78",
        enableVibrate: true,
        enableLights: true,
      });
    }

    await Notifications.setNotificationCategoryAsync(WATCH_CATEGORY_HAS_COUPON, [
      {
        identifier: WATCH_ACTION_OPEN_COUPON,
        buttonTitle: "Kupon mutatása",
        options: { opensAppToForeground: true },
      },
      {
        identifier: WATCH_ACTION_REDEEM_QUICK,
        buttonTitle: "Beváltottam",
        options: { opensAppToForeground: false },
      },
      {
        identifier: WATCH_ACTION_SNOOZE_12H,
        buttonTitle: "Némítás 12ó",
        options: { opensAppToForeground: false },
      },
    ]);

    await Notifications.setNotificationCategoryAsync(WATCH_CATEGORY_NO_COUPON, [
      {
        identifier: WATCH_ACTION_OPEN_ONLINE,
        buttonTitle: "Online kuponok",
        options: { opensAppToForeground: true },
      },
      {
        identifier: WATCH_ACTION_SNOOZE_12H,
        buttonTitle: "Némítás 12ó",
        options: { opensAppToForeground: false },
      },
    ]);
  } catch {
    // Ignore on web or environments without native notification categories
  }
}

export function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function evaluateStoreProximity(
  userLat: number,
  userLng: number,
  stores: RetailStore[],
  overrideRadiusMeters?: number
): StoreProximityResult[] {
  return stores
    .map((store) => {
      const dist = distanceMeters(userLat, userLng, store.lat, store.lng);
      const effectiveRadius = overrideRadiusMeters ?? store.radiusMeters;
      return {
        store,
        distanceMeters: dist,
        insideZone: dist <= effectiveRadius,
        hasCoupons: store.coupons.length > 0,
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

export function evaluateMallSummary(
  userLat: number,
  userLng: number,
  malls: MallZone[],
  stores: RetailStore[]
): MallSummary | null {
  let nearest: { mall: MallZone; dist: number } | null = null;
  for (const mall of malls) {
    const dist = distanceMeters(userLat, userLng, mall.lat, mall.lng);
    if (dist <= mall.radiusMeters && (!nearest || dist < nearest.dist)) {
      nearest = { mall, dist };
    }
  }
  if (!nearest) return null;

  const mallStores = stores.filter((s) => s.mallId === nearest!.mall.id);
  const withCoupons = mallStores.filter((s) => s.coupons.length > 0);
  const totalActiveCoupons = mallStores.reduce((sum, s) => sum + s.coupons.length, 0);

  return {
    mall: nearest.mall,
    distanceMeters: nearest.dist,
    totalStores: mallStores.length,
    storesWithCoupons: withCoupons.length,
    totalActiveCoupons,
    headline: `${nearest.mall.name}: ${withCoupons.length} üzletben ${totalActiveCoupons} aktív kupon!`,
    topStores: withCoupons.map((s) => ({
      storeId: s.id,
      storeName: s.name,
      couponCount: s.coupons.length,
      topBadge: s.coupons[0]?.discountBadge ?? "",
    })),
  };
}

export function buildGeofenceAlertForStore(store: RetailStore): GeofenceAlertEvent {
  const hasCoupons = store.coupons.length > 0;
  if (hasCoupons) {
    const top = store.coupons[0];
    return {
      id: `${store.id}-${Date.now()}`,
      storeId: store.id,
      storeName: store.name,
      hasCoupons: true,
      couponCount: store.coupons.length,
      headline: `${store.name}: ${store.coupons.length} aktív kupon!`,
      subline: `${top.discountBadge} — ${top.title} (${top.code})`,
      timestampIso: new Date().toISOString(),
    };
  }
  return {
    id: `${store.id}-${Date.now()}`,
    storeId: store.id,
    storeName: store.name,
    hasCoupons: false,
    couponCount: 0,
    headline: `${store.name}: Jelenleg nincs aktív kupon`,
    subline: "Ebben az üzletben most nincs beválttható kupon — nézd meg az Online fület!",
    timestampIso: new Date().toISOString(),
  };
}

export async function loadAlertCooldowns(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(ALERT_COOLDOWNS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export async function saveAlertCooldowns(map: Record<string, number>): Promise<void> {
  try {
    await AsyncStorage.setItem(ALERT_COOLDOWNS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage failure
  }
}

export function canAlertStore(
  cooldowns: Record<string, number>,
  storeId: string,
  cooldownHours: number,
  nowMs: number = Date.now()
): { allowed: boolean; remainingMinutes: number } {
  if (cooldownHours <= 0) {
    return { allowed: true, remainingMinutes: 0 };
  }
  const lastMs = cooldowns[storeId];
  if (!lastMs) {
    return { allowed: true, remainingMinutes: 0 };
  }
  const windowMs = cooldownHours * 3_600_000;
  const elapsed = nowMs - lastMs;
  if (elapsed >= windowMs) {
    return { allowed: true, remainingMinutes: 0 };
  }
  const remainingMinutes = Math.max(1, Math.ceil((windowMs - elapsed) / 60_000));
  return { allowed: false, remainingMinutes };
}

export function recordStoreAlert(
  cooldowns: Record<string, number>,
  storeId: string,
  nowMs: number = Date.now()
): Record<string, number> {
  return {
    ...cooldowns,
    [storeId]: nowMs,
  };
}

export async function clearAlertCooldowns(): Promise<Record<string, number>> {
  try {
    await AsyncStorage.removeItem(ALERT_COOLDOWNS_KEY);
  } catch {
    // ignore
  }
  return {};
}

export async function loadOnboardingDone(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_DONE_KEY);
    return raw === "1";
  } catch {
    return false;
  }
}

export async function saveOnboardingDone(done: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_DONE_KEY, done ? "1" : "0");
  } catch {
    // ignore
  }
}

async function loadPendingGeofenceDwells(): Promise<PendingGeofenceDwellMap> {
  try {
    const raw = await AsyncStorage.getItem(GEOFENCE_PENDING_DWELLS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as PendingGeofenceDwellMap)
      : {};
  } catch {
    return {};
  }
}

async function savePendingGeofenceDwells(
  map: PendingGeofenceDwellMap
): Promise<void> {
  try {
    await AsyncStorage.setItem(GEOFENCE_PENDING_DWELLS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage failure
  }
}

async function rollbackStoreCooldown(
  storeId: string,
  previousCooldownMs: number | null
): Promise<void> {
  const cooldowns = await loadAlertCooldowns();
  const next = { ...cooldowns };
  if (typeof previousCooldownMs === "number") {
    next[storeId] = previousCooldownMs;
  } else {
    delete next[storeId];
  }
  await saveAlertCooldowns(next);
}

export async function scheduleGeofenceNotification(
  store: RetailStore,
  delaySeconds = 0
): Promise<string | null> {
  try {
    const hasCoupons = store.coupons.length > 0;
    const top = store.coupons[0] ?? null;
    const alert = buildGeofenceAlertForStore(store);
    const savedHuf = top
      ? top.estimatedSavingHuf ??
        estimateSavingFromBadge(top.discountBadge, top.minSpendHuf)
      : 0;

    const cleanDelay = Math.max(0, Math.round(delaySeconds));
    const trigger: Notifications.NotificationTriggerInput =
      cleanDelay > 0
        ? {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: cleanDelay,
            repeats: false,
            ...(Platform.OS === "android"
              ? { channelId: KUPONGO_WATCH_CHANNEL_ID }
              : {}),
          }
        : Platform.OS === "android"
          ? { channelId: KUPONGO_WATCH_CHANNEL_ID }
          : null;

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: hasCoupons
          ? `KUPONGO · ${store.name} (${store.coupons.length} kupon)`
          : `KUPONGO · ${store.name}`,
        body: hasCoupons
          ? alert.subline
          : "Jelenleg nincs aktív kupon ehhez az üzlethez.",
        categoryIdentifier: hasCoupons
          ? WATCH_CATEGORY_HAS_COUPON
          : WATCH_CATEGORY_NO_COUPON,
        data: {
          storeId: store.id,
          storeName: store.name,
          couponId: top?.id ?? "",
          couponCode: top?.code ?? "",
          savedHuf,
        },
      },
      trigger,
    });
    return notificationId;
  } catch {
    return null;
  }
}

export async function sendWatchTestNotification(
  store: RetailStore
): Promise<boolean> {
  const id = await scheduleGeofenceNotification(store, 0);
  return Boolean(id);
}

export async function reconcilePendingGeofenceDwells(
  userLat: number,
  userLng: number,
  nowMs: number = Date.now()
): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const pending = await loadPendingGeofenceDwells();
    if (Object.keys(pending).length === 0) return;

    const { nextMap, cancelled } = reconcilePendingDwellsWithPosition(
      pending,
      userLat,
      userLng,
      nowMs,
      distanceMeters
    );
    if (cancelled.length > 0 || Object.keys(nextMap).length !== Object.keys(pending).length) {
      await savePendingGeofenceDwells(nextMap);
    }
    for (const item of cancelled) {
      await Notifications.cancelScheduledNotificationAsync(item.notificationId).catch(
        () => {}
      );
      await rollbackStoreCooldown(item.storeId, item.restoreCooldownMs);
    }
  } catch {
    // Ignore reconciliation errors during background location updates
  }
}

export async function cancelAllPendingGeofenceDwells(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const pending = await loadPendingGeofenceDwells();
    for (const entry of Object.values(pending)) {
      if (entry?.notificationId) {
        await Notifications.cancelScheduledNotificationAsync(entry.notificationId).catch(
          () => {}
        );
      }
    }
    await AsyncStorage.removeItem(GEOFENCE_PENDING_DWELLS_KEY);
  } catch {
    // Ignore cleanup errors
  }
}

// Háttérben futó geofence eseménykezelő min. 1 perces tartózkodási idővel (dwell) + anti-spam cooldownnal
if (Platform.OS !== "web") {
  try {
    if (!TaskManager.isTaskDefined(KUPONGO_GEOFENCE_TASK)) {
      TaskManager.defineTask(
        KUPONGO_GEOFENCE_TASK,
        async ({
          data,
          error,
        }: TaskManager.TaskManagerTaskBody<{
          eventType: Location.GeofencingEventType;
          region: Location.LocationRegion;
        }>) => {
          if (error || !data || !data.region?.identifier) {
            return;
          }

          const storeId = data.region.identifier;
          const nowMs = Date.now();

          if (data.eventType === Location.GeofencingEventType.Exit) {
            const pending = await loadPendingGeofenceDwells();
            const exitResult = handleGeofenceExitForDwell(pending, storeId, nowMs);
            await savePendingGeofenceDwells(exitResult.nextMap);
            if (exitResult.cancelNotificationId) {
              await Notifications.cancelScheduledNotificationAsync(
                exitResult.cancelNotificationId
              ).catch(() => {});
              if (exitResult.restoreCooldownMs !== undefined) {
                await rollbackStoreCooldown(storeId, exitResult.restoreCooldownMs);
              }
            }
            return;
          }

          if (data.eventType !== Location.GeofencingEventType.Enter) {
            return;
          }

          let store: RetailStore | undefined;
          try {
            const snapRaw = await AsyncStorage.getItem(GEOFENCE_STORES_SNAPSHOT_KEY);
            if (snapRaw) {
              const snapStores = JSON.parse(snapRaw) as RetailStore[];
              if (Array.isArray(snapStores)) {
                store = snapStores.find((s) => s.id === storeId);
              }
            }
          } catch {
            // Fallback below
          }
          if (!store) {
            store = HUNGARIAN_STORES.find((s) => s.id === storeId);
          }
          if (!store) {
            return;
          }

          let notifyNoCoupon = DEFAULT_RADAR_SETTINGS.notifyWhenNoCoupon;
          let cooldownHours = DEFAULT_RADAR_SETTINGS.cooldownHours;
          let smartArrivalEnabled = DEFAULT_RADAR_SETTINGS.smartArrivalEnabled;
          let dwellSeconds = DEFAULT_RADAR_SETTINGS.dwellSeconds;
          let radiusMeters = DEFAULT_RADAR_SETTINGS.radiusMeters;
          try {
            const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
            if (raw) {
              const parsed = JSON.parse(raw) as Partial<RadarSettings>;
              if (typeof parsed.notifyWhenNoCoupon === "boolean") {
                notifyNoCoupon = parsed.notifyWhenNoCoupon;
              }
              if (typeof parsed.cooldownHours === "number") {
                cooldownHours = parsed.cooldownHours;
              }
              if (typeof parsed.smartArrivalEnabled === "boolean") {
                smartArrivalEnabled = parsed.smartArrivalEnabled;
              }
              if (typeof parsed.dwellSeconds === "number") {
                dwellSeconds = clampDwellSeconds(parsed.dwellSeconds);
              }
              if (typeof parsed.radiusMeters === "number") {
                radiusMeters = parsed.radiusMeters;
              }
            }
          } catch {
            // Fallback default
          }

          if (smartArrivalEnabled) {
            const ownCards = (await loadLoyaltyCards()).filter(
              (card) => card.isDemo !== true
            );
            if (findMatchingLoyaltyCardForStore(store, ownCards)) {
              // Saved-card stores use Smart Arrival's confirmed close-arrival dwell alert only.
              return;
            }
          }

          const hasCoupons = store.coupons.length > 0;
          if (!hasCoupons && !notifyNoCoupon) {
            return;
          }

          const pending = await loadPendingGeofenceDwells();
          if (hasActivePendingDwell(pending, store.id, nowMs)) {
            return;
          }

          const cooldowns = await loadAlertCooldowns();
          const gate = canAlertStore(cooldowns, store.id, cooldownHours, nowMs);
          if (!gate.allowed) {
            return;
          }

          const previousCooldownMs =
            typeof cooldowns[store.id] === "number" ? cooldowns[store.id] : null;
          const notificationId = await scheduleGeofenceNotification(store, dwellSeconds);
          if (!notificationId) {
            return;
          }

          const updatedCooldowns = recordStoreAlert(cooldowns, store.id, nowMs);
          await saveAlertCooldowns(updatedCooldowns);

          const nextPending = registerPendingDwell(
            pending,
            {
              storeId: store.id,
              storeName: store.name,
              storeLat: store.lat,
              storeLng: store.lng,
              radiusMeters: Math.max(50, Math.min(350, radiusMeters)),
              enteredAtMs: nowMs,
              fireAtMs: nowMs + dwellSeconds * 1000,
              notificationId,
              previousCooldownMs,
            },
            nowMs
          );
          await savePendingGeofenceDwells(nextPending);
        }
      );
    }
  } catch {
    // Ignore when TaskManager is unavailable
  }
}

export interface WebPositionResult {
  lat: number;
  lng: number;
  accuracy: number | null;
}

export function getWebBrowserPosition(): Promise<WebPositionResult> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("Ez a böngésző nem támogatja a helymeghatározást."));
      return;
    }

    const permissionError = () =>
      new Error(
        "A böngészőben le van tiltva a helymeghatározás. iPhone-on: Beállítások → Adatvédelem és biztonság → Helymeghatározás → Safari webhelyek → Az app használatakor, majd nyomj újra az Élő GPS gombra!"
      );

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? null,
        });
      },
      (err) => {
        if (err && err.code === 1) {
          reject(permissionError());
          return;
        }
        // 2. lépcső: beltéri Wi-Fi / mobilcella alapú fallback
        navigator.geolocation.getCurrentPosition(
          (fallbackPos) => {
            resolve({
              lat: fallbackPos.coords.latitude,
              lng: fallbackPos.coords.longitude,
              accuracy: fallbackPos.coords.accuracy ?? null,
            });
          },
          (fallbackErr) => {
            if (fallbackErr && fallbackErr.code === 1) {
              reject(permissionError());
              return;
            }
            reject(
              new Error(
                "A GPS jel nem érhető el — próbáld szabad ég alatt vagy kapcsold be a Wi-Fi-t."
              )
            );
          },
          {
            enableHighAccuracy: false,
            timeout: 12000,
            maximumAge: 60000,
          }
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 7000,
        maximumAge: 15000,
      }
    );
  });
}

export function watchWebBrowserPosition(
  onCoords: (coords: WebPositionResult) => void
): () => void {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return () => {};
  }
  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onCoords({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy ?? null,
      });
    },
    () => {
      // Ignore transient watch updates; explicit error shown on initial request
    },
    {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 10000,
    }
  );
  return () => {
    try {
      navigator.geolocation.clearWatch(watchId);
    } catch {
      // ignore
    }
  };
}

export async function requestGeofencePermissions(): Promise<{
  foreground: boolean;
  background: boolean;
  notifications: boolean;
  errorMessage?: string;
  initialCoords?: WebPositionResult;
}> {
  if (Platform.OS === "web") {
    try {
      const initialCoords = await getWebBrowserPosition();
      return {
        foreground: true,
        background: false,
        notifications: false,
        initialCoords,
      };
    } catch (err) {
      return {
        foreground: false,
        background: false,
        notifications: false,
        errorMessage:
          err instanceof Error
            ? err.message
            : "A böngészőben megtagadtad a helymeghatározást.",
      };
    }
  }

  const fg = await Location.requestForegroundPermissionsAsync();
  let bgGranted = false;
  if (fg.status === "granted") {
    try {
      const bg = await Location.requestBackgroundPermissionsAsync();
      bgGranted = bg.status === "granted";
    } catch {
      bgGranted = false;
    }
  }
  let notifGranted = false;
  try {
    const notif = await Notifications.requestPermissionsAsync();
    notifGranted = notif.status === "granted";
  } catch {
    notifGranted = false;
  }
  return {
    foreground: fg.status === "granted",
    background: bgGranted,
    notifications: notifGranted,
  };
}

export async function registerStoreGeofences(
  stores: RetailStore[],
  radiusMeters: number
): Promise<boolean> {
  try {
    const regions: Location.LocationRegion[] = stores
      .slice(0, MAX_DYNAMIC_GEOFENCES)
      .map((s) => ({
        identifier: s.id,
        latitude: s.lat,
        longitude: s.lng,
        radius: Math.max(50, Math.min(350, radiusMeters)),
        notifyOnEnter: true,
        notifyOnExit: true,
      }));
    await Location.startGeofencingAsync(KUPONGO_GEOFENCE_TASK, regions);
    return true;
  } catch {
    return false;
  }
}

export async function syncDynamicGeofences(
  userLat: number,
  userLng: number,
  stores: RetailStore[],
  radiusMeters: number
): Promise<{ registeredCount: number; ok: boolean }> {
  const sortedStores = evaluateStoreProximity(userLat, userLng, stores, radiusMeters)
    .slice(0, MAX_DYNAMIC_GEOFENCES)
    .map((p) => p.store);

  try {
    await AsyncStorage.setItem(
      GEOFENCE_STORES_SNAPSHOT_KEY,
      JSON.stringify(sortedStores)
    );
  } catch {
    // Ignore storage quota issues
  }

  const ok = await registerStoreGeofences(sortedStores, radiusMeters);
  return {
    registeredCount: ok ? sortedStores.length : 0,
    ok,
  };
}

export async function stopStoreGeofences(): Promise<void> {
  await cancelAllPendingGeofenceDwells();
  try {
    const running = await Location.hasStartedGeofencingAsync(KUPONGO_GEOFENCE_TASK);
    if (running) {
      await Location.stopGeofencingAsync(KUPONGO_GEOFENCE_TASK);
    }
  } catch {
    // Ignore on web/Expo Go without background location capability
  }
}
