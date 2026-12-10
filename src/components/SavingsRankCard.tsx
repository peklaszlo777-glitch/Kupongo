import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { GTA6_THEME } from "../theme/gta6Theme";
import { SavingsStats } from "../types/coupon";

interface SavingsRankCardProps {
  stats: SavingsStats;
  cardsCount?: number;
  savedCouponsCount?: number;
}

export const SavingsRankCard: React.FC<SavingsRankCardProps> = ({
  stats,
  cardsCount = 0,
  savedCouponsCount = 0,
}) => {
  return (
    <LinearGradient
      colors={["#1B182E", "#141626", "#101B28"] as const}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, GTA6_THEME.shadows.glowPink]}
    >
      <View style={styles.topRow}>
        <View style={styles.amountCol}>
          <Text style={styles.label}>SAJÁT KÁRTYATÁRCA</Text>
          <Text style={styles.savedAmount} numberOfLines={1} adjustsFontSizeToFit>
            {cardsCount} kártya · {savedCouponsCount} kupon
          </Text>
        </View>
        <View style={styles.summaryBadge}>
          <Text style={styles.summaryBadgeLabel}>AKTIVITÁS</Text>
          <Text style={styles.summaryBadgeValue}>
            {stats.redemptionsCount} beváltás
          </Text>
        </View>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{cardsCount}</Text>
          <Text style={styles.metricLabel}>Klubkártya</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{stats.redemptionsCount}</Text>
          <Text style={styles.metricLabel}>Beváltás</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{stats.votesCount + stats.submissionsCount}</Text>
          <Text style={styles.metricLabel}>Visszajelzés</Text>
        </View>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: GTA6_THEME.radii.md,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    padding: 14,
    marginBottom: 16,
    width: "100%",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  amountCol: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  savedAmount: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 19,
    fontWeight: "900",
    marginTop: 3,
  },
  summaryBadge: {
    flexShrink: 0,
    backgroundColor: GTA6_THEME.colors.successBg,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "flex-end",
  },
  summaryBadgeLabel: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  summaryBadgeValue: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "900",
  },
  metricsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  metricBox: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "rgba(13, 11, 26, 0.65)",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: "center",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  metricValue: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "900",
  },
  metricLabel: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 2,
    textAlign: "center",
  },
});
