import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { GTA6_THEME } from "../theme/gta6Theme";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { StoreProximityResult } from "../types/coupon";

interface GtaRadarMapProps {
  userLat: number;
  userLng: number;
  radiusMeters: number;
  proximities: StoreProximityResult[];
  onSelectStore: (storeId: string) => void;
}

const RADAR_SIZE = 256;
const HALF = RADAR_SIZE / 2;

export const GtaRadarMap: React.FC<GtaRadarMapProps> = ({
  userLat,
  userLng,
  radiusMeters,
  proximities,
  onSelectStore,
}) => {
  const sweepAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const useNative = Platform.OS !== "web";
    const sweepLoop = Animated.loop(
      Animated.timing(sweepAnim, {
        toValue: 1,
        duration: 4200,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );
    const pulseLoop = Animated.loop(
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 2400,
        easing: Easing.out(Easing.ease),
        useNativeDriver: useNative,
      })
    );
    sweepLoop.start();
    pulseLoop.start();

    return () => {
      sweepLoop.stop();
      pulseLoop.stop();
    };
  }, [sweepAnim, pulseAnim]);

  const sweepRotate = sweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.6, 2.2],
  });

  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.15, 1],
    outputRange: [0.15, 0.7, 0],
  });

  const minRange = Math.max(radiusMeters * 3, 600);
  const sampleDist =
    proximities.length >= 4
      ? proximities[3].distanceMeters
      : proximities[proximities.length - 1]?.distanceMeters ?? minRange;
  const maxPlotMeters = Math.max(
    minRange,
    Math.min(8000, Math.round(sampleDist * 1.15))
  );
  const activeCount = proximities.filter((p) => p.hasCoupons).length;

  const blips = proximities.slice(0, 10).map((item) => {
    const dyMeters = (item.store.lat - userLat) * 111_320;
    const dxMeters =
      (item.store.lng - userLng) * 111_320 * Math.cos((userLat * Math.PI) / 180);

    const scale = (HALF - 24) / maxPlotMeters;
    const rawX = HALF + dxMeters * scale;
    const rawY = HALF - dyMeters * scale;

    const vx = rawX - HALF;
    const vy = rawY - HALF;
    const mag = Math.sqrt(vx * vx + vy * vy);
    const maxR = HALF - 20;
    const cx = mag > maxR ? HALF + (vx / mag) * maxR : rawX;
    const cy = mag > maxR ? HALF + (vy / mag) * maxR : rawY;

    return {
      item,
      cx,
      cy,
    };
  });

  return (
    <LinearGradient
      colors={GTA6_THEME.gradients.radarGlass}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.glassCard, GTA6_THEME.shadows.glowTurquoise]}
    >
      {/* Felső telemetria sáv */}
      <View style={styles.telemetryBar}>
        <View style={styles.liveRow}>
          <View style={styles.liveDot} />
          <Text style={styles.telemetryLive}>VICE RADAR LIVE</Text>
        </View>
        <View style={styles.countChip}>
          <Text style={styles.countChipText}>
            {activeCount}/{proximities.length} boltban kupon
          </Text>
        </View>
      </View>

      {/* Neon Vice Radar Minimap */}
      <View style={styles.radarCircle}>
        <View style={[styles.ring, styles.ringOuter]} />
        <View style={[styles.ring, styles.ringMid]} />
        <View style={[styles.ring, styles.ringInner]} />
        <View style={styles.crossHairH} />
        <View style={styles.crossHairV} />

        {/* 360°-os forgó radar-sugár + pásztázó kúp */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.sweepOverlay,
            { transform: [{ rotate: sweepRotate }] },
          ]}
        >
          <LinearGradient
            colors={[
              "rgba(20, 241, 217, 0.0)",
              "rgba(20, 241, 217, 0.06)",
              "rgba(20, 241, 217, 0.28)",
            ]}
            start={{ x: 0, y: 0.7 }}
            end={{ x: 1, y: 0.2 }}
            style={styles.sweepWedge}
          />
          <View style={[styles.sweepSpoke, GTA6_THEME.shadows.glowTurquoise]} />
        </Animated.View>

        {/* Pulzáló szonár gyűrű középen */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.sonarWave,
            {
              transform: [{ scale: pulseScale }],
              opacity: pulseOpacity,
            },
          ]}
        />

        {/* Égtáj jelölések a gyűrű peremén */}
        <Text style={[styles.cardinal, styles.cardinalN]}>É</Text>
        <Text style={[styles.cardinal, styles.cardinalE]}>K</Text>
        <Text style={[styles.cardinal, styles.cardinalS]}>D</Text>
        <Text style={[styles.cardinal, styles.cardinalW]}>NY</Text>

        {/* Felhasználó középpont */}
        <View style={[styles.userArrow, GTA6_THEME.shadows.glowTurquoise]}>
          <Text style={styles.userArrowText}>▲</Text>
        </View>

        {/* Közeli boltok neon jelölői */}
        {blips.map(({ item, cx, cy }) => {
          const isCoupon = item.hasCoupons;
          return (
            <TouchableOpacity
              key={item.store.id}
              onPress={() => onSelectStore(item.store.id)}
              style={[
                styles.blip,
                isCoupon ? GTA6_THEME.shadows.glowPink : GTA6_THEME.shadows.glowGold,
                {
                  left: cx - 15,
                  top: cy - 15,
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

      {/* Jelmagyarázat */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendDot,
              {
                backgroundColor: GTA6_THEME.colors.hotPink,
                borderColor: GTA6_THEME.colors.turquoise,
              },
            ]}
          />
          <Text style={styles.legendLabel}>Aktív kupon</Text>
        </View>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendDot,
              {
                backgroundColor: GTA6_THEME.colors.bgElevated,
                borderColor: GTA6_THEME.colors.gold,
              },
            ]}
          />
          <Text style={styles.legendLabel}>Nincs kupon</Text>
        </View>
        <Text style={styles.radiusText}>
          Radar: {formatDistanceHu(maxPlotMeters)} · Zóna: {formatDistanceHu(radiusMeters)}
        </Text>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  glassCard: {
    borderRadius: GTA6_THEME.radii.lg,
    borderWidth: 1.5,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    padding: 14,
    marginTop: 12,
    marginBottom: 4,
    alignItems: "center",
  },
  telemetryBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  liveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: GTA6_THEME.colors.turquoise,
  },
  telemetryLive: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  countChip: {
    backgroundColor: "rgba(255, 46, 136, 0.18)",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  countChipText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "800",
  },
  radarCircle: {
    width: RADAR_SIZE,
    height: RADAR_SIZE,
    borderRadius: HALF,
    backgroundColor: "#060410",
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
    borderColor: "rgba(20, 241, 217, 0.24)",
  },
  ringOuter: {
    width: 214,
    height: 214,
    borderRadius: 107,
  },
  ringMid: {
    width: 142,
    height: 142,
    borderRadius: 71,
  },
  ringInner: {
    width: 74,
    height: 74,
    borderRadius: 37,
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
  sweepOverlay: {
    position: "absolute",
    width: RADAR_SIZE,
    height: RADAR_SIZE,
    zIndex: 2,
  },
  sweepWedge: {
    position: "absolute",
    top: 0,
    left: 0,
    width: HALF,
    height: HALF,
  },
  sweepSpoke: {
    position: "absolute",
    top: 0,
    left: HALF - 1.5,
    width: 3,
    height: HALF,
    backgroundColor: GTA6_THEME.colors.turquoise,
  },
  sonarWave: {
    position: "absolute",
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: GTA6_THEME.colors.turquoise,
    backgroundColor: "rgba(20, 241, 217, 0.16)",
    zIndex: 3,
  },
  cardinal: {
    position: "absolute",
    color: "rgba(255, 247, 250, 0.45)",
    fontSize: 9,
    fontWeight: "900",
    zIndex: 3,
  },
  cardinalN: {
    top: 5,
    alignSelf: "center",
  },
  cardinalE: {
    right: 7,
  },
  cardinalS: {
    bottom: 5,
    alignSelf: "center",
  },
  cardinalW: {
    left: 6,
  },
  userArrow: {
    width: 26,
    height: 26,
    borderRadius: 13,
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
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 4,
  },
  blipText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 10,
    fontWeight: "900",
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    rowGap: 6,
    gap: 12,
    marginTop: 12,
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
    fontWeight: "700",
  },
  radiusText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "900",
  },
});
