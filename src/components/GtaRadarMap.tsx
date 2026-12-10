import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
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

const DEFAULT_RADAR_SIZE = 256;

export const GtaRadarMap: React.FC<GtaRadarMapProps> = ({
  userLat,
  userLng,
  radiusMeters,
  proximities,
  onSelectStore,
}) => {
  const { width: winWidth } = useWindowDimensions();
  const radarSize = Math.min(
    DEFAULT_RADAR_SIZE,
    Math.max(200, Math.round(winWidth - 88))
  );
  const half = radarSize / 2;
  const ringOuterSize = Math.round(radarSize * 0.836);
  const ringMidSize = Math.round(radarSize * 0.555);
  const ringInnerSize = Math.round(radarSize * 0.289);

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

  const couponProximities = proximities.filter((p) => p.hasCoupons);
  const minRange = Math.max(radiusMeters * 3, 600);
  const sampleDist =
    couponProximities.length >= 4
      ? couponProximities[3].distanceMeters
      : couponProximities[couponProximities.length - 1]?.distanceMeters ?? minRange;
  const maxPlotMeters = Math.max(
    minRange,
    Math.min(8000, Math.round(sampleDist * 1.15))
  );

  const blips = couponProximities.slice(0, 10).map((item) => {
    const dyMeters = (item.store.lat - userLat) * 111_320;
    const dxMeters =
      (item.store.lng - userLng) * 111_320 * Math.cos((userLat * Math.PI) / 180);

    const scale = (half - 24) / maxPlotMeters;
    const rawX = half + dxMeters * scale;
    const rawY = half - dyMeters * scale;

    const vx = rawX - half;
    const vy = rawY - half;
    const mag = Math.sqrt(vx * vx + vy * vy);
    const maxR = half - 20;
    const cx = mag > maxR ? half + (vx / mag) * maxR : rawX;
    const cy = mag > maxR ? half + (vy / mag) * maxR : rawY;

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
          <Text style={styles.telemetryLive}>KUPON RADAR</Text>
        </View>
        <View style={styles.countChip}>
          <Text style={styles.countChipText} numberOfLines={1}>
            {couponProximities.length} kuponos bolt közelben
          </Text>
        </View>
      </View>

      {/* Finomított Radar Minimap */}
      <View
        style={[
          styles.radarCircle,
          {
            width: radarSize,
            height: radarSize,
            borderRadius: half,
          },
        ]}
      >
        <View
          style={[
            styles.ring,
            {
              width: ringOuterSize,
              height: ringOuterSize,
              borderRadius: ringOuterSize / 2,
            },
          ]}
        />
        <View
          style={[
            styles.ring,
            {
              width: ringMidSize,
              height: ringMidSize,
              borderRadius: ringMidSize / 2,
            },
          ]}
        />
        <View
          style={[
            styles.ring,
            styles.ringInner,
            {
              width: ringInnerSize,
              height: ringInnerSize,
              borderRadius: ringInnerSize / 2,
            },
          ]}
        />
        <View style={[styles.crossHairH, { width: radarSize }]} />
        <View style={[styles.crossHairV, { height: radarSize }]} />

        {/* 360°-os forgó radar-sugár + pásztázó kúp */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.sweepOverlay,
            {
              width: radarSize,
              height: radarSize,
              transform: [{ rotate: sweepRotate }],
            },
          ]}
        >
          <LinearGradient
            colors={[
              "rgba(70, 191, 168, 0.0)",
              "rgba(70, 191, 168, 0.05)",
              "rgba(70, 191, 168, 0.20)",
            ]}
            start={{ x: 0, y: 0.7 }}
            end={{ x: 1, y: 0.2 }}
            style={[styles.sweepWedge, { width: half, height: half }]}
          />
          <View
            style={[
              styles.sweepSpoke,
              GTA6_THEME.shadows.glowTurquoise,
              { left: half - 1, height: half },
            ]}
          />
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

        {/* Közeli kuponos boltok jelölői */}
        {blips.map(({ item, cx, cy }) => (
          <TouchableOpacity
            key={item.store.id}
            onPress={() => onSelectStore(item.store.id)}
            style={[
              styles.blip,
              GTA6_THEME.shadows.glowPink,
              {
                left: cx - 15,
                top: cy - 15,
                backgroundColor: GTA6_THEME.colors.hotPink,
                borderColor: GTA6_THEME.colors.turquoise,
              },
            ]}
            activeOpacity={0.85}
          >
            <Text style={styles.blipText}>{item.store.brandShort}</Text>
          </TouchableOpacity>
        ))}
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
          <Text style={styles.legendLabel}>Aktív kuponos bolt</Text>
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
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    padding: 14,
    marginTop: 12,
    marginBottom: 4,
    alignItems: "center",
  },
  telemetryBar: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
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
    flexShrink: 1,
    backgroundColor: GTA6_THEME.colors.dangerBg,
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
    width: DEFAULT_RADAR_SIZE,
    height: DEFAULT_RADAR_SIZE,
    borderRadius: DEFAULT_RADAR_SIZE / 2,
    backgroundColor: "#080A14",
    borderWidth: 1.5,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    position: "relative",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  ring: {
    position: "absolute",
    borderWidth: 1,
    borderColor: "rgba(70, 191, 168, 0.20)",
  },
  ringInner: {
    borderColor: "rgba(201, 74, 120, 0.32)",
  },
  crossHairH: {
    position: "absolute",
    width: DEFAULT_RADAR_SIZE,
    height: 1,
    backgroundColor: "rgba(245, 243, 247, 0.07)",
  },
  crossHairV: {
    position: "absolute",
    width: 1,
    height: DEFAULT_RADAR_SIZE,
    backgroundColor: "rgba(245, 243, 247, 0.07)",
  },
  sweepOverlay: {
    position: "absolute",
    width: DEFAULT_RADAR_SIZE,
    height: DEFAULT_RADAR_SIZE,
    zIndex: 2,
  },
  sweepWedge: {
    position: "absolute",
    top: 0,
    left: 0,
    width: DEFAULT_RADAR_SIZE / 2,
    height: DEFAULT_RADAR_SIZE / 2,
  },
  sweepSpoke: {
    position: "absolute",
    top: 0,
    left: DEFAULT_RADAR_SIZE / 2 - 1,
    width: 2,
    height: DEFAULT_RADAR_SIZE / 2,
    backgroundColor: GTA6_THEME.colors.turquoise,
  },
  sonarWave: {
    position: "absolute",
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: GTA6_THEME.colors.turquoise,
    backgroundColor: "rgba(70, 191, 168, 0.12)",
    zIndex: 3,
  },
  cardinal: {
    position: "absolute",
    color: "rgba(245, 243, 247, 0.42)",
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
    color: "#0A0B12",
    fontSize: 12,
    fontWeight: "900",
  },
  blip: {
    position: "absolute",
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.2,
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
    borderWidth: 1,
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
