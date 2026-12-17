import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { useReducedMotion } from "../hooks/useReducedMotion";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RetailStore, StoreProximityResult } from "../types/coupon";
import { PressableScale } from "./AppleUI";

interface GtaRadarMapProps {
  userLat: number;
  userLng: number;
  radiusMeters: number;
  proximities: StoreProximityResult[];
  onSelectStore: (storeId: string) => void;
  getMatchingLoyaltyCard?: (store: RetailStore) => LoyaltyCard | null;
}

const DEFAULT_RADAR_SIZE = 252;

type BlipKind = "coupon" | "card" | "both";

export const GtaRadarMap: React.FC<GtaRadarMapProps> = ({
  userLat,
  userLng,
  radiusMeters,
  proximities,
  onSelectStore,
  getMatchingLoyaltyCard,
}) => {
  const reducedMotion = useReducedMotion();
  const { width: winWidth } = useWindowDimensions();
  const radarSize = Math.min(
    DEFAULT_RADAR_SIZE,
    Math.max(196, Math.round(winWidth - 96))
  );
  const half = radarSize / 2;
  const ringOuterSize = Math.round(radarSize * 0.84);
  const ringMidSize = Math.round(radarSize * 0.56);
  const ringInnerSize = Math.round(radarSize * 0.28);

  const sweepAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      sweepAnim.setValue(0.14);
      pulseAnim.setValue(0);
      return;
    }

    const useNative = Platform.OS !== "web";
    const sweepLoop = Animated.loop(
      Animated.timing(sweepAnim, {
        toValue: 1,
        duration: 5400,
        easing: Easing.linear,
        useNativeDriver: useNative,
      })
    );
    const pulseLoop = Animated.loop(
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 2800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      })
    );
    sweepLoop.start();
    pulseLoop.start();

    return () => {
      sweepLoop.stop();
      pulseLoop.stop();
    };
  }, [sweepAnim, pulseAnim, reducedMotion]);

  const sweepRotate = sweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 2.25],
  });

  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0.1, 0.5, 0],
  });

  const relevantItems = useMemo(() => {
    return proximities
      .map((item) => {
        const card = getMatchingLoyaltyCard?.(item.store) ?? null;
        const hasCard = Boolean(card && card.isDemo !== true);
        if (!item.hasCoupons && !hasCard) return null;
        const kind: BlipKind =
          item.hasCoupons && hasCard ? "both" : hasCard ? "card" : "coupon";
        return { item, kind };
      })
      .filter((entry): entry is { item: StoreProximityResult; kind: BlipKind } =>
        entry !== null
      );
  }, [proximities, getMatchingLoyaltyCard]);

  const minRange = Math.max(radiusMeters * 3, 600);
  const sampleDist =
    relevantItems.length >= 4
      ? relevantItems[3].item.distanceMeters
      : relevantItems[relevantItems.length - 1]?.item.distanceMeters ?? minRange;
  const maxPlotMeters = Math.max(
    minRange,
    Math.min(8000, Math.round(sampleDist * 1.15))
  );

  const blips = relevantItems.slice(0, 10).map(({ item, kind }, index) => {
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
      kind,
      isClosest: index === 0,
      cx,
      cy,
    };
  });

  const hasCardBlip = blips.some((b) => b.kind === "card");
  const hasBothBlip = blips.some((b) => b.kind === "both");

  return (
    <View style={styles.card}>
      {/* Felső letisztult telemetria sáv */}
      <View style={styles.telemetryBar}>
        <View style={styles.liveRow}>
          <View style={styles.liveDot} />
          <Text style={styles.telemetryLive}>KUPON RADAR</Text>
        </View>
        <Text style={[styles.countText, KUPONGO_THEME.typography.tabular]} numberOfLines={1}>
          {relevantItems.length} közeli üzlet · {formatDistanceHu(maxPlotMeters)}
        </Text>
      </View>

      {/* Precíziós radar-műszer */}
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

        {/* Finom forgó pásztázó kúp */}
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
              "rgba(54, 213, 190, 0.0)",
              "rgba(54, 213, 190, 0.04)",
              "rgba(54, 213, 190, 0.16)",
            ]}
            start={{ x: 0, y: 0.72 }}
            end={{ x: 1, y: 0.18 }}
            style={[styles.sweepWedge, { width: half, height: half }]}
          />
          <View style={[styles.sweepSpoke, { left: half - 0.75, height: half }]} />
        </Animated.View>

        {!reducedMotion ? (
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
        ) : null}

        <Text style={[styles.cardinal, styles.cardinalN]}>É</Text>
        <Text style={[styles.cardinal, styles.cardinalE]}>K</Text>
        <Text style={[styles.cardinal, styles.cardinalS]}>D</Text>
        <Text style={[styles.cardinal, styles.cardinalW]}>NY</Text>

        {/* Felhasználói középpont */}
        <View style={styles.userCenterHalo}>
          <View style={styles.userCenterDot} />
        </View>

        {/* Üzlet jelölők (kupon / kártya / mindkettő) */}
        {blips.map(({ item, kind, isClosest, cx, cy }) => {
          const size = isClosest ? 32 : 28;
          const bgColor =
            kind === "both"
              ? KUPONGO_THEME.colors.gold
              : kind === "card"
                ? KUPONGO_THEME.colors.turquoise
                : KUPONGO_THEME.colors.hotPink;
          const darkText = kind === "both" || kind === "card";
          return (
            <PressableScale
              key={item.store.id}
              haptic="light"
              scaleTo={0.9}
              onPress={() => onSelectStore(item.store.id)}
              accessibilityLabel={`${item.store.name}, ${formatDistanceHu(item.distanceMeters)}`}
              style={[
                styles.blipPos,
                {
                  left: cx - size / 2,
                  top: cy - size / 2,
                  zIndex: isClosest ? 8 : 5,
                },
              ]}
              contentStyle={[
                styles.blip,
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: bgColor,
                  borderColor: isClosest
                    ? "#FFFFFF"
                    : "rgba(9, 9, 15, 0.85)",
                  borderWidth: isClosest ? 2 : 1.5,
                },
              ]}
            >
              <Text
                style={[styles.blipText, darkText && styles.blipTextDark]}
                numberOfLines={1}
              >
                {item.store.brandShort}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      {/* Letisztult jelmagyarázat */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: KUPONGO_THEME.colors.hotPink }]} />
          <Text style={styles.legendLabel}>Kupon</Text>
        </View>
        {(hasCardBlip || !hasBothBlip) ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: KUPONGO_THEME.colors.turquoise }]} />
            <Text style={styles.legendLabel}>Kártya</Text>
          </View>
        ) : null}
        {hasBothBlip ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: KUPONGO_THEME.colors.gold }]} />
            <Text style={styles.legendLabel}>Kupon + Kártya</Text>
          </View>
        ) : null}
        <Text style={[styles.zoneText, KUPONGO_THEME.typography.tabular]}>
          Zóna: {formatDistanceHu(radiusMeters)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: "center",
  },
  telemetryBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 14,
  },
  liveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
  },
  telemetryLive: {
    color: KUPONGO_THEME.colors.turquoise,
    ...KUPONGO_THEME.typography.eyebrow,
  },
  countText: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.footnote,
  },
  radarCircle: {
    backgroundColor: "#0A0B12",
    borderWidth: 1,
    borderColor: "rgba(54, 213, 190, 0.22)",
    position: "relative",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  ring: {
    position: "absolute",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
  },
  ringInner: {
    borderColor: "rgba(54, 213, 190, 0.22)",
  },
  crossHairH: {
    position: "absolute",
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  crossHairV: {
    position: "absolute",
    width: 1,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  sweepOverlay: {
    position: "absolute",
    zIndex: 2,
  },
  sweepWedge: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  sweepSpoke: {
    position: "absolute",
    top: 0,
    width: 1.5,
    backgroundColor: "rgba(54, 213, 190, 0.78)",
  },
  sonarWave: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(54, 213, 190, 0.7)",
    backgroundColor: "rgba(54, 213, 190, 0.08)",
    zIndex: 3,
  },
  cardinal: {
    position: "absolute",
    color: "rgba(245, 245, 249, 0.34)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.4,
    zIndex: 3,
  },
  cardinalN: { top: 6, alignSelf: "center" },
  cardinalE: { right: 8 },
  cardinalS: { bottom: 6, alignSelf: "center" },
  cardinalW: { left: 7 },
  userCenterHalo: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(54, 213, 190, 0.18)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 6,
  },
  userCenterDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  blipPos: {
    position: "absolute",
  },
  blip: {
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 4,
  },
  blipText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.15,
  },
  blipTextDark: {
    color: "#09090F",
  },
  legendRow: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    marginTop: 14,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.footnote,
  },
  zoneText: {
    color: KUPONGO_THEME.colors.textMuted,
    ...KUPONGO_THEME.typography.footnote,
  },
});
