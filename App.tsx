import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { CardScannerModal } from "./src/components/CardScannerModal";
import { GeofenceBanner } from "./src/components/GeofenceBanner";
import { LoyaltyCardModal } from "./src/components/LoyaltyCardModal";
import { PermissionOnboardingModal } from "./src/components/PermissionOnboardingModal";
import { StoreDetailModal } from "./src/components/StoreDetailModal";
import { WatchPreviewModal } from "./src/components/WatchPreviewModal";
import { HUNGARIAN_MALLS } from "./src/data/malls";
import { VERIFIED_ONLINE_COUPONS } from "./src/data/onlineCoupons";
import { DEFAULT_USER_COORDS, HUNGARIAN_STORES } from "./src/data/stores";
import { OnlineScreen } from "./src/screens/OnlineScreen";
import { RadarScreen } from "./src/screens/RadarScreen";
import { WalletScreen } from "./src/screens/WalletScreen";
import { WatchModeScreen } from "./src/screens/WatchModeScreen";
import {
  fetchNearbyFromApi,
  fetchOnlineCouponsFromApi,
  postCouponToApi,
  postRedemptionToApi,
  postVoteToApi,
} from "./src/services/apiClient";
import {
  getAndroidWatchInfo,
  inferLoyaltyPresetForStore,
} from "./src/services/appRedirectService";
import {
  createUserSubmittedCoupon,
  loadCustomCoupons,
  loadRadarSettings,
  loadSavedCouponIds,
  refreshVerifiedOnlineCoupons,
  saveCustomCoupons,
  saveRadarSettings,
  saveSavedCouponIds,
  voteOnCoupon,
} from "./src/services/couponService";
import {
  buildGeofenceAlertForStore,
  canAlertStore,
  clearAlertCooldowns,
  DEFAULT_RADAR_SETTINGS,
  distanceMeters,
  evaluateMallSummary,
  evaluateStoreProximity,
  getWebBrowserPosition,
  loadAlertCooldowns,
  loadOnboardingDone,
  recordStoreAlert,
  requestGeofencePermissions,
  saveAlertCooldowns,
  saveOnboardingDone,
  setupWatchNotificationCategories,
  stopStoreGeofences,
  syncDynamicGeofences,
  WATCH_ACTION_OPEN_COUPON,
  WATCH_ACTION_OPEN_ONLINE,
  WATCH_ACTION_REDEEM_QUICK,
  WATCH_ACTION_SNOOZE_12H,
  watchWebBrowserPosition,
  WebPositionResult,
} from "./src/services/geofenceService";
import {
  fetchRealNearbyStores,
  mergeLiveAndSeedStores,
} from "./src/services/nearbyOsmService";
import {
  awardXpLocally,
  createLoyaltyCard,
  DEFAULT_SAVINGS_STATS,
  estimateSavingFromBadge,
  findMatchingLoyaltyCardForStore,
  loadLoyaltyCards,
  loadSavingsStats,
  recordRedemptionLocally,
  saveLoyaltyCards,
  saveSavingsStats,
} from "./src/services/walletService";
import { GTA6_THEME } from "./src/theme/gta6Theme";
import {
  GeofenceAlertEvent,
  LoyaltyCard,
  MallSummary,
  MallZone,
  OnlineCategory,
  OnlineCoupon,
  RadarSettings,
  RetailStore,
  SavingsStats,
  StoreCoupon,
} from "./src/types/coupon";

type TabKey = "radar" | "online" | "wallet";

export default function App() {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === "web" && winWidth > 520;
  const androidWatchInfo = useMemo(() => getAndroidWatchInfo(), []);
  const isSmallWatchScreen =
    winWidth > 0 &&
    winHeight > 0 &&
    Math.max(winWidth, winHeight) <= 360 &&
    Math.min(winWidth, winHeight) <= 320;
  const isHardwareWatch = androidWatchInfo.isWatch || isSmallWatchScreen;
  const [manualWatchMode, setManualWatchMode] = useState(false);
  const showWatchInterface = isHardwareWatch || manualWatchMode;
  const [activeTab, setActiveTab] = useState<TabKey>("radar");
  const [userCoords, setUserCoords] = useState(DEFAULT_USER_COORDS);
  const [gpsMode, setGpsMode] = useState<"demo" | "live">("demo");
  const [gpsStatusLabel, setGpsStatusLabel] = useState(
    "Budapest Westend környéke (alapértelmezett helyszín)"
  );

  const [stores, setStores] = useState<RetailStore[]>(() =>
    HUNGARIAN_STORES.filter((s) => s.coupons.length > 0)
  );
  const [apiMallSummary, setApiMallSummary] = useState<MallSummary | null>(null);
  const [onlyMallFilter, setOnlyMallFilter] = useState(false);
  const [isLoadingRealStores, setIsLoadingRealStores] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [gpsErrorMessage, setGpsErrorMessage] = useState<string | null>(null);
  const [liveGpsAccuracy, setLiveGpsAccuracy] = useState<number | null>(null);

  const [settings, setSettings] = useState<RadarSettings>(DEFAULT_RADAR_SETTINGS);
  const [alertCooldowns, setAlertCooldowns] = useState<Record<string, number>>({});
  const [cooldownMutedMessage, setCooldownMutedMessage] = useState<string | null>(null);

  const [activeAlert, setActiveAlert] = useState<GeofenceAlertEvent | null>(null);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [watchPreviewStoreId, setWatchPreviewStoreId] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showScanner, setShowScanner] = useState(false);

  const [onlineCoupons, setOnlineCoupons] = useState<OnlineCoupon[]>(
    VERIFIED_ONLINE_COUPONS
  );
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [lastSyncIso, setLastSyncIso] = useState<string>(new Date().toISOString());
  const [isSyncing, setIsSyncing] = useState(false);

  const [loyaltyCards, setLoyaltyCards] = useState<LoyaltyCard[]>([]);
  const [selectedLoyaltyCard, setSelectedLoyaltyCard] = useState<LoyaltyCard | null>(
    null
  );
  const [prefillCardRequest, setPrefillCardRequest] = useState<{
    brandName: string;
    requestId: number;
  } | null>(null);
  const [savingsStats, setSavingsStats] = useState<SavingsStats>(DEFAULT_SAVINGS_STATS);

  const lastCheckedZoneRef = useRef<string | null>(null);
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const webWatchCleanupRef = useRef<(() => void) | null>(null);
  const lastOsmFetchRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    setupWatchNotificationCategories();

    (async () => {
      const [
        loadedSettings,
        loadedSaved,
        loadedCustom,
        loadedCards,
        loadedStats,
        loadedCooldowns,
        onboardingDone,
      ] = await Promise.all([
        loadRadarSettings(),
        loadSavedCouponIds(),
        loadCustomCoupons(),
        loadLoyaltyCards(),
        loadSavingsStats(),
        loadAlertCooldowns(),
        loadOnboardingDone(),
      ]);

      setSettings(loadedSettings);
      setSavedIds(loadedSaved);
      setLoyaltyCards(loadedCards);
      setSavingsStats(loadedStats);
      setAlertCooldowns(loadedCooldowns);

      if (!onboardingDone && !androidWatchInfo.isWatch && !isSmallWatchScreen) {
        setShowOnboarding(true);
      } else if (Platform.OS === "web") {
        if (typeof navigator !== "undefined" && "geolocation" in navigator) {
          startLiveGpsTracking({ foreground: true, background: false });
        }
      } else {
        try {
          const fg = await Location.getForegroundPermissionsAsync();
          if (fg.status === "granted") {
            let bgGranted = false;
            try {
              const bg = await Location.getBackgroundPermissionsAsync();
              bgGranted = bg.status === "granted";
            } catch {
              bgGranted = false;
            }
            startLiveGpsTracking({ foreground: true, background: bgGranted });
          }
        } catch {
          // ignore
        }
      }

      const initialOnline =
        loadedCustom.length > 0
          ? [...loadedCustom, ...VERIFIED_ONLINE_COUPONS]
          : VERIFIED_ONLINE_COUPONS;
      if (loadedCustom.length > 0) {
        setOnlineCoupons(initialOnline);
      }

      if (loadedSettings.apiBaseUrl) {
        const apiOnline = await fetchOnlineCouponsFromApi(loadedSettings.apiBaseUrl);
        if (apiOnline) {
          setOnlineCoupons(apiOnline.coupons);
          setLastSyncIso(apiOnline.syncedAtIso);
        }
      } else {
        const feedRes = await refreshVerifiedOnlineCoupons(initialOnline);
        setOnlineCoupons(feedRes.coupons);
        setLastSyncIso(feedRes.syncedAtIso);
      }
    })();

    return () => {
      locationSubRef.current?.remove();
      webWatchCleanupRef.current?.();
    };
  }, []);

  // Backend opcionális szinkron mozgáskor
  useEffect(() => {
    if (!settings.apiBaseUrl) {
      setApiMallSummary(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const res = await fetchNearbyFromApi(
        settings.apiBaseUrl,
        userCoords.lat,
        userCoords.lng,
        settings.radiusMeters
      );
      if (!cancelled && res) {
        setStores(res.stores.filter((s) => s.coupons.length > 0));
        setApiMallSummary(res.mallSummary);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [settings.apiBaseUrl, userCoords.lat, userCoords.lng, settings.radiusMeters]);

  const couponOnlyStores = useMemo(
    () => stores.filter((s) => s.coupons.length > 0),
    [stores]
  );

  const proximities = useMemo(
    () =>
      evaluateStoreProximity(
        userCoords.lat,
        userCoords.lng,
        couponOnlyStores,
        settings.radiusMeters
      ),
    [userCoords.lat, userCoords.lng, couponOnlyStores, settings.radiusMeters]
  );

  const mallSummary = useMemo(() => {
    if (!settings.mallSummaryEnabled) return null;
    if (apiMallSummary) return apiMallSummary;
    return evaluateMallSummary(
      userCoords.lat,
      userCoords.lng,
      HUNGARIAN_MALLS,
      couponOnlyStores
    );
  }, [
    settings.mallSummaryEnabled,
    apiMallSummary,
    userCoords.lat,
    userCoords.lng,
    couponOnlyStores,
  ]);

  // Automatikus belépési értesítés anti-spam cooldownnal (csak élő GPS módban, kuponos boltokra!)
  useEffect(() => {
    if (gpsMode !== "live") return;
    const inside = proximities.find((p) => p.insideZone && p.hasCoupons);
    if (!inside) return;
    if (lastCheckedZoneRef.current === inside.store.id) return;
    if (!inside.hasCoupons) return;

    lastCheckedZoneRef.current = inside.store.id;
    const gate = canAlertStore(alertCooldowns, inside.store.id, settings.cooldownHours);
    if (!gate.allowed) {
      setCooldownMutedMessage(
        `${inside.store.name}: anti-spam némítva (még ~${gate.remainingMinutes} perc cooldown).`
      );
      return;
    }

    const nextCd = recordStoreAlert(alertCooldowns, inside.store.id);
    setAlertCooldowns(nextCd);
    saveAlertCooldowns(nextCd);
    setCooldownMutedMessage(null);
    setActiveAlert(buildGeofenceAlertForStore(inside.store));
  }, [
    gpsMode,
    proximities,
    settings.notifyWhenNoCoupon,
    settings.cooldownHours,
    alertCooldowns,
  ]);

  const refreshRealStoresAround = async (
    lat: number,
    lng: number,
    force = false,
    accuracy?: number
  ) => {
    if (
      !force &&
      lastOsmFetchRef.current &&
      distanceMeters(
        lastOsmFetchRef.current.lat,
        lastOsmFetchRef.current.lng,
        lat,
        lng
      ) < 250
    ) {
      return;
    }

    lastOsmFetchRef.current = { lat, lng };
    setIsLoadingRealStores(true);
    try {
      const osmRes = await fetchRealNearbyStores(lat, lng, 500, force);
      const effAcc = accuracy ?? liveGpsAccuracy;
      const coordStr = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      const accStr = effAcc ? ` (±${Math.round(effAcc)} m)` : "";
      const areaPrefix = osmRes.areaLabel ? `${osmRes.areaLabel} • ` : "";

      if (osmRes.stores.length > 0) {
        const merged = mergeLiveAndSeedStores(osmRes.stores, HUNGARIAN_STORES).filter(
          (s) => s.coupons.length > 0
        );
        setStores(merged);
        setGpsStatusLabel(
          `${areaPrefix}${coordStr}${accStr} • ${osmRes.stores.length} kuponos közeli bolt`
        );
      } else {
        setGpsStatusLabel(
          `${areaPrefix}Valódi GPS: ${coordStr}${accStr} • 3 km-en belül nem találtam kuponos láncot`
        );
      }
    } finally {
      setIsLoadingRealStores(false);
    }
  };

  const startLiveGpsTracking = async (perms: {
    foreground: boolean;
    background: boolean;
    errorMessage?: string;
    initialCoords?: WebPositionResult;
  }) => {
    if (!perms.foreground) {
      const msg = perms.errorMessage || "Helymeghatározás engedély megtagadva.";
      setGpsStatusLabel(msg);
      setGpsErrorMessage(msg);
      return;
    }

    locationSubRef.current?.remove();
    locationSubRef.current = null;
    webWatchCleanupRef.current?.();
    webWatchCleanupRef.current = null;

    setActiveAlert(null);
    setCooldownMutedMessage(null);
    setGpsErrorMessage(null);
    lastCheckedZoneRef.current = null;
    setIsLocatingGps(true);

    if (Platform.OS === "web") {
      setGpsMode("live");
      setGpsStatusLabel("Valódi GPS koordináta lekérése...");
      try {
        const current = perms.initialCoords ?? (await getWebBrowserPosition());
        setLiveGpsAccuracy(current.accuracy);
        setUserCoords({ lat: current.lat, lng: current.lng });
        setOnlyMallFilter(false);
        setGpsStatusLabel(
          `Valódi GPS: ${current.lat.toFixed(4)}, ${current.lng.toFixed(4)} (±${Math.round(
            current.accuracy
          )} m) — közeli boltok keresése...`
        );

        await refreshRealStoresAround(
          current.lat,
          current.lng,
          true,
          current.accuracy
        );

        webWatchCleanupRef.current = watchWebBrowserPosition((loc) => {
          setLiveGpsAccuracy(loc.accuracy);
          setUserCoords({ lat: loc.lat, lng: loc.lng });
          refreshRealStoresAround(loc.lat, loc.lng, false, loc.accuracy);
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Engedélyezd a helymeghatározást a böngészőben, majd nyomj újra az Élő GPS gombra!";
        setGpsErrorMessage(msg);
        setGpsStatusLabel(msg);
        setGpsMode("demo");
      } finally {
        setIsLocatingGps(false);
      }
      return;
    }

    setGpsMode("live");
    setGpsStatusLabel("Élő GPS pozíció lekérése...");

    try {
      const lastKnown = await Location.getLastKnownPositionAsync({
        maxAge: 300_000,
      }).catch(() => null);
      if (lastKnown) {
        const fastCoords = {
          lat: lastKnown.coords.latitude,
          lng: lastKnown.coords.longitude,
        };
        const fastAcc = lastKnown.coords.accuracy ?? undefined;
        if (fastAcc) setLiveGpsAccuracy(fastAcc);
        setUserCoords(fastCoords);
        setOnlyMallFilter(false);
        refreshRealStoresAround(fastCoords.lat, fastCoords.lng, false, fastAcc);
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = {
        lat: current.coords.latitude,
        lng: current.coords.longitude,
      };
      const acc = current.coords.accuracy ?? undefined;
      if (acc) setLiveGpsAccuracy(acc);
      setUserCoords(coords);
      setOnlyMallFilter(false);
      setGpsStatusLabel(
        `Valódi GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}${
          acc ? ` (±${Math.round(acc)} m)` : ""
        } — közeli boltok keresése...`
      );

      refreshRealStoresAround(coords.lat, coords.lng, true, acc);

      locationSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 15,
        },
        (loc) => {
          const nextAcc = loc.coords.accuracy ?? undefined;
          if (nextAcc) setLiveGpsAccuracy(nextAcc);
          setUserCoords({
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
          });
          refreshRealStoresAround(
            loc.coords.latitude,
            loc.coords.longitude,
            false,
            nextAcc
          );
        }
      );

      if (settings.backgroundAlertsEnabled && perms.background) {
        await syncDynamicGeofences(
          coords.lat,
          coords.lng,
          stores,
          settings.radiusMeters
        );
      }
    } catch {
      const errMsg = "GPS hiba — ellenőrizd a helymeghatározás engedélyét.";
      setGpsErrorMessage(errMsg);
      setGpsStatusLabel(errMsg);
      setGpsMode("demo");
    } finally {
      setIsLocatingGps(false);
    }
  };

  const handleUseLiveGps = async () => {
    if (Platform.OS === "web") {
      await startLiveGpsTracking({ foreground: true, background: false });
      return;
    }
    const perms = await requestGeofencePermissions();
    await startLiveGpsTracking(perms);
  };

  const handleSimulateEnterStore = async (store: RetailStore) => {
    locationSubRef.current?.remove();
    webWatchCleanupRef.current?.();
    webWatchCleanupRef.current = null;
    setGpsMode("demo");
    setGpsErrorMessage(null);
    setGpsStatusLabel(`Belépve ide: ${store.name}`);
    lastCheckedZoneRef.current = store.id;
    setUserCoords({ lat: store.lat, lng: store.lng });

    if (store.coupons.length > 0) {
      const gate = canAlertStore(alertCooldowns, store.id, settings.cooldownHours);
      if (!gate.allowed) {
        setActiveAlert(null);
        setCooldownMutedMessage(
          `Anti-spam aktív (${store.name}): nemrég már szólt az app (${gate.remainingMinutes} perc múlva jelez újra).`
        );
        return;
      }

      const nextCd = recordStoreAlert(alertCooldowns, store.id);
      setAlertCooldowns(nextCd);
      await saveAlertCooldowns(nextCd);
      setCooldownMutedMessage(null);
      setActiveAlert(buildGeofenceAlertForStore(store));

      try {
        await Haptics.notificationAsync(
          store.coupons.length > 0
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Warning
        );
      } catch {
        // ignore on web
      }
    } else {
      setActiveAlert(null);
    }
  };

  const handleTeleportMall = (mall: MallZone) => {
    locationSubRef.current?.remove();
    webWatchCleanupRef.current?.();
    webWatchCleanupRef.current = null;
    lastOsmFetchRef.current = null;
    setStores(HUNGARIAN_STORES);
    setGpsMode("demo");
    setGpsErrorMessage(null);
    setGpsStatusLabel(`Pláza központ: ${mall.name}`);
    setActiveAlert(null);
    setCooldownMutedMessage(null);
    lastCheckedZoneRef.current = null;
    setUserCoords({ lat: mall.lat, lng: mall.lng });
  };

  const handleClearCooldowns = async () => {
    const empty = await clearAlertCooldowns();
    setAlertCooldowns(empty);
    lastCheckedZoneRef.current = null;
    setCooldownMutedMessage(null);
  };

  const handleSnoozeStore12h = async (store: RetailStore) => {
    const nextCd = recordStoreAlert(alertCooldowns, store.id);
    setAlertCooldowns(nextCd);
    await saveAlertCooldowns(nextCd);
    setActiveAlert(null);
    setCooldownMutedMessage(`${store.name}: elnémítva 12 órára (anti-spam).`);
  };

  const handleUpdateSettings = async (next: RadarSettings) => {
    setSettings(next);
    await saveRadarSettings(next);
    if (gpsMode === "live") {
      if (next.backgroundAlertsEnabled) {
        await syncDynamicGeofences(
          userCoords.lat,
          userCoords.lng,
          stores,
          next.radiusMeters
        );
      } else {
        await stopStoreGeofences();
      }
    }
  };

  const handleCopyCode = async (code: string) => {
    let copied = false;
    try {
      await Clipboard.setStringAsync(code);
      copied = true;
    } catch {
      copied = false;
    }
    if (!copied && typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(code);
      } catch {
        // ignore
      }
    }
    setCopiedCode(code);
    try {
      await Haptics.selectionAsync();
    } catch {
      // ignore
    }
    setTimeout(() => setCopiedCode((cur) => (cur === code ? null : cur)), 2500);
  };

  const handleToggleSave = async (couponId: string) => {
    const next = savedIds.includes(couponId)
      ? savedIds.filter((id) => id !== couponId)
      : [couponId, ...savedIds];
    setSavedIds(next);
    await saveSavedCouponIds(next);
  };

  const handleVote = async (couponId: string, worked: boolean) => {
    setOnlineCoupons((prev) => voteOnCoupon(prev, couponId, worked));
    const updatedStats = awardXpLocally(savingsStats, 15, "vote");
    setSavingsStats(updatedStats);
    await saveSavingsStats(updatedStats);

    if (settings.apiBaseUrl) {
      const apiUpdated = await postVoteToApi(
        settings.apiBaseUrl,
        couponId,
        worked,
        savingsStats.deviceId
      );
      if (apiUpdated) {
        setOnlineCoupons((prev) =>
          prev.map((c) => (c.id === couponId ? apiUpdated : c))
        );
      }
    }
  };

  const handleRefreshOnline = async () => {
    setIsSyncing(true);
    try {
      if (settings.apiBaseUrl) {
        const apiOnline = await fetchOnlineCouponsFromApi(settings.apiBaseUrl);
        if (apiOnline) {
          setOnlineCoupons(apiOnline.coupons);
          setLastSyncIso(apiOnline.syncedAtIso);
          return;
        }
      }
      const res = await refreshVerifiedOnlineCoupons(onlineCoupons);
      setOnlineCoupons(res.coupons);
      setLastSyncIso(res.syncedAtIso);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSubmitCoupon = async (input: {
    storeName: string;
    category: OnlineCategory;
    discountLabel: string;
    title: string;
    code: string;
    minSpendHuf: number;
  }) => {
    let created = createUserSubmittedCoupon(input);
    if (settings.apiBaseUrl) {
      const remoteCreated = await postCouponToApi(settings.apiBaseUrl, {
        ...input,
        deviceId: savingsStats.deviceId,
      });
      if (remoteCreated) created = remoteCreated;
    }

    const updatedList = [created, ...onlineCoupons];
    setOnlineCoupons(updatedList);
    const customOnly = updatedList.filter((c) => c.id.startsWith("custom-"));
    await saveCustomCoupons(customOnly);

    const updatedStats = awardXpLocally(savingsStats, 50, "submission");
    setSavingsStats(updatedStats);
    await saveSavingsStats(updatedStats);
  };

  const handleRedeem = async (params: {
    couponId: string;
    storeName: string;
    couponCode: string;
    savedHuf: number;
  }) => {
    const updatedStats = recordRedemptionLocally(savingsStats, params);
    setSavingsStats(updatedStats);
    await saveSavingsStats(updatedStats);

    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // ignore
    }

    if (settings.apiBaseUrl) {
      const remoteStats = await postRedemptionToApi(settings.apiBaseUrl, {
        deviceId: savingsStats.deviceId,
        ...params,
      });
      if (remoteStats) {
        setSavingsStats(remoteStats);
        await saveSavingsStats(remoteStats);
      }
    }
  };

  // Apple Watch / Wear OS értesítés gombok kezelése
  useEffect(() => {
    if (Platform.OS === "web") return;
    let sub: Notifications.EventSubscription | null = null;
    try {
      sub = Notifications.addNotificationResponseReceivedListener((response) => {
        const actionId = response.actionIdentifier;
        const data = (response.notification.request.content.data || {}) as {
          storeId?: string;
          storeName?: string;
          couponId?: string;
          couponCode?: string;
          savedHuf?: number;
        };

        if (actionId === WATCH_ACTION_OPEN_ONLINE) {
          setActiveTab("online");
          return;
        }
        if (actionId === WATCH_ACTION_SNOOZE_12H && data.storeId) {
          const target = stores.find((s) => s.id === data.storeId);
          if (target) handleSnoozeStore12h(target);
          return;
        }
        if (actionId === WATCH_ACTION_REDEEM_QUICK && data.couponId && data.storeName) {
          handleRedeem({
            couponId: data.couponId,
            storeName: data.storeName,
            couponCode: data.couponCode || "WATCH",
            savedHuf: Number(data.savedHuf || 1500),
          });
          return;
        }
        if (
          (actionId === WATCH_ACTION_OPEN_COUPON ||
            actionId === Notifications.DEFAULT_ACTION_IDENTIFIER) &&
          data.storeId
        ) {
          setActiveTab("radar");
          setSelectedStoreId(data.storeId);
        }
      });
    } catch {
      // Ignore on unsupported web targets
    }
    return () => {
      sub?.remove();
    };
  }, [stores]);

  const handleAddLoyaltyCard = async (input: {
    brandName: string;
    cardNumber: string;
    accentHex?: string;
    note?: string;
  }) => {
    const card = createLoyaltyCard(input);
    const next = [card, ...loyaltyCards];
    setLoyaltyCards(next);
    await saveLoyaltyCards(next);
  };

  const handleDeleteLoyaltyCard = async (cardId: string) => {
    const next = loyaltyCards.filter((c) => c.id !== cardId);
    setLoyaltyCards(next);
    await saveLoyaltyCards(next);
  };

  const handleClearAllLocalData = async () => {
    try {
      await AsyncStorage.multiRemove([
        "kupongo.loyalty.cards.v1",
        "kupongo.savings.stats.v1",
        "kupongo.radar.settings.v1",
        "kupongo.alert.cooldowns.v1",
        "kupongo.onboarding.done.v1",
        "kupongo.saved.online.ids.v1",
        "kupongo.custom.online.coupons.v1",
      ]);
    } catch {
      // ignore storage clear error
    }
    const emptyStats: SavingsStats = {
      ...DEFAULT_SAVINGS_STATS,
      totalSavedHuf: 0,
      xp: 0,
      redemptionsCount: 0,
      votesCount: 0,
      submissionsCount: 0,
      recentRedemptions: [],
    };
    setLoyaltyCards([]);
    setSavedIds([]);
    setSavingsStats(emptyStats);
    setSettings(DEFAULT_RADAR_SETTINGS);
    setAlertCooldowns({});
    setCooldownMutedMessage(null);
    setOnlineCoupons(VERIFIED_ONLINE_COUPONS);
    await saveLoyaltyCards([]);
    await saveSavingsStats(emptyStats);
    await saveSavedCouponIds([]);
    await saveCustomCoupons([]);
    await saveRadarSettings(DEFAULT_RADAR_SETTINGS);
  };

  const selectedStoreObj = useMemo(() => {
    if (!selectedStoreId) return null;
    return proximities.find((p) => p.store.id === selectedStoreId) ?? null;
  }, [selectedStoreId, proximities]);

  const matchingLoyaltyCard = useMemo(
    () =>
      findMatchingLoyaltyCardForStore(
        selectedStoreObj?.store ?? null,
        loyaltyCards
      ),
    [selectedStoreObj, loyaltyCards]
  );

  const watchStoreObj = useMemo(() => {
    if (!watchPreviewStoreId) return null;
    return (
      proximities.find((p) => p.store.id === watchPreviewStoreId)?.store ??
      proximities[0]?.store ??
      null
    );
  }, [watchPreviewStoreId, proximities]);

  const watchMatchingLoyalty = useMemo(
    () => findMatchingLoyaltyCardForStore(watchStoreObj, loyaltyCards),
    [watchStoreObj, loyaltyCards]
  );

  const savedCoupons = useMemo(
    () => onlineCoupons.filter((c) => savedIds.includes(c.id)),
    [onlineCoupons, savedIds]
  );

  return (
    <SafeAreaProvider>
      <View
        style={[
          styles.webBackdrop,
          isDesktopWeb && styles.webBackdropDesktop,
        ]}
      >
        <SafeAreaView
          style={[
            styles.safeArea,
            isDesktopWeb && !showWatchInterface && styles.webAppShell,
          ]}
          edges={showWatchInterface ? [] : ["top", "bottom"]}
        >
          <StatusBar style="light" />

          {showWatchInterface ? (
            <WatchModeScreen
              isRoundWatch={androidWatchInfo.isRound}
              isHardwareWatch={isHardwareWatch}
              isLocatingGps={isLocatingGps}
              proximities={proximities}
              loyaltyCards={loyaltyCards}
              stats={savingsStats}
              onRefreshGps={handleUseLiveGps}
              onRedeemCoupon={(store, coupon) =>
                handleRedeem({
                  couponId: coupon.id,
                  storeName: store.name,
                  couponCode: coupon.code,
                  savedHuf:
                    coupon.estimatedSavingHuf ??
                    estimateSavingFromBadge(coupon.discountBadge, coupon.minSpendHuf),
                })
              }
              onSnoozeStore={handleSnoozeStore12h}
              onExitWatchMode={
                manualWatchMode && !isHardwareWatch
                  ? () => setManualWatchMode(false)
                  : undefined
              }
            />
          ) : (
            <>
              {/* Finomított Sunset Header */}
          <LinearGradient
            colors={GTA6_THEME.gradients.sunsetHeader}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.headerBrand}>
              <Text
                style={[
                  styles.brandTitle,
                  winWidth < 380 && styles.brandTitleCompact,
                ]}
                numberOfLines={1}
              >
                KUPONGO
              </Text>
              <View style={styles.brandSubRow}>
                <View style={styles.headerLiveDot} />
                <Text style={styles.brandSub} numberOfLines={1}>
                  MAGYAR KUPON RADAR
                </Text>
              </View>
            </View>
            <TouchableOpacity
              activeOpacity={0.88}
              style={[styles.headerBadge, GTA6_THEME.shadows.glowTurquoise]}
              onPress={() => setActiveTab("wallet")}
            >
              <Text style={styles.headerBadgeText} numberOfLines={1}>
                💳 KÁRTYATÁRCA
              </Text>
              <Text style={styles.headerRankText} numberOfLines={1}>
                {loyaltyCards.length} kártya · {savedIds.length} kupon →
              </Text>
            </TouchableOpacity>
          </LinearGradient>

          {/* 2px Finomított Horizont Csík */}
          <LinearGradient
            colors={[
              GTA6_THEME.colors.turquoise,
              GTA6_THEME.colors.hotPink,
              GTA6_THEME.colors.gold,
            ] as const}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.horizonLine}
          />

          {/* Belépési Geofence Értesítő Sáv */}
          <GeofenceBanner
            alert={activeAlert}
            onPress={() => {
              if (activeAlert) setSelectedStoreId(activeAlert.storeId);
            }}
            onDismiss={() => setActiveAlert(null)}
          />

          {/* Aktív képernyő */}
          <View style={styles.main}>
            {activeTab === "radar" && (
              <RadarScreen
                userLat={userCoords.lat}
                userLng={userCoords.lng}
                gpsMode={gpsMode}
                gpsStatusLabel={gpsStatusLabel}
                gpsErrorMessage={gpsErrorMessage}
                isLocatingGps={isLocatingGps}
                isLoadingRealStores={isLoadingRealStores}
                radiusMeters={settings.radiusMeters}
                proximities={proximities}
                mallSummary={mallSummary}
                onlyMallFilter={onlyMallFilter}
                onToggleMallFilter={() => setOnlyMallFilter((p) => !p)}
                cooldownHours={settings.cooldownHours}
                cooldownMutedMessage={cooldownMutedMessage}
                onClearCooldowns={handleClearCooldowns}
                onTeleportMall={handleTeleportMall}
                onUseLiveGps={handleUseLiveGps}
                onOpenWatchPreview={() =>
                  setWatchPreviewStoreId(
                    activeAlert?.storeId ?? proximities[0]?.store.id ?? "store-rossmann"
                  )
                }
                onOpenOnboarding={() => setShowOnboarding(true)}
                onSimulateEnterStore={handleSimulateEnterStore}
                onOpenStore={(id) => setSelectedStoreId(id)}
              />
            )}

            {activeTab === "online" && (
              <OnlineScreen
                coupons={onlineCoupons}
                savedIds={savedIds}
                copiedCode={copiedCode}
                lastSyncIso={lastSyncIso}
                isSyncing={isSyncing}
                onRefresh={handleRefreshOnline}
                onCopyCode={(c) => handleCopyCode(c.code)}
                onToggleSave={handleToggleSave}
                onVote={handleVote}
                onRedeem={(c) =>
                  handleRedeem({
                    couponId: c.id,
                    storeName: c.storeName,
                    couponCode: c.code,
                    savedHuf:
                      c.estimatedSavingHuf ??
                      estimateSavingFromBadge(c.discountLabel, c.minSpendHuf),
                  })
                }
              />
            )}

            {activeTab === "wallet" && (
              <WalletScreen
                stats={savingsStats}
                loyaltyCards={loyaltyCards}
                savedCoupons={savedCoupons}
                savedIds={savedIds}
                copiedCode={copiedCode}
                settings={settings}
                prefillCardRequest={prefillCardRequest}
                onUpdateSettings={handleUpdateSettings}
                onClearCooldowns={handleClearCooldowns}
                onClearAllLocalData={handleClearAllLocalData}
                onOpenLoyaltyCard={(card) => setSelectedLoyaltyCard(card)}
                onOpenScanner={() => setShowScanner(true)}
                onOpenOnboarding={() => setShowOnboarding(true)}
                onAddLoyaltyCard={handleAddLoyaltyCard}
                onDeleteLoyaltyCard={handleDeleteLoyaltyCard}
                onCopyCode={(c) => handleCopyCode(c.code)}
                onToggleSave={handleToggleSave}
                onVote={handleVote}
                onRedeemOnlineCoupon={(c) =>
                  handleRedeem({
                    couponId: c.id,
                    storeName: c.storeName,
                    couponCode: c.code,
                    savedHuf:
                      c.estimatedSavingHuf ??
                      estimateSavingFromBadge(c.discountLabel, c.minSpendHuf),
                  })
                }
                onSubmitCoupon={handleSubmitCoupon}
              />
            )}
          </View>

          {/* Lebegő Neon Alsó Dokk */}
          <View style={[styles.tabBar, GTA6_THEME.shadows.glowPink]}>
            <TouchableOpacity
              style={styles.tabBtn}
              activeOpacity={0.88}
              onPress={() => setActiveTab("radar")}
            >
              {activeTab === "radar" ? (
                <LinearGradient
                  colors={GTA6_THEME.gradients.tabActive}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.tabBtnInner}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      winWidth < 360 && styles.tabLabelCompact,
                      styles.tabLabelActive,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    📡 Radar
                  </Text>
                </LinearGradient>
              ) : (
                <View style={styles.tabBtnInner}>
                  <Text
                    style={[styles.tabLabel, winWidth < 360 && styles.tabLabelCompact]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    📡 Radar
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tabBtn}
              activeOpacity={0.88}
              onPress={() => setActiveTab("online")}
            >
              {activeTab === "online" ? (
                <LinearGradient
                  colors={GTA6_THEME.gradients.tabActive}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.tabBtnInner}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      winWidth < 360 && styles.tabLabelCompact,
                      styles.tabLabelActive,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    ⚡ Online
                  </Text>
                </LinearGradient>
              ) : (
                <View style={styles.tabBtnInner}>
                  <Text
                    style={[styles.tabLabel, winWidth < 360 && styles.tabLabelCompact]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    ⚡ Online
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tabBtn}
              activeOpacity={0.88}
              onPress={() => setActiveTab("wallet")}
            >
              {activeTab === "wallet" ? (
                <LinearGradient
                  colors={GTA6_THEME.gradients.tabActive}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.tabBtnInner}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      winWidth < 360 && styles.tabLabelCompact,
                      styles.tabLabelActive,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    💳 Tárca ({savedIds.length + loyaltyCards.length})
                  </Text>
                </LinearGradient>
              ) : (
                <View style={styles.tabBtnInner}>
                  <Text
                    style={[styles.tabLabel, winWidth < 360 && styles.tabLabelCompact]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    💳 Tárca ({savedIds.length + loyaltyCards.length})
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Üzlet részletező modal */}
          <StoreDetailModal
            store={selectedStoreObj?.store ?? null}
            distanceMeters={selectedStoreObj?.distanceMeters ?? null}
            copiedCode={copiedCode}
            matchingLoyaltyCard={matchingLoyaltyCard}
            onOpenLoyaltyCard={(card) => {
              setSelectedStoreId(null);
              setSelectedLoyaltyCard(card);
            }}
            onAddLoyaltyCardForStore={(store) => {
              const preset = inferLoyaltyPresetForStore(store.name) ?? store.name;
              setPrefillCardRequest({ brandName: preset, requestId: Date.now() });
              setSelectedStoreId(null);
              setActiveTab("wallet");
            }}
            onOpenWatchPreview={(store) => {
              setSelectedStoreId(null);
              setWatchPreviewStoreId(store.id);
            }}
            onClose={() => setSelectedStoreId(null)}
            onCopyStoreCoupon={(c: StoreCoupon) => handleCopyCode(c.code)}
            onRedeemStoreCoupon={(store, c) =>
              handleRedeem({
                couponId: c.id,
                storeName: store.name,
                couponCode: c.code,
                savedHuf:
                  c.estimatedSavingHuf ??
                  estimateSavingFromBadge(c.discountBadge, c.minSpendHuf),
              })
            }
            onJumpToSubmit={() => setActiveTab("wallet")}
          />

          {/* Teljes képernyős Törzsvásárlói kártya vonalkód modal */}
          <LoyaltyCardModal
            card={selectedLoyaltyCard}
            onClose={() => setSelectedLoyaltyCard(null)}
          />

          {/* Vonalkód szkenner modal */}
          <CardScannerModal
            visible={showScanner}
            onClose={() => setShowScanner(false)}
            onScannedCard={handleAddLoyaltyCard}
          />

          {/* Apple Watch / Wear OS & Wallet Pass előnézet */}
          <WatchPreviewModal
            visible={Boolean(watchPreviewStoreId)}
            store={watchStoreObj}
            matchingLoyaltyCard={watchMatchingLoyalty}
            totalSavedHuf={savingsStats.totalSavedHuf}
            onClose={() => setWatchPreviewStoreId(null)}
            onRedeemFromWatch={(store, coupon) =>
              handleRedeem({
                couponId: coupon.id,
                storeName: store.name,
                couponCode: coupon.code,
                savedHuf:
                  coupon.estimatedSavingHuf ??
                  estimateSavingFromBadge(coupon.discountBadge, coupon.minSpendHuf),
              })
            }
            onSnoozeFromWatch={handleSnoozeStore12h}
            onOpenWatchInterface={() => {
              setWatchPreviewStoreId(null);
              setManualWatchMode(true);
            }}
          />

          {/* App Store & Google Play 3-lépéses engedély varázsló */}
          <PermissionOnboardingModal
            visible={showOnboarding}
            onComplete={async (perms) => {
              setShowOnboarding(false);
              await saveOnboardingDone(true);
              await startLiveGpsTracking(perms);
            }}
            onSkipDemo={async () => {
              setShowOnboarding(false);
              await saveOnboardingDone(true);
            }}
          />
            </>
          )}
        </SafeAreaView>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  webBackdrop: {
    flex: 1,
    width: "100%",
    backgroundColor: GTA6_THEME.colors.bgMidnight,
    alignItems: "stretch",
    overflow: "hidden",
  },
  webBackdropDesktop: {
    backgroundColor: "#04030A",
    alignItems: "center",
  },
  safeArea: {
    flex: 1,
    width: "100%",
    minWidth: 0,
    overflow: "hidden",
    backgroundColor: GTA6_THEME.colors.bgMidnight,
  },
  webAppShell: {
    maxWidth: 460,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
  },
  header: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  headerBrand: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  brandTitleCompact: {
    fontSize: 20,
    letterSpacing: 1,
  },
  brandSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  headerLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    flexShrink: 0,
    backgroundColor: GTA6_THEME.colors.turquoise,
  },
  brandSub: {
    color: "rgba(245, 243, 247, 0.86)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    flexShrink: 1,
  },
  headerBadge: {
    flexShrink: 0,
    backgroundColor: "rgba(10, 11, 18, 0.78)",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: "flex-end",
  },
  headerBadgeText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "900",
  },
  headerRankText: {
    color: GTA6_THEME.colors.gold,
    fontSize: 9,
    fontWeight: "800",
    marginTop: 1,
  },
  horizonLine: {
    height: 2,
    width: "100%",
  },
  main: {
    flex: 1,
    width: "100%",
    minWidth: 0,
    overflow: "hidden",
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: GTA6_THEME.colors.bgGlass,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    borderRadius: 22,
    marginHorizontal: 12,
    marginBottom: Platform.OS === "web" ? 10 : 6,
    padding: 6,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    borderRadius: 16,
    overflow: "hidden",
  },
  tabBtnInner: {
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  tabLabel: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "800",
  },
  tabLabelCompact: {
    fontSize: 11,
  },
  tabLabelActive: {
    color: GTA6_THEME.colors.textIvory,
    fontWeight: "900",
  },
});
