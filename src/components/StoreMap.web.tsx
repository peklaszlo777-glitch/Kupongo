import React from "react";
import { Linking, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { AppIcon } from "./AppIcon";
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

export const StoreMap: React.FC<StoreMapProps> = ({
  proximities,
  onSelectStore,
}) => {
  const stores = proximities.filter((item) => item.hasCoupons);

  return (
    <View style={styles.card}>
      <View style={styles.iconWrap}>
        <AppIcon name="map" size={26} color={KUPONGO_THEME.colors.turquoise} />
      </View>
      <Text style={styles.title}>A térképes nézet az iOS és Android appban érhető el</Text>
      <Text style={styles.body}>
        Weben nem jelenítünk meg képernyőképet vagy becsült térképet. Válassz egy valós,
        GPS alapján talált üzletet, vagy nyisd meg a Google Térképet.
      </Text>
      {stores.slice(0, 12).map(({ store, distanceMeters }) => (
        <View key={store.id} style={styles.storeRow}>
          <TouchableOpacity
            style={styles.storeMain}
            activeOpacity={0.82}
            onPress={() => onSelectStore(store.id)}
          >
            <Text style={styles.storeName} numberOfLines={1}>
              {store.name}
            </Text>
            <Text style={styles.storeMeta}>
              {Math.round(distanceMeters)} m · {store.coupons.length} kupon
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.openButton}
            accessibilityLabel={`${store.name} megnyitása Google Térképen`}
            onPress={() =>
              Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${store.lat},${store.lng}`
              ).catch(() => {})
            }
          >
            <AppIcon name="external" size={16} color={KUPONGO_THEME.colors.textIvory} />
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: "100%",
    padding: 18,
    borderRadius: 18,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  title: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 17,
    fontWeight: "800",
    lineHeight: 23,
  },
  body: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 7,
    marginBottom: 10,
  },
  storeRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
    gap: 8,
  },
  storeMain: {
    flex: 1,
    paddingVertical: 8,
  },
  storeName: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "700",
  },
  storeMeta: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 11,
    marginTop: 3,
  },
  openButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
  },
});
