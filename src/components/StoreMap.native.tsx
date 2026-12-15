import Constants from "expo-constants";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import MapView, {
  Circle,
  Marker,
  PROVIDER_GOOGLE,
  Region,
} from "react-native-maps";

import { KUPONGO_THEME } from "../theme/gta6Theme";
import { StoreProximityResult } from "../types/coupon";

interface StoreMapProps {
  userLat: number;
  userLng: number;
  gpsMode: "demo" | "live";
  radiusMeters: number;
  proximities: StoreProximityResult[];
  onSelectStore: (storeId: string) => void;
}

const DEFAULT_DELTA = 0.014;

export const StoreMap: React.FC<StoreMapProps> = ({
  userLat,
  userLng,
  gpsMode,
  radiusMeters,
  proximities,
  onSelectStore,
}) => {
  const mapRef = useRef<MapView | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const extra = Constants.expoConfig?.extra as
    | { hasAndroidGoogleMapsKey?: boolean; hasIosGoogleMapsKey?: boolean }
    | undefined;
  const googleMapsKeyConfigured =
    Platform.OS === "android"
      ? Boolean(extra?.hasAndroidGoogleMapsKey)
      : Boolean(extra?.hasIosGoogleMapsKey);

  const initialRegion = useMemo<Region>(
    () => ({
      latitude: userLat,
      longitude: userLng,
      latitudeDelta: DEFAULT_DELTA,
      longitudeDelta: DEFAULT_DELTA,
    }),
    []
  );

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const current = mapRef.current;
    current.animateToRegion(
      {
        latitude: userLat,
        longitude: userLng,
        latitudeDelta: DEFAULT_DELTA,
        longitudeDelta: DEFAULT_DELTA,
      },
      450
    );
  }, [mapReady, userLat, userLng]);

  const activeStores = useMemo(
    () => proximities.filter((item) => item.hasCoupons),
    [proximities]
  );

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
        provider={googleMapsKeyConfigured ? PROVIDER_GOOGLE : undefined}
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
          radius={Math.max(20, radiusMeters)}
          strokeColor="rgba(63, 208, 184, 0.55)"
          fillColor="rgba(63, 208, 184, 0.08)"
          strokeWidth={1}
        />

        {gpsMode === "live" && (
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
        )}

        {activeStores.map(({ store, distanceMeters }) => (
          <Marker
            key={store.id}
            coordinate={{ latitude: store.lat, longitude: store.lng }}
            title={store.name}
            description={`${Math.round(distanceMeters)} m · ${store.coupons.length} aktív kupon`}
            pinColor={KUPONGO_THEME.colors.hotPink}
            onPress={() => onSelectStore(store.id)}
          />
        ))}
      </MapView>

      <View pointerEvents="none" style={styles.legendPill}>
        <View style={styles.legendDot} />
        <Text style={styles.legendText}>Kuponos üzlet</Text>
        <View style={styles.legendUserDot} />
        <Text style={styles.legendText}>
          {gpsMode === "live" ? "Te" : "Példahely"}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mapFrame: {
    height: 390,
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
