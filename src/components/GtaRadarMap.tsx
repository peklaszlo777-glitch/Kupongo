import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { GTA6_THEME } from "../theme/gta6Theme";
import { StoreProximityResult } from "../types/coupon";

interface GtaRadarMapProps {
  userLat: number;
  userLng: number;
  radiusMeters: number;
  proximities: StoreProximityResult[];
  onSelectStore: (storeId: string) => void;
}

const RADAR_SIZE = 250;
const HALF = RADAR_SIZE / 2;

export const GtaRadarMap: React.FC<GtaRadarMapProps> = ({
  userLat,
  userLng,
  radiusMeters,
  proximities,
  onSelectStore,
}) => {
  const maxPlotMeters = Math.max(radiusMeters * 3, 600);

  const blips = proximities.slice(0, 10).map((item) => {
    // Approximate meters offset from user position
    const dyMeters = (item.store.lat - userLat) * 111_320;
    const dxMeters =
      (item.store.lng - userLng) * 111_320 * Math.cos((userLat * Math.PI) / 180);

    const scale = (HALF - 22) / maxPlotMeters;
    const rawX = HALF + dxMeters * scale;
    const rawY = HALF - dyMeters * scale;

    // Clamp inside radar circle
    const vx = rawX - HALF;
    const vy = rawY - HALF;
    const mag = Math.sqrt(vx * vx + vy * vy);
    const maxR = HALF - 18;
    const cx = mag > maxR ? HALF + (vx / mag) * maxR : rawX;
    const cy = mag > maxR ? HALF + (vy / mag) * maxR : rawY;

    return {
      item,
      cx,
      cy,
    };
  });

  return (
    <View style={styles.container}>
      <View style={styles.radarCircle}>
        <View style={[styles.ring, styles.ringOuter]} />
        <View style={[styles.ring, styles.ringMid]} />
        <View style={[styles.ring, styles.ringInner]} />
        <View style={styles.crossHairH} />
        <View style={styles.crossHairV} />

        {/* Felhasználó középpont */}
        <View style={styles.userArrow}>
          <Text style={styles.userArrowText}>▲</Text>
        </View>

        {/* Közeli boltok jelölői */}
        {blips.map(({ item, cx, cy }) => {
          const isCoupon = item.hasCoupons;
          return (
            <TouchableOpacity
              key={item.store.id}
              onPress={() => onSelectStore(item.store.id)}
              style={[
                styles.blip,
                {
                  left: cx - 14,
                  top: cy - 14,
                  backgroundColor: isCoupon
                    ? GTA6_THEME.colors.hotPink
                    : GTA6_THEME.colors.bgElevated,
                  borderColor: isCoupon
                    ? GTA6_THEME.colors.turquoise
                    : GTA6_THEME.colors.gold,
                },
              ]}
              activeOpacity={0.85}
            >
              <Text style={styles.blipText}>{item.store.brandShort}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendDot,
              { backgroundColor: GTA6_THEME.colors.hotPink, borderColor: GTA6_THEME.colors.turquoise },
            ]}
          />
          <Text style={styles.legendLabel}>Aktív kupon</Text>
        </View>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendDot,
              { backgroundColor: GTA6_THEME.colors.bgElevated, borderColor: GTA6_THEME.colors.gold },
            ]}
          />
          <Text style={styles.legendLabel}>Nincs kupon</Text>
        </View>
        <Text style={styles.radiusText}>Zóna: {radiusMeters} m</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    marginVertical: 10,
  },
  radarCircle: {
    width: RADAR_SIZE,
    height: RADAR_SIZE,
    borderRadius: HALF,
    backgroundColor: "#090714",
    borderWidth: 3,
    borderColor: GTA6_THEME.colors.turquoise,
    position: "relative",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  ring: {
    position: "absolute",
    borderWidth: 1,
    borderColor: "rgba(20, 241, 217, 0.22)",
  },
  ringOuter: {
    width: 210,
    height: 210,
    borderRadius: 105,
  },
  ringMid: {
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  ringInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderColor: "rgba(255, 46, 136, 0.45)",
  },
  crossHairH: {
    position: "absolute",
    width: RADAR_SIZE,
    height: 1,
    backgroundColor: "rgba(255, 247, 250, 0.08)",
  },
  crossHairV: {
    position: "absolute",
    width: 1,
    height: RADAR_SIZE,
    backgroundColor: "rgba(255, 247, 250, 0.08)",
  },
  userArrow: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: GTA6_THEME.colors.turquoise,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 5,
  },
  userArrowText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "900",
  },
  blip: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 4,
  },
  blipText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 10,
    fontWeight: "800",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    marginTop: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1.5,
  },
  legendLabel: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "600",
  },
  radiusText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "700",
  },
});
