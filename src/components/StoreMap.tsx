import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { openExternalTarget } from "../services/appRedirectService";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RetailStore, StoreProximityResult } from "../types/coupon";
import { AppIcon } from "./AppIcon";
import { LiquidGlassView, PressableScale } from "./AppleUI";

export interface StoreMapProps {
  userLat: number;
  userLng: number;
  radiusMeters: number;
  proximities: StoreProximityResult[];
  gpsMode?: "demo" | "live";
  onSelectStore: (storeId: string) => void;
  getMatchingLoyaltyCard: (store: RetailStore) => LoyaltyCard | null;
  onOpenLoyaltyCard: (card: LoyaltyCard) => void;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 13;
const MAX_ZOOM = 18;
const MAX_MAP_STORES = 12;
const MAP_HEIGHT = 344;
const OSM_USER_AGENT =
  "Kupongo/2.10 (+https://peklaszlo777-glitch.github.io/Kupongo)";

const TILE_PROVIDERS = [
  (z: number, x: number, y: number) =>
    `https://tile.openstreetmap.de/${z}/${x}/${y}.png`,
  (z: number, x: number, y: number) => {
    const sub = ["a", "b", "c"][(x + y) % 3];
    return `https://${sub}.tile.openstreetmap.fr/osmfr/${z}/${x}/${y}.png`;
  },
  (z: number, x: number, y: number) =>
    `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
];

function clampLat(lat: number): number {
  return Math.max(-85.0511, Math.min(85.0511, lat));
}

function latLngToWorldPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const clamped = clampLat(lat);
  const latRad = (clamped * Math.PI) / 180;
  const x = ((lng + 180) / 360) * n * TILE_SIZE;
  const y =
    ((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n * TILE_SIZE;
  return { x, y };
}

function metersPerPixelAt(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((clampLat(lat) * Math.PI) / 180)) / Math.pow(2, zoom);
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat},${lng}`
  )}`;
}

interface OsmTileProps {
  z: number;
  x: number;
  y: number;
  left: number;
  top: number;
}

const OsmTile: React.FC<OsmTileProps> = React.memo(({ z, x, y, left, top }) => {
  const [providerIdx, setProviderIdx] = useState(0);
  const [exhausted, setExhausted] = useState(false);

  useEffect(() => {
    setProviderIdx(0);
    setExhausted(false);
  }, [z, x, y]);

  if (exhausted) {
    return (
      <View
        style={[
          styles.tileFallback,
          { left, top, width: TILE_SIZE + 1, height: TILE_SIZE + 1 },
        ]}
      />
    );
  }

  const uri = TILE_PROVIDERS[providerIdx](z, x, y);
  const source =
    Platform.OS === "web"
      ? { uri }
      : { uri, headers: { "User-Agent": OSM_USER_AGENT } };

  return (
    <Image
      source={source}
      style={[
        styles.tileImage,
        { left, top, width: TILE_SIZE + 1, height: TILE_SIZE + 1 },
      ]}
      resizeMode="cover"
      fadeDuration={0}
      onError={() => {
        if (providerIdx + 1 < TILE_PROVIDERS.length) {
          setProviderIdx((prev) => prev + 1);
        } else {
          setExhausted(true);
        }
      }}
    />
  );
});

export const StoreMap: React.FC<StoreMapProps> = ({
  userLat,
  userLng,
  radiusMeters,
  proximities,
  gpsMode = "live",
  onSelectStore,
  getMatchingLoyaltyCard,
  onOpenLoyaltyCard,
}) => {
  const [mapWidth, setMapWidth] = useState(340);
  const [zoom, setZoom] = useState(16);
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);

  const searchRadiusMeters = Math.min(3_000, Math.max(1_500, radiusMeters * 5));

  const activeStores = useMemo(
    () =>
      proximities
        .filter((item) => {
          if (item.distanceMeters > searchRadiusMeters) return false;
          if (item.hasCoupons) return true;
          const card = getMatchingLoyaltyCard(item.store);
          return Boolean(card && card.isDemo !== true);
        })
        .sort((a, b) => a.distanceMeters - b.distanceMeters)
        .slice(0, MAX_MAP_STORES),
    [proximities, searchRadiusMeters, getMatchingLoyaltyCard]
  );

  useEffect(() => {
    setFocusCoords(null);
    const nearestDist = activeStores[0]?.distanceMeters ?? radiusMeters;
    if (nearestDist > 1_100) {
      setZoom(14);
    } else if (nearestDist > 420 || radiusMeters > 200) {
      setZoom(15);
    } else {
      setZoom(16);
    }
  }, [userLat, userLng]);

  const selectedStore = useMemo(
    () => activeStores.find((item) => item.store.id === selectedStoreId) ?? null,
    [activeStores, selectedStoreId]
  );

  const selectedLoyaltyCard = selectedStore
    ? getMatchingLoyaltyCard(selectedStore.store)
    : null;

  const centerLat = focusCoords ? focusCoords.lat : userLat;
  const centerLng = focusCoords ? focusCoords.lng : userLng;

  const centerWorld = useMemo(
    () => latLngToWorldPx(centerLat, centerLng, zoom),
    [centerLat, centerLng, zoom]
  );

  const originX = centerWorld.x - mapWidth / 2;
  const originY = centerWorld.y - MAP_HEIGHT / 2;

  const tiles = useMemo(() => {
    const n = Math.pow(2, zoom);
    const minTx = Math.floor(originX / TILE_SIZE);
    const maxTx = Math.floor((originX + mapWidth) / TILE_SIZE);
    const minTy = Math.floor(originY / TILE_SIZE);
    const maxTy = Math.floor((originY + MAP_HEIGHT) / TILE_SIZE);

    const list: Array<{ key: string; z: number; x: number; y: number; left: number; top: number }> = [];
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      const wrappedX = ((tx % n) + n) % n;
      for (let ty = minTy; ty <= maxTy; ty += 1) {
        if (ty < 0 || ty >= n) continue;
        list.push({
          key: `${zoom}-${tx}-${ty}`,
          z: zoom,
          x: wrappedX,
          y: ty,
          left: Math.round(tx * TILE_SIZE - originX),
          top: Math.round(ty * TILE_SIZE - originY),
        });
      }
    }
    return list;
  }, [zoom, originX, originY, mapWidth]);

  const userScreen = useMemo(() => {
    const pt = latLngToWorldPx(userLat, userLng, zoom);
    return { x: pt.x - originX, y: pt.y - originY };
  }, [userLat, userLng, zoom, originX, originY]);

  const zoneRadiusPx = useMemo(() => {
    const mpp = metersPerPixelAt(userLat, zoom);
    return Math.max(16, Math.min(MAP_HEIGHT * 0.9, radiusMeters / mpp));
  }, [userLat, zoom, radiusMeters]);

  const markerItems = useMemo(() => {
    return activeStores
      .map((item) => {
        const pt = latLngToWorldPx(item.store.lat, item.store.lng, zoom);
        const x = pt.x - originX;
        const y = pt.y - originY;
        const card = getMatchingLoyaltyCard(item.store);
        const hasRealCard = Boolean(card && card.isDemo !== true);
        const kind: "both" | "card" | "coupon" =
          item.hasCoupons && hasRealCard
            ? "both"
            : hasRealCard
              ? "card"
              : "coupon";
        const visible =
          x >= -24 && x <= mapWidth + 24 && y >= -24 && y <= MAP_HEIGHT + 24;
        return { item, x, y, kind, visible };
      })
      .filter((entry) => entry.visible);
  }, [activeStores, zoom, originX, originY, mapWidth, getMatchingLoyaltyCard]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const w = Math.round(event.nativeEvent.layout.width);
    if (w > 120 && Math.abs(w - mapWidth) > 2) {
      setMapWidth(w);
    }
  };

  const handleSelectMarker = (item: StoreProximityResult) => {
    setSelectedStoreId(item.store.id);
    setFocusCoords({ lat: item.store.lat, lng: item.store.lng });
  };

  const handleRecenter = () => {
    setFocusCoords(null);
    setSelectedStoreId(null);
  };

  const openDirections = (store: RetailStore) => {
    openExternalTarget(buildGoogleMapsDirectionsUrl(store.lat, store.lng));
  };

  return (
    <View style={styles.mapFrame} onLayout={handleLayout}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {tiles.map((tile) => (
          <OsmTile
            key={tile.key}
            z={tile.z}
            x={tile.x}
            y={tile.y}
            left={tile.left}
            top={tile.top}
          />
        ))}
        <View style={styles.mapContrastTint} />
      </View>

      <View
        pointerEvents="none"
        style={[
          styles.zoneCircle,
          {
            width: zoneRadiusPx * 2,
            height: zoneRadiusPx * 2,
            borderRadius: zoneRadiusPx,
            left: userScreen.x - zoneRadiusPx,
            top: userScreen.y - zoneRadiusPx,
          },
        ]}
      />

      <View
        pointerEvents="none"
        style={[
          styles.userHalo,
          {
            left: userScreen.x - 16,
            top: userScreen.y - 16,
          },
        ]}
      >
        <View style={styles.userDot} />
      </View>

      {markerItems.map(({ item, x, y, kind }) => {
        const isSelected = item.store.id === selectedStoreId;
        const darkText = kind === "card" || kind === "both";
        return (
          <PressableScale
            key={item.store.id}
            haptic="selection"
            scaleTo={0.9}
            onPress={() => handleSelectMarker(item)}
            accessibilityLabel={`${item.store.name}, ${formatDistanceHu(item.distanceMeters)}`}
            style={[
              styles.storePinWrap,
              {
                left: x - 17,
                top: y - 17,
                zIndex: isSelected ? 22 : 10,
              },
            ]}
            contentStyle={[
              styles.storePin,
              kind === "both"
                ? styles.storePinBoth
                : kind === "card"
                  ? styles.storePinCardOnly
                  : styles.storePinCoupon,
              isSelected && styles.storePinSelected,
            ]}
          >
            <Text
              style={[styles.storePinText, darkText && styles.storePinTextDark]}
              numberOfLines={1}
            >
              {item.store.brandShort}
            </Text>
          </PressableScale>
        );
      })}

      {/* Floating Liquid Glass status capsule */}
      <LiquidGlassView pointerEvents="none" variant="control" style={styles.topBadge}>
        <View
          style={[
            styles.topBadgeDot,
            gpsMode === "live" ? styles.topBadgeDotLive : styles.topBadgeDotDemo,
          ]}
        />
        <Text style={[styles.topBadgeText, KUPONGO_THEME.typography.tabular]}>
          {gpsMode === "live" ? "Utcai térkép" : "Példahelyszín"} · {markerItems.length}/{activeStores.length}
        </Text>
      </LiquidGlassView>

      {/* Floating Liquid Glass zoom + recenter stack */}
      <LiquidGlassView variant="control" style={styles.controlsCluster}>
        <PressableScale
          haptic="selection"
          scaleTo={0.92}
          onPress={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          accessibilityLabel="Térkép nagyítása"
          contentStyle={styles.controlBtn}
        >
          <Text style={styles.controlBtnText}>+</Text>
        </PressableScale>
        <View style={styles.controlDivider} />
        <PressableScale
          haptic="selection"
          scaleTo={0.92}
          onPress={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          accessibilityLabel="Térkép kicsinyítése"
          contentStyle={styles.controlBtn}
        >
          <Text style={styles.controlBtnText}>−</Text>
        </PressableScale>
        <View style={styles.controlDivider} />
        <PressableScale
          haptic="selection"
          scaleTo={0.92}
          onPress={handleRecenter}
          accessibilityLabel="Vissza a saját pozícióra"
          contentStyle={[styles.controlBtn, focusCoords && styles.controlBtnHighlight]}
        >
          <AppIcon
            name="navigate"
            size={15}
            color={focusCoords ? "#09090F" : KUPONGO_THEME.colors.turquoise}
          />
        </PressableScale>
      </LiquidGlassView>

      {/* Floating Liquid Glass selected store preview or legend */}
      {selectedStore ? (
        <LiquidGlassView variant="nav" style={styles.storePreview}>
          <View style={styles.previewHeader}>
            <View style={styles.previewTitleWrap}>
              <Text style={styles.previewName} numberOfLines={1}>
                {selectedStore.store.name}
              </Text>
              <Text style={[styles.previewMeta, KUPONGO_THEME.typography.tabular]} numberOfLines={1}>
                {formatDistanceHu(selectedStore.distanceMeters)} ·{" "}
                {selectedStore.store.coupons.length > 0
                  ? `${selectedStore.store.coupons.length} aktív kupon`
                  : selectedLoyaltyCard
                    ? `Saját ${selectedLoyaltyCard.brandName} kártya`
                    : "Közeli üzlet"}
              </Text>
            </View>
            <PressableScale
              haptic="light"
              scaleTo={0.9}
              onPress={() => setSelectedStoreId(null)}
              accessibilityLabel="Üzlet-előnézet bezárása"
              contentStyle={styles.previewClose}
            >
              <AppIcon name="close" size={15} color={KUPONGO_THEME.colors.textIvory} />
            </PressableScale>
          </View>

          {selectedStore.store.coupons[0] ? (
            <View style={styles.previewCouponRow}>
              <Text style={[styles.previewDiscount, KUPONGO_THEME.typography.tabular]}>
                {selectedStore.store.coupons[0].discountBadge}
              </Text>
              <Text style={styles.previewCouponTitle} numberOfLines={1}>
                {selectedStore.store.coupons[0].title}
              </Text>
            </View>
          ) : null}

          <View style={styles.previewActions}>
            {selectedLoyaltyCard ? (
              <PressableScale
                haptic="light"
                onPress={() => onOpenLoyaltyCard(selectedLoyaltyCard)}
                style={{ flexGrow: 1 }}
                contentStyle={styles.previewCardButton}
              >
                <AppIcon name="card" size={14} color="#09090F" />
                <Text style={styles.previewCardButtonText} numberOfLines={1}>
                  {selectedLoyaltyCard.brandName}
                </Text>
              </PressableScale>
            ) : null}

            <PressableScale
              haptic="light"
              onPress={() => onSelectStore(selectedStore.store.id)}
              contentStyle={styles.previewDetailsButton}
            >
              <Text style={styles.previewDetailsText}>
                {selectedStore.store.coupons.length > 0 ? "Kuponok" : "Adatlap"}
              </Text>
            </PressableScale>

            <PressableScale
              haptic="light"
              onPress={() => openDirections(selectedStore.store)}
              accessibilityRole="link"
              accessibilityLabel={`Google Maps útvonal: ${selectedStore.store.name}`}
              contentStyle={styles.previewMapsButton}
            >
              <AppIcon name="navigate" size={13} color={KUPONGO_THEME.colors.turquoise} />
              <Text style={styles.previewMapsText}>Útvonal</Text>
            </PressableScale>
          </View>
        </LiquidGlassView>
      ) : (
        <View pointerEvents="none" style={styles.bottomBar}>
          <LiquidGlassView variant="control" style={styles.legendPill}>
            <View style={styles.legendCouponDot} />
            <Text style={styles.legendText}>Kupon</Text>
            <View style={styles.legendCardDot} />
            <Text style={styles.legendText}>Kártya</Text>
            <View style={styles.legendBothDot} />
            <Text style={styles.legendText}>Mindkettő</Text>
          </LiquidGlassView>
          <LiquidGlassView variant="control" style={styles.attributionPill}>
            <Text style={styles.attributionText}>© OpenStreetMap közreműködők</Text>
          </LiquidGlassView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  mapFrame: {
    height: MAP_HEIGHT,
    width: "100%",
    overflow: "hidden",
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: "#141620",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    position: "relative",
  },
  tileImage: { position: "absolute" },
  tileFallback: {
    position: "absolute",
    backgroundColor: "#191B26",
    borderWidth: 0.5,
    borderColor: "rgba(255,255,255,0.04)",
  },
  mapContrastTint: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(9, 9, 15, 0.16)",
  },
  zoneCircle: {
    position: "absolute",
    borderWidth: 1.5,
    borderColor: "rgba(54, 213, 190, 0.72)",
    backgroundColor: "rgba(54, 213, 190, 0.12)",
    zIndex: 4,
  },
  userHalo: {
    position: "absolute",
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(10, 132, 255, 0.25)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 15,
  },
  userDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#0A84FF",
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
  },
  storePinWrap: {
    position: "absolute",
  },
  storePin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 5,
  },
  storePinCoupon: {
    backgroundColor: KUPONGO_THEME.colors.hotPink,
  },
  storePinCardOnly: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
  },
  storePinBoth: {
    backgroundColor: KUPONGO_THEME.colors.gold,
  },
  storePinSelected: {
    transform: [{ scale: 1.15 }],
    borderWidth: 2.5,
  },
  storePinText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.15,
  },
  storePinTextDark: {
    color: "#09090F",
  },
  topBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    zIndex: 25,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: KUPONGO_THEME.radii.pill,
  },
  topBadgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  topBadgeDotLive: { backgroundColor: KUPONGO_THEME.colors.turquoise },
  topBadgeDotDemo: { backgroundColor: KUPONGO_THEME.colors.gold },
  topBadgeText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "600",
  },
  controlsCluster: {
    position: "absolute",
    top: 10,
    right: 10,
    zIndex: 25,
    borderRadius: 14,
    overflow: "hidden",
  },
  controlBtn: {
    width: 36,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  controlDivider: {
    height: 1,
    backgroundColor: KUPONGO_THEME.colors.borderSubtle,
  },
  controlBtnHighlight: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
  },
  controlBtnText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 18,
    fontWeight: "600",
    lineHeight: 20,
  },
  storePreview: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 10,
    zIndex: 30,
    padding: 13,
    borderRadius: 18,
    gap: 9,
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewTitleWrap: { flex: 1, minWidth: 0 },
  previewName: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.cardTitle,
  },
  previewMeta: {
    color: KUPONGO_THEME.colors.turquoise,
    ...KUPONGO_THEME.typography.footnote,
    marginTop: 2,
  },
  previewClose: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: KUPONGO_THEME.colors.neutralFillStrong,
  },
  previewCouponRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewDiscount: {
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 13,
    fontWeight: "700",
  },
  previewCouponTitle: {
    flex: 1,
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.footnote,
  },
  previewActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 7,
  },
  previewCardButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: 11,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
  },
  previewCardButtonText: {
    color: "#09090F",
    fontSize: 12,
    fontWeight: "700",
  },
  previewDetailsButton: {
    minHeight: 36,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 13,
    borderRadius: 11,
    backgroundColor: KUPONGO_THEME.colors.hotPink,
  },
  previewDetailsText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  previewMapsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: 11,
    backgroundColor: KUPONGO_THEME.colors.neutralFillStrong,
  },
  previewMapsText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "600",
  },
  bottomBar: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 10,
    zIndex: 25,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  legendPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: KUPONGO_THEME.radii.pill,
  },
  legendCouponDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: KUPONGO_THEME.colors.hotPink,
  },
  legendCardDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    marginLeft: 5,
  },
  legendBothDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: KUPONGO_THEME.colors.gold,
    marginLeft: 5,
  },
  legendText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 10.5,
    fontWeight: "600",
  },
  attributionPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
  },
  attributionText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 9.5,
    fontWeight: "500",
  },
});
