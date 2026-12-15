import Constants from "expo-constants";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MapView, {
  Circle,
  Marker,
  PROVIDER_GOOGLE,
  Region,
} from "react-native-maps";

import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RetailStore, StoreProximityResult } from "../types/coupon";

interface StoreMapProps {
  userLat: number;
  userLng: number;
  radiusMeters: number;
  proximities: StoreProximityResult[];
  onSelectStore: (storeId: string) => void;
  getMatchingLoyaltyCard: (store: RetailStore) => LoyaltyCard | null;
  onOpenLoyaltyCard: (card: LoyaltyCard) => void;
}

const MAP_MAX_RADIUS_METERS = 1_500;
const MAX_MAP_STORES = 10;

function regionAroundUser(
  latitude: number,
  longitude: number,
  radiusMeters: number
): Region {
  const span = Math.max(0.006, (radiusMeters * 4) / 111_320);
  return {
    latitude,
    longitude,
    latitudeDelta: span,
    longitudeDelta: span / Math.max(0.2, Math.cos((latitude * Math.PI) / 180)),
  };
}

export const StoreMap: React.FC<StoreMapProps> = ({
  userLat,
  userLng,
  radiusMeters,
  proximities,
  onSelectStore,
  getMatchingLoyaltyCard,
  onOpenLoyaltyCard,
}) => {
  const mapRef = useRef<MapView | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const extra = Constants.expoConfig?.extra as
    | { hasAndroidGoogleMapsKey?: boolean; hasIosGoogleMapsKey?: boolean }
    | undefined;
  const googleMapsKeyConfigured =
    Platform.OS === "android"
      ? Boolean(extra?.hasAndroidGoogleMapsKey)
      : Boolean(extra?.hasIosGoogleMapsKey);
  const mapRadiusMeters = Math.min(
    MAP_MAX_RADIUS_METERS,
    Math.max(50, radiusMeters)
  );

  const initialRegion = useMemo(
    () => regionAroundUser(userLat, userLng, mapRadiusMeters),
    [userLat, userLng, mapRadiusMeters]
  );

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const current = mapRef.current;
    current.animateToRegion(
      {
        ...regionAroundUser(userLat, userLng, mapRadiusMeters),
      },
      450
    );
  }, [mapReady, userLat, userLng, mapRadiusMeters]);

  const activeStores = useMemo(
    () =>
      proximities
        .filter(
          (item) => {
            if (item.distanceMeters > mapRadiusMeters) return false;
            if (item.hasCoupons) return true;
            const card = getMatchingLoyaltyCard(item.store);
            return Boolean(card && card.isDemo !== true);
          }
        )
        .sort((a, b) => a.distanceMeters - b.distanceMeters)
        .slice(0, MAX_MAP_STORES),
    [proximities, mapRadiusMeters, getMatchingLoyaltyCard]
  );
  const selectedStore = activeStores.find(
    (item) => item.store.id === selectedStoreId
  );
  const selectedLoyaltyCard = selectedStore
    ? getMatchingLoyaltyCard(selectedStore.store)
    : null;

  return (
    <View style={styles.mapFrame}>
      {!googleMapsKeyConfigured && (
        <View style={styles.setupBanner}>
          <Text style={styles.setupTitle}>Google Maps API-kulcs szükséges</Text>
          <Text style={styles.setupText}>
            Az üzletjelölők és a térképes felület be van kötve. A Google térképcsempékhez
            korlátozott Android és iOS kulcs kell az Expo build beállításaiban.
          </Text>
        </View>
      )}

      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        onMapReady={() => setMapReady(true)}
        mapType="standard"
        showsCompass
        showsScale
        showsUserLocation={false}
        showsMyLocationButton={false}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        moveOnMarkerPress={false}
      >
        <Circle
          center={{ latitude: userLat, longitude: userLng }}
          radius={mapRadiusMeters}
          strokeColor="rgba(63, 208, 184, 0.55)"
          fillColor="rgba(63, 208, 184, 0.08)"
          strokeWidth={1}
        />

        <Marker
          coordinate={{ latitude: userLat, longitude: userLng }}
          title="A te pozíciód"
          description="Élő GPS koordináta"
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}
        >
          <View style={styles.userMarkerOuter}>
            <View style={styles.userMarkerInner} />
          </View>
        </Marker>

        {activeStores.map(({ store, distanceMeters }) => (
          <Marker
            key={store.id}
            coordinate={{ latitude: store.lat, longitude: store.lng }}
            title={store.name}
            description={
              store.coupons.length > 0
                ? `${Math.round(distanceMeters)} m · ${store.coupons.length} aktív kupon`
                : `${Math.round(distanceMeters)} m · mentett hűségkártya`
            }
            pinColor={KUPONGO_THEME.colors.hotPink}
            onPress={() => setSelectedStoreId(store.id)}
          />
        ))}
      </MapView>

      {selectedStore ? (
        <View style={styles.storePreview}>
          <View style={styles.previewHeader}>
            <View style={styles.previewTitleWrap}>
              <Text style={styles.previewName} numberOfLines={1}>
                {selectedStore.store.name}
              </Text>
              <Text style={styles.previewMeta}>
                {Math.round(selectedStore.distanceMeters)} m · {selectedStore.store.coupons.length} kupon
              </Text>
            </View>
            <TouchableOpacity
              style={styles.previewClose}
              onPress={() => setSelectedStoreId(null)}
              accessibilityLabel="Üzlet-előnézet bezárása"
            >
              <Text style={styles.previewCloseText}>×</Text>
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
          ) : (
            <Text style={styles.previewNoCard}>Nincs aktív kupon ehhez az üzlethez</Text>
          )}
          <View style={styles.previewActions}>
            {selectedLoyaltyCard ? (
              <TouchableOpacity
                style={styles.previewCardButton}
                activeOpacity={0.84}
                onPress={() => onOpenLoyaltyCard(selectedLoyaltyCard)}
              >
                <Text style={styles.previewCardButtonText}>
                  Saját {selectedLoyaltyCard.brandName} kártya
                </Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.previewNoCard}>Nincs mentett hűségkártya</Text>
            )}
            <TouchableOpacity
              style={styles.previewDetailsButton}
              activeOpacity={0.84}
              onPress={() => onSelectStore(selectedStore.store.id)}
            >
              <Text style={styles.previewDetailsText}>Kuponok</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View pointerEvents="none" style={styles.legendPill}>
          <View style={styles.legendDot} />
          <Text style={styles.legendText}>Kupon / kártya · {activeStores.length}/{MAX_MAP_STORES}</Text>
          <View style={styles.legendUserDot} />
          <Text style={styles.legendText}>Te</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  mapFrame: {
    height: 370,
    width: "100%",
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: "#151428",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    position: "relative",
  },
  setupBanner: {
    position: "absolute",
    zIndex: 5,
    top: 10,
    left: 10,
    right: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderGold,
    backgroundColor: "rgba(9, 8, 17, 0.92)",
  },
  setupTitle: {
    color: KUPONGO_THEME.colors.gold,
    fontSize: 12,
    fontWeight: "800",
  },
  setupText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  storePreview: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 10,
    padding: 12,
    borderRadius: 15,
    backgroundColor: "rgba(9, 8, 17, 0.96)",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    gap: 8,
  },
  previewHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  previewTitleWrap: { flex: 1, minWidth: 0 },
  previewName: { color: KUPONGO_THEME.colors.textIvory, fontSize: 13, fontWeight: "800" },
  previewMeta: { color: KUPONGO_THEME.colors.turquoise, fontSize: 10, fontWeight: "700", marginTop: 2 },
  previewClose: { width: 30, height: 30, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: KUPONGO_THEME.colors.bgElevated },
  previewCloseText: { color: KUPONGO_THEME.colors.textIvory, fontSize: 22, lineHeight: 24 },
  previewCouponRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  previewDiscount: { color: KUPONGO_THEME.colors.hotPink, fontSize: 11, fontWeight: "900" },
  previewCouponTitle: { flex: 1, color: KUPONGO_THEME.colors.textDusk, fontSize: 10 },
  previewActions: { flexDirection: "row", alignItems: "center", gap: 7 },
  previewCardButton: { flex: 1, minHeight: 36, justifyContent: "center", alignItems: "center", paddingHorizontal: 9, borderRadius: 10, backgroundColor: KUPONGO_THEME.colors.turquoise },
  previewCardButtonText: { color: "#09120F", fontSize: 10, fontWeight: "800" },
  previewNoCard: { flex: 1, color: KUPONGO_THEME.colors.textMuted, fontSize: 10 },
  previewDetailsButton: { minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderStrong },
  previewDetailsText: { color: KUPONGO_THEME.colors.textIvory, fontSize: 10, fontWeight: "700" },
  userMarkerOuter: {
    height: 22,
    width: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#E8FFF9",
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    alignItems: "center",
    justifyContent: "center",
  },
  userMarkerInner: {
    height: 6,
    width: 6,
    borderRadius: 3,
    backgroundColor: "#173D38",
  },
  legendPill: {
    position: "absolute",
    left: 10,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(9, 8, 17, 0.9)",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: KUPONGO_THEME.colors.hotPink,
  },
  legendUserDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    marginLeft: 5,
  },
  legendText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "600",
  },
});
