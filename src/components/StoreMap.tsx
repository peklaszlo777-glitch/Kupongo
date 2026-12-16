import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { openExternalTarget } from "../services/appRedirectService";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RetailStore, StoreProximityResult } from "../types/coupon";
import { AppIcon } from "./AppIcon";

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
const MAP_HEIGHT = 360;
const OSM_USER_AGENT =
  "Kupongo/2.9 (+https://peklaszlo777-glitch.github.io/Kupongo)";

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

  // Automatikusan igazítsa a kiinduló nagyítást, amikor a felhasználó pozíciója változik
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
        const visible =
          x >= -24 && x <= mapWidth + 24 && y >= -24 && y <= MAP_HEIGHT + 24;
        return {
          item,
          x,
          y,
          hasRealCard,
          visible,
        };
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
      {/* OpenStreetMap utcai csemperács */}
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
        {/* Finom sötét kontraszt-fátyol, hogy a Kupongo jelölők tisztán kiemelkedjenek */}
        <View style={styles.mapContrastTint} />
      </View>

      {/* Felhasználói figyelési zóna köre */}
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

      {/* Felhasználó kék GPS-pontja */}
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

      {/* Közeli kuponos / saját hűségkártyás üzlet jelölők */}
      {markerItems.map(({ item, x, y, hasRealCard }) => {
        const isSelected = item.store.id === selectedStoreId;
        const isCardOnly = !item.hasCoupons && hasRealCard;
        return (
          <TouchableOpacity
            key={item.store.id}
            activeOpacity={0.86}
            onPress={() => handleSelectMarker(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item.store.name}, ${formatDistanceHu(item.distanceMeters)}`}
            style={[
              styles.storePin,
              isCardOnly ? styles.storePinCardOnly : styles.storePinCoupon,
              isSelected && styles.storePinSelected,
              {
                left: x - 18,
                top: y - 18,
                zIndex: isSelected ? 20 : 10,
              },
            ]}
          >
            <Text
              style={[
                styles.storePinText,
                isCardOnly && styles.storePinTextDark,
              ]}
              numberOfLines={1}
            >
              {item.store.brandShort}
            </Text>
          </TouchableOpacity>
        );
      })}

      {/* Felső információs sáv */}
      <View pointerEvents="none" style={styles.topBadge}>
        <View
          style={[
            styles.topBadgeDot,
            gpsMode === "live" ? styles.topBadgeDotLive : styles.topBadgeDotDemo,
          ]}
        />
        <Text style={styles.topBadgeText}>
          {gpsMode === "live" ? "Utcai térkép" : "Példahelyszín"} · {markerItems.length}/{activeStores.length} bolt
        </Text>
      </View>

      {/* Jobb felső zoom + középre gombok */}
      <View style={styles.controlsCol}>
        <TouchableOpacity
          style={styles.controlBtn}
          activeOpacity={0.82}
          onPress={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          accessibilityRole="button"
          accessibilityLabel="Térkép nagyítása"
        >
          <Text style={styles.controlBtnText}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.controlBtn}
          activeOpacity={0.82}
          onPress={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          accessibilityRole="button"
          accessibilityLabel="Térkép kicsinyítése"
        >
          <Text style={styles.controlBtnText}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.controlBtn, focusCoords && styles.controlBtnHighlight]}
          activeOpacity={0.82}
          onPress={handleRecenter}
          accessibilityRole="button"
          accessibilityLabel="Vissza a saját pozícióra"
        >
          <AppIcon
            name="navigate"
            size={15}
            color={focusCoords ? "#09120F" : KUPONGO_THEME.colors.turquoise}
          />
        </TouchableOpacity>
      </View>

      {/* Kiválasztott bolt előnézeti kártyája vagy jelmagyarázat */}
      {selectedStore ? (
        <View style={styles.storePreview}>
          <View style={styles.previewHeader}>
            <View style={styles.previewTitleWrap}>
              <Text style={styles.previewName} numberOfLines={1}>
                {selectedStore.store.name}
              </Text>
              <Text style={styles.previewMeta} numberOfLines={1}>
                {formatDistanceHu(selectedStore.distanceMeters)} ·{" "}
                {selectedStore.store.coupons.length > 0
                  ? `${selectedStore.store.coupons.length} aktív kupon`
                  : selectedLoyaltyCard
                    ? `Saját ${selectedLoyaltyCard.brandName} kártya`
                    : "Közeli üzlet"}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.previewClose}
              onPress={() => setSelectedStoreId(null)}
              accessibilityRole="button"
              accessibilityLabel="Üzlet-előnézet bezárása"
            >
              <AppIcon name="close" size={16} color={KUPONGO_THEME.colors.textIvory} />
            </TouchableOpacity>
          </View>

          {selectedStore.store.coupons[0] ? (
            <View style={styles.previewCouponRow}>
              <Text style={styles.previewDiscount}>
                {selectedStore.store.coupons[0].discountBadge}
              </Text>
              <Text style={styles.previewCouponTitle} numberOfLines={1}>
                {selectedStore.store.coupons[0].title}
              </Text>
            </View>
          ) : null}

          <View style={styles.previewActions}>
            {selectedLoyaltyCard ? (
              <TouchableOpacity
                style={styles.previewCardButton}
                activeOpacity={0.84}
                onPress={() => onOpenLoyaltyCard(selectedLoyaltyCard)}
              >
                <AppIcon name="card" size={13} color="#09120F" />
                <Text style={styles.previewCardButtonText} numberOfLines={1}>
                  {selectedLoyaltyCard.brandName}
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={styles.previewDetailsButton}
              activeOpacity={0.84}
              onPress={() => onSelectStore(selectedStore.store.id)}
            >
              <Text style={styles.previewDetailsText}>
                {selectedStore.store.coupons.length > 0 ? "Kuponok" : "Adatlap"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.previewMapsButton}
              activeOpacity={0.84}
              onPress={() => openDirections(selectedStore.store)}
              accessibilityRole="link"
              accessibilityLabel={`Google Maps útvonal: ${selectedStore.store.name}`}
            >
              <AppIcon name="navigate" size={13} color={KUPONGO_THEME.colors.turquoise} />
              <Text style={styles.previewMapsText}>Google Maps ↗</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View pointerEvents="none" style={styles.bottomBar}>
          <View style={styles.legendPill}>
            <View style={styles.legendCouponDot} />
            <Text style={styles.legendText}>Kupon</Text>
            <View style={styles.legendCardDot} />
            <Text style={styles.legendText}>Kártya</Text>
            <View style={styles.legendUserDot} />
            <Text style={styles.legendText}>Te</Text>
          </View>
          <View style={styles.attributionPill}>
            <Text style={styles.attributionText}>© OpenStreetMap közreműködők</Text>
          </View>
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
    borderRadius: 18,
    backgroundColor: "#141624",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    position: "relative",
  },
  tileImage: {
    position: "absolute",
  },
  tileFallback: {
    position: "absolute",
    backgroundColor: "#1B1E2E",
    borderWidth: 0.5,
    borderColor: "rgba(255,255,255,0.04)",
  },
  mapContrastTint: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(10, 12, 22, 0.14)",
  },
  zoneCircle: {
    position: "absolute",
    borderWidth: 1.5,
    borderColor: "rgba(63, 208, 184, 0.72)",
    backgroundColor: "rgba(63, 208, 184, 0.14)",
    zIndex: 4,
  },
  userHalo: {
    position: "absolute",
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(37, 99, 235, 0.28)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 15,
  },
  userDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#2563EB",
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
  },
  storePin: {
    position: "absolute",
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 5,
  },
  storePinCoupon: {
    backgroundColor: KUPONGO_THEME.colors.hotPink,
    borderColor: "#FFFFFF",
  },
  storePinCardOnly: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderColor: "#FFFFFF",
  },
  storePinSelected: {
    borderColor: KUPONGO_THEME.colors.gold,
    borderWidth: 3,
    transform: [{ scale: 1.14 }],
  },
  storePinText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
  storePinTextDark: {
    color: "#09120F",
  },
  topBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    zIndex: 25,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(9, 8, 17, 0.88)",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
  },
  topBadgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  topBadgeDotLive: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
  },
  topBadgeDotDemo: {
    backgroundColor: KUPONGO_THEME.colors.gold,
  },
  topBadgeText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 10,
    fontWeight: "800",
  },
  controlsCol: {
    position: "absolute",
    top: 10,
    right: 10,
    zIndex: 25,
    gap: 6,
  },
  controlBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(9, 8, 17, 0.90)",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
  },
  controlBtnHighlight: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderColor: KUPONGO_THEME.colors.turquoise,
  },
  controlBtnText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 20,
  },
  storePreview: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 10,
    zIndex: 30,
    padding: 12,
    borderRadius: 15,
    backgroundColor: "rgba(9, 8, 17, 0.95)",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    gap: 8,
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  previewName: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "800",
  },
  previewMeta: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 2,
  },
  previewClose: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
  },
  previewCouponRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewDiscount: {
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 11,
    fontWeight: "900",
  },
  previewCouponTitle: {
    flex: 1,
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 10,
  },
  previewActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  previewCardButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    flexGrow: 1,
  },
  previewCardButtonText: {
    color: "#09120F",
    fontSize: 10,
    fontWeight: "800",
  },
  previewDetailsButton: {
    minHeight: 34,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: KUPONGO_THEME.colors.hotPink,
  },
  previewDetailsText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 10,
    fontWeight: "800",
  },
  previewMapsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
  },
  previewMapsText: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "800",
  },
  bottomBar: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 8,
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
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(9, 8, 17, 0.88)",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
  },
  legendCouponDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: KUPONGO_THEME.colors.hotPink,
  },
  legendCardDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    marginLeft: 4,
  },
  legendUserDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#2563EB",
    borderWidth: 1,
    borderColor: "#FFFFFF",
    marginLeft: 4,
  },
  legendText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 10,
    fontWeight: "700",
  },
  attributionPill: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(9, 8, 17, 0.78)",
  },
  attributionText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 9,
    fontWeight: "600",
  },
});
