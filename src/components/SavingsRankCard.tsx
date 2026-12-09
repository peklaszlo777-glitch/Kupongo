import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { computeViceRank } from "../services/walletService";
import { GTA6_THEME } from "../theme/gta6Theme";
import { SavingsStats } from "../types/coupon";

interface SavingsRankCardProps {
  stats: SavingsStats;
}

export const SavingsRankCard: React.FC<SavingsRankCardProps> = ({ stats }) => {
  const rank = computeViceRank(stats.xp);

  return (
    <LinearGradient
      colors={["#1B182E", "#141626", "#101B28"] as const}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, GTA6_THEME.shadows.glowPink]}
    >
      <View style={styles.topRow}>
        <View style={styles.amountCol}>
          <Text style={styles.label}>MEGTAKARÍTOTT ÖSSZEG</Text>
          <Text style={styles.savedAmount} numberOfLines={1} adjustsFontSizeToFit>
            {stats.totalSavedHuf.toLocaleString("hu-HU")} Ft
          </Text>
        </View>
        <View style={styles.rankBadge}>
          <Text style={styles.rankLevel}>SZINT {rank.level}</Text>
          <Text style={styles.rankTitle}>{rank.title}</Text>
        </View>
      </View>

      <View style={styles.progressSection}>
        <View style={styles.progressLabels}>
          <Text style={styles.xpText}>{stats.xp} Kupon XP</Text>
          <Text style={styles.xpNext} numberOfLines={1}>
            {rank.level >= 5
              ? "Maximális Rang!"
              : `Következő szint: ${rank.nextLevelXp} XP (${rank.progressPct}%)`}
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <LinearGradient
            colors={[
              GTA6_THEME.colors.hotPink,
              GTA6_THEME.colors.coral,
              GTA6_THEME.colors.turquoise,
            ] as const}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.progressFill, { width: `${rank.progressPct}%` }]}
          />
        </View>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{stats.redemptionsCount}</Text>
          <Text style={styles.metricLabel}>Beváltás (+40 XP)</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{stats.votesCount}</Text>
          <Text style={styles.metricLabel}>Szavazat (+15 XP)</Text>
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>{stats.submissionsCount}</Text>
          <Text style={styles.metricLabel}>Beküldött (+50 XP)</Text>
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
    fontSize: 25,
    fontWeight: "900",
    marginTop: 2,
  },
  rankBadge: {
    flexShrink: 0,
    backgroundColor: GTA6_THEME.colors.warningBg,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.gold,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "flex-end",
  },
  rankLevel: {
    color: GTA6_THEME.colors.gold,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  rankTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "900",
  },
  progressSection: {
    marginTop: 12,
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 5,
  },
  xpText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "800",
    flexShrink: 0,
  },
  xpNext: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 11,
    flexShrink: 1,
    textAlign: "right",
  },
  progressTrack: {
    height: 8,
    backgroundColor: GTA6_THEME.colors.bgInset,
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  progressFill: {
    height: "100%",
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderRadius: 999,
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
