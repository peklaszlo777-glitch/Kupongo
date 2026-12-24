import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { AppErrorBoundary } from "./src/components/AppErrorBoundary";
import { AppIcon } from "./src/components/AppIcon";
import { LiquidGlassView, PressableScale } from "./src/components/AppleUI";
import { CardUploadModal } from "./src/components/CardUploadModal";
import { KupongoTetrisModal } from "./src/components/KupongoTetrisModal";
import { LoyaltyCardModal } from "./src/components/LoyaltyCardModal";
import { PermissionOnboardingModal } from "./src/components/PermissionOnboardingModal";
import { StoreDetailModal } from "./src/components/StoreDetailModal";
import { WatchPreviewModal } from "./src/components/WatchPreviewModal";
import { ProfileScreen } from "./src/screens/ProfileScreen";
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
  evaluateCouponStatus,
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
  DEFAULT_FEATURE_FLAGS,
  isTetrisAvailable,
  KupongoFeatureFlags,
  loadCachedFeatureFlags,
  loadLocalTetrisPreview,
  refreshFeatureFlags,
  saveLocalTetrisPreview,
} from "./src/services/featureFlagsService";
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
  reconcilePendingGeofenceDwells,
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
  clearSmartArrivalData,
  processSmartArrivalLocation,
  saveSmartArrivalStores,
  sendSmartArrivalCardTestNotification,
  startSmartArrivalBackgroundUpdates,
  stopSmartArrivalBackgroundUpdates,
} from "./src/services/smartArrivalService";
import {
  fetchRealNearbyStores,
  refreshChainCouponRules,
} from "./src/services/nearbyOsmService";
import { TETRIS_BEST_KEY } from "./src/services/tetrisEngine";
import { deleteStoredLoyaltyImage } from "./src/services/loyaltyImageStorage";
import {
  exportWalletBackupToFile,
  importWalletBackupFromFile,
} from "./src/services/walletBackupService";
import {
  awardXpLocally,
  createLoyaltyCard,
  DEFAULT_SAVINGS_STATS,
  estimateSavingFromBadge,
  findMatchingLoyaltyCardForStore,
  getStoresWithMatchingLoyaltyCards,
  loadLoyaltyCards,
  loadSavingsStats,
  recordRedemptionLocally,
  saveLoyaltyCards,
  saveSavingsStats,
  removeLoyaltyCardWithAsset,
  updateLoyaltyCard,
} from "./src/services/walletService";
import { buildRadarMapStoreCandidates } from "./src/services/storeCardMatching";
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

type TabKey = "radar" | "online" | "wallet" | "profile";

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
  const [mapNearbyStores, setMapNearbyStores] = useState<RetailStore[]>([]);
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

  const [onlineCoupons, setOnlineCoupons] = useState<OnlineCoupon[]>(() =>
    VERIFIED_ONLINE_COUPONS.map(evaluateCouponStatus).filter(
      (c) => c.status === "verified"
    )
  );
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [lastSyncIso, setLastSyncIso] = useState<string>(new Date().toISOString());
  const [isSyncing, setIsSyncing] = useState(false);

  const [loyaltyCards, setLoyaltyCards] = useState<LoyaltyCard[]>([]);
  const [loyaltyCardsLoaded, setLoyaltyCardsLoaded] = useState(false);
  const [selectedLoyaltyCard, setSelectedLoyaltyCard] = useState<LoyaltyCard | null>(
    null
  );
  const [cardEditorRequest, setCardEditorRequest] = useState<{
    editingCard: LoyaltyCard | null;
    initialBrandName: string | null;
    requestId: number;
  } | null>(null);
  const [boostBrightnessOnCardOpen, setBoostBrightnessOnCardOpen] = useState(false);
  const [savingsStats, setSavingsStats] = useState<SavingsStats>(DEFAULT_SAVINGS_STATS);
  const [featureFlags, setFeatureFlags] = useState<KupongoFeatureFlags>(
    DEFAULT_FEATURE_FLAGS
  );
  const [localTetrisPreview, setLocalTetrisPreview] = useState(false);
  const [showTetrisModal, setShowTetrisModal] = useState(false);
  const [tetrisBestScore, setTetrisBestScore] = useState(0);

  const lastCheckedZoneRef = useRef<string | null>(null);
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const webWatchCleanupRef = useRef<(() => void) | null>(null);
  const lastOsmFetchRef = useRef<{ lat: number; lng: number } | null>(null);
  const backgroundPermissionGrantedRef = useRef(false);
  const foregroundPermissionGrantedRef = useRef(false);
  const gpsModeRef = useRef<"demo" | "live">(gpsMode);
  const smartArrivalTaskActiveRef = useRef(false);
  const loyaltyCardsRef = useRef<LoyaltyCard[]>(loyaltyCards);
  const settingsRef = useRef<RadarSettings>(settings);
  const mapRelevantStoresRef = useRef<RetailStore[]>([]);

  useEffect(() => {
    gpsModeRef.current = gpsMode;
  }, [gpsMode]);

  useEffect(() => {
    loyaltyCardsRef.current = loyaltyCards;
  }, [loyaltyCards]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const syncSmartArrivalBackgroundTracking = async (options?: {
    cards?: LoyaltyCard[];
    candidateStores?: RetailStore[];
    nextSettings?: RadarSettings;
    live?: boolean;
  }) => {
    if (Platform.OS === "web") return;
    const cards = options?.cards ?? loyaltyCards;
    const candidateStores =
      options?.candidateStores ??
      buildRadarMapStoreCandidates(mapNearbyStores, HUNGARIAN_STORES, cards);
    const nextSettings = options?.nextSettings ?? settings;
    const live = options?.live ?? gpsMode === "live";
    await saveSmartArrivalStores(candidateStores);
    const hasMatchingStore =
      getStoresWithMatchingLoyaltyCards(candidateStores, cards).length > 0;

    if (
      live &&
      nextSettings.smartArrivalEnabled &&
      nextSettings.backgroundAlertsEnabled &&
      backgroundPermissionGrantedRef.current &&
      hasMatchingStore
    ) {
      smartArrivalTaskActiveRef.current =
        await startSmartArrivalBackgroundUpdates();
      return;
    }

    await stopSmartArrivalBackgroundUpdates();
    smartArrivalTaskActiveRef.current = false;
  };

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
        cachedFlags,
        savedLocalPreview,
        savedTetrisBestRaw,
      ] = await Promise.all([
        loadRadarSettings(),
        loadSavedCouponIds(),
        loadCustomCoupons(),
        loadLoyaltyCards(),
        loadSavingsStats(),
        loadAlertCooldowns(),
        loadOnboardingDone(),
        loadCachedFeatureFlags(),
        loadLocalTetrisPreview(),
        AsyncStorage.getItem(TETRIS_BEST_KEY).catch(() => null),
      ]);

      setSettings(loadedSettings);
      setSavedIds(loadedSaved);
      setLoyaltyCards(loadedCards);
      setLoyaltyCardsLoaded(true);
      setSavingsStats(loadedStats);
      setAlertCooldowns(loadedCooldowns);
      setFeatureFlags(cachedFlags);
      setLocalTetrisPreview(savedLocalPreview);
      setTetrisBestScore(Number(savedTetrisBestRaw || 0) || 0);

      if (!onboardingDone && !androidWatchInfo.isWatch && !isSmallWatchScreen) {
        setShowOnboarding(true);
      } else if (Platform.OS === "web") {
        if (typeof navigator !== "undefined" && "geolocation" in navigator) {
          startLiveGpsTracking({
            foreground: true,
            background: false,
            cards: loadedCards,
            radarSettings: loadedSettings,
          });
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
            startLiveGpsTracking({
              foreground: true,
              background: bgGranted,
              cards: loadedCards,
              radarSettings: loadedSettings,
            });
          }
        } catch {
          // ignore
        }
      }

      const activeBundledOnline = VERIFIED_ONLINE_COUPONS.map(
        evaluateCouponStatus
      ).filter((c) => c.status === "verified");
      const initialOnline =
        loadedCustom.length > 0
          ? [...loadedCustom, ...activeBundledOnline]
          : activeBundledOnline;
      if (loadedCustom.length > 0) {
        setOnlineCoupons(initialOnline);
      }

      // Háttérben frissíti a távoli bolti hűségprogram/kupon szabályokat és feature kapcsolókat.
      refreshChainCouponRules().catch(() => {});
      refreshFeatureFlags()
        .then((nextFlags) => setFeatureFlags(nextFlags))
        .catch(() => {});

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

  // App visszatérésekor (pl. Rendszerbeállítások után) automatikus engedély-újraellenőrzés és szabályfrissítés.
  useEffect(() => {
    if (Platform.OS === "web") return;
    let lastState = AppState.currentState;
    const sub = AppState.addEventListener("change", (nextState) => {
      const cameToForeground =
        (lastState === "background" || lastState === "inactive") &&
        nextState === "active";
      lastState = nextState;
      if (!cameToForeground) return;

      refreshChainCouponRules().catch(() => {});
      refreshFeatureFlags()
        .then((nextFlags) => setFeatureFlags(nextFlags))
        .catch(() => {});
      (async () => {
        try {
          const fg = await Location.getForegroundPermissionsAsync();
          if (fg.status !== "granted") return;
          let bgGranted = false;
          try {
            const bg = await Location.getBackgroundPermissionsAsync();
            bgGranted = bg.status === "granted";
          } catch {
            bgGranted = false;
          }
          const prevFg = foregroundPermissionGrantedRef.current;
          const prevBg = backgroundPermissionGrantedRef.current;
          foregroundPermissionGrantedRef.current = true;
          backgroundPermissionGrantedRef.current = bgGranted;
          if (!locationSubRef.current && (!prevFg || gpsModeRef.current === "live")) {
            await startLiveGpsTracking({
              foreground: true,
              background: bgGranted,
              cards: loyaltyCardsRef.current,
              radarSettings: settingsRef.current,
            });
          } else if (gpsModeRef.current === "live" && bgGranted !== prevBg) {
            await syncSmartArrivalBackgroundTracking({
              cards: loyaltyCardsRef.current,
              candidateStores: mapRelevantStoresRef.current,
              nextSettings: settingsRef.current,
              live: true,
            });
          }
        } catch {
          // ignore permission check failures on resume
        }
      })();
    });
    return () => sub.remove();
  }, []);

  // Android hardveres Vissza gomb: előbb a nyitott lapot/modalt zárja be, majd a Radar fülre tér vissza.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (showTetrisModal) {
        setShowTetrisModal(false);
        return true;
      }
      if (selectedLoyaltyCard) {
        setSelectedLoyaltyCard(null);
        setBoostBrightnessOnCardOpen(false);
        return true;
      }
      if (cardEditorRequest) {
        setCardEditorRequest(null);
        return true;
      }
      if (watchPreviewStoreId) {
        setWatchPreviewStoreId(null);
        return true;
      }
      if (selectedStoreId) {
        setSelectedStoreId(null);
        return true;
      }
      if (showOnboarding) {
        setShowOnboarding(false);
        return true;
      }
      if (manualWatchMode && !isHardwareWatch) {
        setManualWatchMode(false);
        return true;
      }
      if (activeTab !== "radar") {
        setActiveTab("radar");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [
    showTetrisModal,
    selectedLoyaltyCard,
    cardEditorRequest,
    watchPreviewStoreId,
    selectedStoreId,
    showOnboarding,
    manualWatchMode,
    isHardwareWatch,
    activeTab,
  ]);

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
        const candidateStores = buildRadarMapStoreCandidates(
          res.stores,
          HUNGARIAN_STORES,
          loyaltyCards
        );
        await saveSmartArrivalStores(candidateStores);
        await syncSmartArrivalBackgroundTracking({
          candidateStores,
          live: gpsMode === "live",
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [settings.apiBaseUrl, userCoords.lat, userCoords.lng, settings.radiusMeters, loyaltyCards]);

  const couponOnlyStores = useMemo(
    () => stores.filter((s) => s.coupons.length > 0),
    [stores]
  );

  const realLoyaltyCards = useMemo(
    () => loyaltyCards.filter((card) => card.isDemo !== true),
    [loyaltyCards]
  );

  const mapRelevantStores = useMemo(
    () =>
      buildRadarMapStoreCandidates(
        mapNearbyStores,
        HUNGARIAN_STORES,
        realLoyaltyCards
      ),
    [mapNearbyStores, realLoyaltyCards]
  );

  useEffect(() => {
    mapRelevantStoresRef.current = mapRelevantStores;
  }, [mapRelevantStores]);

  const mapProximities = useMemo(
    () =>
      evaluateStoreProximity(
        userCoords.lat,
        userCoords.lng,
        mapRelevantStores,
        settings.radiusMeters
      ),
    [userCoords.lat, userCoords.lng, mapRelevantStores, settings.radiusMeters]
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

  // A mentett kártyás üzletek korai kupont jelző útvonalát a Smart Arrival váltja ki.
  useEffect(() => {
    if (gpsMode !== "live") return;
    const insideCouponStores = proximities.filter(
      (p) => p.insideZone && p.hasCoupons
    );
    const activeAlertMatchesCard = insideCouponStores.some(
      (p) =>
        p.store.id === activeAlert?.storeId &&
        Boolean(findMatchingLoyaltyCardForStore(p.store, realLoyaltyCards))
    );
    if (activeAlertMatchesCard) setActiveAlert(null);
    const inside = insideCouponStores.find(
      (p) => !findMatchingLoyaltyCardForStore(p.store, realLoyaltyCards)
    );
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
    activeAlert,
    realLoyaltyCards,
  ]);

  const refreshRealStoresAround = async (
    lat: number,
    lng: number,
    force = false,
    accuracy?: number | null,
    cards: LoyaltyCard[] = loyaltyCardsRef.current
  ): Promise<RetailStore[]> => {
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
      return buildRadarMapStoreCandidates(
        mapNearbyStores,
        HUNGARIAN_STORES,
        cards
      );
    }

    lastOsmFetchRef.current = { lat, lng };
    setIsLoadingRealStores(true);
    try {
      const customCardKeywords = cards
        .filter((card) => card.isDemo !== true)
        .flatMap((card) => [card.brandName, ...card.matchKeywords]);
      const osmRes = await fetchRealNearbyStores(
        lat,
        lng,
        500,
        force,
        customCardKeywords
      );
      const effAcc = accuracy === undefined ? liveGpsAccuracy : accuracy;
      const coordStr = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      const accStr = effAcc ? ` (±${Math.round(effAcc)} m)` : "";
      const areaPrefix = osmRes.areaLabel ? `${osmRes.areaLabel} • ` : "";
      const currentSettings = settingsRef.current;

      if (osmRes.stores.length > 0) {
        const liveStores = osmRes.stores.filter((s) => s.coupons.length > 0);
        const candidateStores = buildRadarMapStoreCandidates(
          osmRes.stores,
          HUNGARIAN_STORES,
          cards
        );
        setMapNearbyStores(osmRes.stores);
        await saveSmartArrivalStores(candidateStores);
        setStores(liveStores);
        await syncSmartArrivalBackgroundTracking({
          cards,
          candidateStores,
          nextSettings: currentSettings,
          live: true,
        });
        if (
          Platform.OS !== "web" &&
          backgroundPermissionGrantedRef.current &&
          currentSettings.backgroundAlertsEnabled &&
          liveStores.length > 0
        ) {
          await syncDynamicGeofences(
            lat,
            lng,
            liveStores,
            currentSettings.radiusMeters
          );
        }
        setGpsStatusLabel(
          `${areaPrefix}${coordStr}${accStr} • ${liveStores.length} kuponos közeli bolt`
        );
        return candidateStores;
      } else {
        const candidateStores = buildRadarMapStoreCandidates(
          [],
          HUNGARIAN_STORES,
          cards
        );
        setMapNearbyStores([]);
        await saveSmartArrivalStores(candidateStores);
        setStores([]);
        await syncSmartArrivalBackgroundTracking({
          cards,
          candidateStores,
          nextSettings: currentSettings,
          live: true,
        });
        setGpsStatusLabel(
          candidateStores.length > 0
            ? `${areaPrefix}Valódi GPS: ${coordStr}${accStr} • OSM-találat nincs; ${candidateStores.length} helyi, kártyához illeszkedő üzletet használok`
            : `${areaPrefix}Valódi GPS: ${coordStr}${accStr} • 3 km-en belül nem találtam üzletadatot`
        );
        return candidateStores;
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
    cards?: LoyaltyCard[];
    radarSettings?: RadarSettings;
  }) => {
    const activeCards = perms.cards ?? loyaltyCardsRef.current;
    const activeSettings = perms.radarSettings ?? settingsRef.current;
    if (!perms.foreground) {
      foregroundPermissionGrantedRef.current = false;
      backgroundPermissionGrantedRef.current = false;
      smartArrivalTaskActiveRef.current = false;
      await stopSmartArrivalBackgroundUpdates();
      await stopStoreGeofences();
      const msg = perms.errorMessage || "Helymeghatározás engedély megtagadva.";
      setActiveAlert(null);
      setGpsStatusLabel("Budapest Westend környéke (alapértelmezett helyszín)");
      setGpsErrorMessage(msg);
      return;
    }

    locationSubRef.current?.remove();
    locationSubRef.current = null;
    webWatchCleanupRef.current?.();
    webWatchCleanupRef.current = null;

    setActiveAlert(null);
    setCooldownMutedMessage(null);
    setMapNearbyStores([]);
    setGpsErrorMessage(null);
    lastCheckedZoneRef.current = null;
    setIsLocatingGps(true);
    foregroundPermissionGrantedRef.current = true;
    backgroundPermissionGrantedRef.current = perms.background;

    if (Platform.OS === "web") {
      setGpsStatusLabel("Valódi GPS koordináta lekérése...");
      try {
        const current = perms.initialCoords ?? (await getWebBrowserPosition());
        setGpsMode("live");
        setLiveGpsAccuracy(current.accuracy);
        setUserCoords({ lat: current.lat, lng: current.lng });
        setOnlyMallFilter(false);
        const accuracyLabel =
          current.accuracy === null
            ? " (pontosság nem ismert)"
            : ` (±${Math.round(current.accuracy)} m)`;
        setGpsStatusLabel(
          `Valódi GPS: ${current.lat.toFixed(4)}, ${current.lng.toFixed(4)}${accuracyLabel} — közeli boltok keresése...`
        );

        await refreshRealStoresAround(
          current.lat,
          current.lng,
          true,
          current.accuracy,
          activeCards
        );
        await processSmartArrivalLocation(
          {
            coords: {
              latitude: current.lat,
              longitude: current.lng,
              accuracy: current.accuracy,
            },
            timestamp: Date.now(),
          },
          false
        );

        webWatchCleanupRef.current = watchWebBrowserPosition((loc) => {
          setLiveGpsAccuracy(loc.accuracy);
          setUserCoords({ lat: loc.lat, lng: loc.lng });
          refreshRealStoresAround(
            loc.lat,
            loc.lng,
            false,
            loc.accuracy,
            loyaltyCardsRef.current
          );
          processSmartArrivalLocation(
            {
              coords: {
                latitude: loc.lat,
                longitude: loc.lng,
                accuracy: loc.accuracy,
              },
              timestamp: Date.now(),
            },
            false
          );
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Engedélyezd a helymeghatározást a böngészőben, majd nyomj újra az Élő GPS gombra!";
        setActiveAlert(null);
        setGpsErrorMessage(msg);
        setGpsStatusLabel("Budapest Westend környéke (alapértelmezett helyszín)");
        setGpsMode("demo");
      } finally {
        setIsLocatingGps(false);
      }
      return;
    }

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
        setGpsMode("live");
        setUserCoords(fastCoords);
        setOnlyMallFilter(false);
        refreshRealStoresAround(
          fastCoords.lat,
          fastCoords.lng,
          false,
          fastAcc,
          activeCards
        );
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
      setGpsMode("live");
      setUserCoords(coords);
      setOnlyMallFilter(false);
      setGpsStatusLabel(
        `Valódi GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}${
          acc ? ` (±${Math.round(acc)} m)` : ""
        } — közeli boltok keresése...`
      );

      const currentNearbyStores = await refreshRealStoresAround(
        coords.lat,
        coords.lng,
        true,
        acc,
        activeCards
      );
      await syncSmartArrivalBackgroundTracking({
        cards: activeCards,
        candidateStores: currentNearbyStores,
        nextSettings: activeSettings,
        live: true,
      });
      await processSmartArrivalLocation(current, false);

      locationSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 0,
          timeInterval: 10_000,
        },
        (loc) => {
          const nextAcc = loc.coords.accuracy ?? undefined;
          if (nextAcc) setLiveGpsAccuracy(nextAcc);
          setUserCoords({
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
          });
          reconcilePendingGeofenceDwells(
            loc.coords.latitude,
            loc.coords.longitude,
            loc.timestamp
          );
          refreshRealStoresAround(
            loc.coords.latitude,
            loc.coords.longitude,
            false,
            nextAcc,
            loyaltyCardsRef.current
          );
          processSmartArrivalLocation(loc, false);
        }
      );

      if (activeSettings.backgroundAlertsEnabled && perms.background) {
        const couponStores = currentNearbyStores.filter((s) => s.coupons.length > 0);
        if (couponStores.length > 0) {
          await syncDynamicGeofences(
            coords.lat,
            coords.lng,
            couponStores,
            activeSettings.radiusMeters
          );
        }
      }
    } catch {
      const errMsg = "GPS hiba — ellenőrizd a helymeghatározás engedélyét.";
      backgroundPermissionGrantedRef.current = false;
      smartArrivalTaskActiveRef.current = false;
      await stopSmartArrivalBackgroundUpdates();
      await stopStoreGeofences();
      setActiveAlert(null);
      setGpsErrorMessage(errMsg);
      setGpsStatusLabel("Budapest Westend környéke (alapértelmezett helyszín)");
      setGpsMode("demo");
      setMapNearbyStores([]);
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
    backgroundPermissionGrantedRef.current = false;
    smartArrivalTaskActiveRef.current = false;
    await stopSmartArrivalBackgroundUpdates();
    await stopStoreGeofences();
    setGpsMode("demo");
    setMapNearbyStores([]);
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
    backgroundPermissionGrantedRef.current = false;
    smartArrivalTaskActiveRef.current = false;
    stopSmartArrivalBackgroundUpdates();
    stopStoreGeofences();
    saveSmartArrivalStores([]);
    setMapNearbyStores([]);
    setStores(HUNGARIAN_STORES.filter((s) => s.coupons.length > 0));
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
    await syncSmartArrivalBackgroundTracking({ nextSettings: next });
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
      refreshChainCouponRules().catch(() => {});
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

  const handleNotificationResponse = (response: Notifications.NotificationResponse) => {
    const actionId = response.actionIdentifier;
    const data = (response.notification.request.content.data || {}) as {
      storeId?: string;
      storeName?: string;
      couponId?: string;
      couponCode?: string;
      savedHuf?: number;
      cardId?: string;
      smartArrival?: boolean;
    };

    const latestCards = loyaltyCardsRef.current.filter(
      (candidate) => candidate.isDemo !== true
    );
    if (data.smartArrival && data.cardId) {
      const card = latestCards.find((candidate) => candidate.id === data.cardId);
      if (card) {
        setActiveTab("wallet");
        setBoostBrightnessOnCardOpen(true);
        setSelectedLoyaltyCard(card);
      } else if (data.storeId) {
        setActiveTab("radar");
        setSelectedStoreId(data.storeId);
      }
      return;
    }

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
      if (actionId === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        const targetStore =
          stores.find((s) => s.id === data.storeId) ??
          mapRelevantStoresRef.current.find((s) => s.id === data.storeId) ??
          HUNGARIAN_STORES.find((s) => s.id === data.storeId) ??
          null;
        const matchedCard = findMatchingLoyaltyCardForStore(
          targetStore,
          latestCards
        );
        if (matchedCard) {
          setActiveTab("wallet");
          setBoostBrightnessOnCardOpen(true);
          setSelectedLoyaltyCard(matchedCard);
          return;
        }
      }
      setActiveTab("radar");
      setSelectedStoreId(data.storeId);
    }
  };

  // Apple Watch / Wear OS értesítés gombok kezelése
  useEffect(() => {
    if (Platform.OS === "web" || !loyaltyCardsLoaded) return;
    let sub: Notifications.EventSubscription | null = null;
    try {
      Notifications.getLastNotificationResponseAsync().then((response) => {
        if (response) {
          handleNotificationResponse(response);
          Notifications.clearLastNotificationResponseAsync().catch(() => {});
        }
      });
      sub = Notifications.addNotificationResponseReceivedListener(
        handleNotificationResponse
      );
    } catch {
      // Ignore on unsupported web targets
    }
    return () => {
      sub?.remove();
    };
  }, [stores, loyaltyCards, loyaltyCardsLoaded]);

  const handleSaveLoyaltyCard = async (input: {
    id: string;
    brandName: string;
    imageUri: string;
    imageMimeType?: string;
    imageFileName?: string;
    note?: string;
    isEdit: boolean;
  }) => {
    const existing = loyaltyCards.find((card) => card.id === input.id);
    const card =
      input.isEdit && existing
        ? updateLoyaltyCard(existing, {
            brandName: input.brandName,
            imageUri: input.imageUri,
            imageMimeType: input.imageMimeType,
            imageFileName: input.imageFileName,
            note: input.note,
          })
        : createLoyaltyCard({
            id: input.id,
            brandName: input.brandName,
            imageUri: input.imageUri,
            imageMimeType: input.imageMimeType,
            imageFileName: input.imageFileName,
            note: input.note,
          });
    const next = existing
      ? loyaltyCards.map((current) => (current.id === input.id ? card : current))
      : [card, ...loyaltyCards];
    setLoyaltyCards(next);
    loyaltyCardsRef.current = next;
    await saveLoyaltyCards(next);
    if (gpsMode === "live") {
      await refreshRealStoresAround(
        userCoords.lat,
        userCoords.lng,
        true,
        liveGpsAccuracy,
        next
      );
    } else {
      await syncSmartArrivalBackgroundTracking({ cards: next });
    }
  };

  const handleDeleteLoyaltyCard = async (cardId: string) => {
    const next = await removeLoyaltyCardWithAsset(loyaltyCards, cardId);
    setLoyaltyCards(next);
    loyaltyCardsRef.current = next;
    if (selectedLoyaltyCard?.id === cardId) setSelectedLoyaltyCard(null);
    await syncSmartArrivalBackgroundTracking({ cards: next });
  };

  const requestCardUpload = (brandName?: string, editingCard?: LoyaltyCard | null) => {
    setCardEditorRequest({
      editingCard: editingCard ?? null,
      initialBrandName: brandName ?? null,
      requestId: Date.now(),
    });
  };

  const handleExportWalletBackup = async () => {
    return await exportWalletBackupToFile(loyaltyCardsRef.current, savedIds);
  };

  const handleImportWalletBackup = async () => {
    const result = await importWalletBackupFromFile(
      loyaltyCardsRef.current,
      savedIds
    );
    if (result.status !== "imported") {
      return result;
    }
    setLoyaltyCards(result.cards);
    loyaltyCardsRef.current = result.cards;
    setSavedIds(result.savedCouponIds);
    await saveLoyaltyCards(result.cards);
    await saveSavedCouponIds(result.savedCouponIds);
    if (gpsMode === "live") {
      await refreshRealStoresAround(
        userCoords.lat,
        userCoords.lng,
        true,
        liveGpsAccuracy,
        result.cards
      );
    } else {
      await syncSmartArrivalBackgroundTracking({ cards: result.cards });
    }
    return result;
  };

  const handleClearAllLocalData = async () => {
    await Promise.all(
      loyaltyCards.map((card) => deleteStoredLoyaltyImage(card.imageUri))
    );
    await clearSmartArrivalData();
    await stopSmartArrivalBackgroundUpdates();
    smartArrivalTaskActiveRef.current = false;
    backgroundPermissionGrantedRef.current = false;
    try {
      await AsyncStorage.multiRemove([
        "kupongo.loyalty.cards.v1",
        "kupongo.savings.stats.v1",
        "kupongo.radar.settings.v1",
        "kupongo.alert.cooldowns.v1",
        "kupongo.onboarding.done.v1",
        "kupongo.saved.online.ids.v1",
        "kupongo.custom.online.coupons.v1",
        "kupongo.tetris.local_preview.v1",
        TETRIS_BEST_KEY,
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
    loyaltyCardsRef.current = [];
    setSavedIds([]);
    setSavingsStats(emptyStats);
    setSettings(DEFAULT_RADAR_SETTINGS);
    setAlertCooldowns({});
    setCooldownMutedMessage(null);
    setOnlineCoupons(VERIFIED_ONLINE_COUPONS);
    setLocalTetrisPreview(false);
    setTetrisBestScore(0);
    setShowTetrisModal(false);
    await saveLoyaltyCards([]);
    await saveSavingsStats(emptyStats);
    await saveSavedCouponIds([]);
    await saveCustomCoupons([]);
    await saveRadarSettings(DEFAULT_RADAR_SETTINGS);
  };

  const selectedStoreObj = useMemo(() => {
    if (!selectedStoreId) return null;
    return (
      proximities.find((p) => p.store.id === selectedStoreId) ??
      mapProximities.find((p) => p.store.id === selectedStoreId) ??
      null
    );
  }, [selectedStoreId, proximities, mapProximities]);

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
      mapProximities.find((p) => p.store.id === watchPreviewStoreId)?.store ??
      proximities[0]?.store ??
      mapProximities[0]?.store ??
      null
    );
  }, [watchPreviewStoreId, proximities, mapProximities]);

  const watchMatchingLoyalty = useMemo(
    () => findMatchingLoyaltyCardForStore(watchStoreObj, loyaltyCards),
    [watchStoreObj, loyaltyCards]
  );

  const savedCoupons = useMemo(
    () => onlineCoupons.filter((c) => savedIds.includes(c.id)),
    [onlineCoupons, savedIds]
  );

  return (
    <AppErrorBoundary>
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
          <View style={styles.header}>
            <View style={styles.headerBrand}>
              <View style={styles.brandMark}>
                <View style={styles.brandDotPink} />
                <View style={styles.brandDotTurquoise} />
              </View>
              <Text
                style={[
                  styles.brandTitle,
                  winWidth < 360 && styles.brandTitleCompact,
                ]}
                numberOfLines={1}
              >
                Kupongo
              </Text>
            </View>

            <PressableScale
              haptic="selection"
              onPress={() => setActiveTab("wallet")}
              accessibilityLabel={`Mentett hűségkártyák: ${loyaltyCards.length}`}
              contentStyle={styles.headerBadge}
            >
              <AppIcon name="card" size={16} color={GTA6_THEME.colors.turquoise} />
              <Text
                style={[
                  styles.headerBadgeText,
                  GTA6_THEME.typography.tabular,
                ]}
              >
                {loyaltyCards.length}
              </Text>
            </PressableScale>
          </View>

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
                mapProximities={mapProximities}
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
                getMatchingLoyaltyCard={(store) =>
                  findMatchingLoyaltyCardForStore(store, realLoyaltyCards)
                }
                onOpenLoyaltyCard={(card) => {
                  setSelectedStoreId(null);
                  setBoostBrightnessOnCardOpen(false);
                  setSelectedLoyaltyCard(card);
                }}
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
                onOpenLoyaltyCard={(card) => {
                  setBoostBrightnessOnCardOpen(false);
                  setSelectedLoyaltyCard(card);
                }}
                onRequestCardUpload={(brandName) => requestCardUpload(brandName)}
                onDeleteLoyaltyCard={handleDeleteLoyaltyCard}
                onOpenBackup={() => setActiveTab("profile")}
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

            {activeTab === "profile" && (
              <ProfileScreen
                settings={settings}
                loyaltyCardCount={realLoyaltyCards.length}
                firstLoyaltyCard={realLoyaltyCards[0] ?? null}
                tetrisAvailable={isTetrisAvailable(featureFlags, localTetrisPreview)}
                tetrisRemoteEnabled={featureFlags.tetrisEnabled}
                tetrisBestScore={tetrisBestScore}
                onOpenTetris={() => setShowTetrisModal(true)}
                onToggleLocalTetrisPreview={async () => {
                  const next = !localTetrisPreview;
                  setLocalTetrisPreview(next);
                  await saveLocalTetrisPreview(next);
                  return next;
                }}
                onUpdateSettings={handleUpdateSettings}
                onOpenOnboarding={() => setShowOnboarding(true)}
                onClearCooldowns={handleClearCooldowns}
                onTestSmartArrivalCard={(card) =>
                  sendSmartArrivalCardTestNotification(card, 5)
                }
                onExportWalletBackup={handleExportWalletBackup}
                onImportWalletBackup={handleImportWalletBackup}
                onClearAllLocalData={handleClearAllLocalData}
              />
            )}

            {/* Finom alsó scroll-edge átmenet a lebegő Liquid Glass navigáció mögött */}
            <LinearGradient
              pointerEvents="none"
              colors={GTA6_THEME.gradients.scrollEdgeBottom}
              style={styles.bottomEdgeFade}
            />

            {/* Lebegő Liquid Glass alsó navigációs dokk */}
            <View style={styles.tabDockWrap} pointerEvents="box-none">
              <LiquidGlassView variant="nav" style={styles.tabDock}>
                {([
                  { key: "radar", label: "Radar", icon: "radar" },
                  { key: "online", label: "Online", icon: "online" },
                  { key: "wallet", label: "Tárca", icon: "wallet" },
                  { key: "profile", label: "Profil", icon: "profile" },
                ] as const).map((item) => {
                  const active = activeTab === item.key;
                  return (
                    <PressableScale
                      key={item.key}
                      style={styles.tabBtn}
                      scaleTo={0.94}
                      haptic="selection"
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={item.label}
                      onPress={() => setActiveTab(item.key)}
                      contentStyle={[
                        styles.tabBtnInner,
                        active && styles.tabBtnInnerActive,
                      ]}
                    >
                      <AppIcon
                        name={item.icon}
                        size={19}
                        color={
                          active
                            ? GTA6_THEME.colors.turquoise
                            : GTA6_THEME.colors.textDusk
                        }
                      />
                      <Text
                        style={[
                          styles.tabLabel,
                          active && styles.tabLabelActive,
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {item.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </LiquidGlassView>
            </View>
          </View>

          {/* Üzlet részletező modal */}
          <StoreDetailModal
            store={selectedStoreObj?.store ?? null}
            distanceMeters={selectedStoreObj?.distanceMeters ?? null}
            copiedCode={copiedCode}
            matchingLoyaltyCard={matchingLoyaltyCard}
            onOpenLoyaltyCard={(card) => {
              setSelectedStoreId(null);
              setBoostBrightnessOnCardOpen(false);
              setSelectedLoyaltyCard(card);
            }}
            onAddLoyaltyCardForStore={(store) => {
              const preset = inferLoyaltyPresetForStore(store.name) ?? store.name;
              setSelectedStoreId(null);
              requestCardUpload(preset);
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

          {/* Teljes képernyős eredeti hűségkártya-kép */}
          <LoyaltyCardModal
            card={selectedLoyaltyCard}
            boostBrightnessOnOpen={boostBrightnessOnCardOpen}
            onClose={() => {
              setSelectedLoyaltyCard(null);
              setBoostBrightnessOnCardOpen(false);
            }}
            onReplaceCard={(card) => requestCardUpload(card.brandName, card)}
            onDeleteCard={handleDeleteLoyaltyCard}
          />

          <CardUploadModal
            visible={Boolean(cardEditorRequest)}
            editingCard={cardEditorRequest?.editingCard ?? null}
            initialBrandName={cardEditorRequest?.initialBrandName ?? null}
            onClose={() => setCardEditorRequest(null)}
            onSaveCard={handleSaveLoyaltyCard}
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

          {/* Kupongo Tetris minijáték (teszt alatt rejtett, távoli kapcsolóval aktiválható) */}
          {showTetrisModal ? (
            <KupongoTetrisModal
              visible={showTetrisModal}
              onClose={() => setShowTetrisModal(false)}
              onBestScoreChange={setTetrisBestScore}
            />
          ) : null}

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
    </AppErrorBoundary>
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
    backgroundColor: "#040409",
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
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    backgroundColor: GTA6_THEME.colors.bgMidnight,
    borderBottomWidth: 1,
    borderBottomColor: GTA6_THEME.colors.borderSubtle,
  },
  headerBrand: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    minWidth: 0,
  },
  brandMark: {
    flexDirection: "row",
    alignItems: "center",
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    justifyContent: "center",
    gap: 2.5,
    flexShrink: 0,
  },
  brandDotPink: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
    backgroundColor: GTA6_THEME.colors.hotPink,
  },
  brandDotTurquoise: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
    backgroundColor: GTA6_THEME.colors.turquoise,
  },
  brandTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.35,
  },
  brandTitleCompact: {
    fontSize: 17,
  },
  headerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
    backgroundColor: GTA6_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: GTA6_THEME.radii.pill,
  },
  headerBadgeText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "700",
  },
  main: {
    flex: 1,
    width: "100%",
    minWidth: 0,
    overflow: "hidden",
    position: "relative",
  },
  bottomEdgeFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 92,
  },
  tabDockWrap: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: Platform.OS === "web" ? 12 : 10,
    alignItems: "center",
  },
  tabDock: {
    width: "100%",
    maxWidth: 420,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: GTA6_THEME.radii.dock,
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minWidth: 0,
  },
  tabBtnInner: {
    minHeight: 50,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabBtnInnerActive: {
    backgroundColor: GTA6_THEME.colors.neutralFillStrong,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  tabLabel: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.05,
  },
  tabLabelActive: {
    color: GTA6_THEME.colors.turquoise,
    fontWeight: "700",
  },
});
