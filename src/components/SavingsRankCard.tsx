import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { KUPONGO_THEME } from "../theme/gta6Theme";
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
  const feedbackCount = stats.votesCount + stats.submissionsCount;

  return (
    <View style={styles.card}>
      <View style={styles.metricsRow}>
        <View style={styles.metricCell}>
          <Text
            style={[
              styles.metricValue,
              styles.metricValueTurquoise,
              KUPONGO_THEME.typography.tabular,
            ]}
          >
            {cardsCount}
          </Text>
          <Text style={styles.metricLabel}>Hűségkártya</Text>
        </View>

        <View style={styles.verticalDivider} />

        <View style={styles.metricCell}>
          <Text style={[styles.metricValue, KUPONGO_THEME.typography.tabular]}>
            {savedCouponsCount}
          </Text>
          <Text style={styles.metricLabel}>Mentett kupon</Text>
        </View>

        <View style={styles.verticalDivider} />

        <View style={styles.metricCell}>
          <Text style={[styles.metricValue, KUPONGO_THEME.typography.tabular]}>
            {stats.redemptionsCount}
          </Text>
          <Text style={styles.metricLabel}>Beváltás</Text>
        </View>
      </View>

      {feedbackCount > 0 ? (
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>
            {feedbackCount} közösségi visszajelzés rögzítve ezen a készüléken
          </Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderRadius: KUPONGO_THEME.radii.lg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    overflow: "hidden",
  },
  metricsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    paddingHorizontal: 8,
  },
  metricCell: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    paddingHorizontal: 4,
  },
  metricValue: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  metricValueTurquoise: {
    color: KUPONGO_THEME.colors.turquoise,
  },
  metricLabel: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    marginTop: 3,
    textAlign: "center",
  },
  verticalDivider: {
    width: 1,
    height: 28,
    backgroundColor: KUPONGO_THEME.colors.borderSubtle,
  },
  footerRow: {
    borderTopWidth: 1,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  footerText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    textAlign: "center",
  },
});
