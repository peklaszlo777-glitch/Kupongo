import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { KUPONGO_THEME } from "../theme/gta6Theme";
import { MallSummary } from "../types/coupon";
import { AppIcon } from "./AppIcon";
import { PressableScale } from "./AppleUI";

interface MallSummaryCardProps {
  summary: MallSummary | null;
  onlyMallFilter: boolean;
  onToggleMallFilter: () => void;
  onSelectStore: (storeId: string) => void;
}

export const MallSummaryCard: React.FC<MallSummaryCardProps> = ({
  summary,
  onlyMallFilter,
  onToggleMallFilter,
  onSelectStore,
}) => {
  if (!summary) return null;

  const shortMallName = summary.mall.name.replace(" Bevásárlóközpont", "");

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <View style={styles.eyebrowRow}>
            <AppIcon name="mall" size={13} color={KUPONGO_THEME.colors.turquoise} />
            <Text style={[styles.eyebrow, KUPONGO_THEME.typography.tabular]}>
              {shortMallName} · {summary.distanceMeters} m
            </Text>
          </View>
          <Text style={styles.headline}>
            {summary.storesWithCoupons} üzletben {summary.totalActiveCoupons} aktív ajánlat
          </Text>
        </View>

        <PressableScale
          haptic="selection"
          onPress={onToggleMallFilter}
          contentStyle={[styles.filterBtn, onlyMallFilter && styles.filterBtnActive]}
        >
          {onlyMallFilter ? (
            <AppIcon name="check" size={13} color="#09090F" />
          ) : null}
          <Text style={[styles.filterBtnText, onlyMallFilter && styles.filterBtnTextActive]}>
            Csak itt
          </Text>
        </PressableScale>
      </View>

      {summary.topStores.length > 0 ? (
        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.scroll}
          contentContainerStyle={styles.pillsRow}
        >
          {summary.topStores.map((st) => (
            <PressableScale
              key={st.storeId}
              haptic="light"
              onPress={() => onSelectStore(st.storeId)}
              contentStyle={styles.storePill}
            >
              <Text style={styles.pillStore}>{st.storeName.split(" ")[0]}</Text>
              <Text style={[styles.pillBadge, KUPONGO_THEME.typography.tabular]}>
                {st.topBadge || `${st.couponCount} db`}
              </Text>
            </PressableScale>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    padding: 14,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  eyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  eyebrow: {
    color: KUPONGO_THEME.colors.turquoise,
    ...KUPONGO_THEME.typography.caption,
  },
  headline: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.cardTitle,
  },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: KUPONGO_THEME.radii.pill,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  filterBtnActive: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderColor: KUPONGO_THEME.colors.turquoise,
  },
  filterBtnText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "600",
  },
  filterBtnTextActive: {
    color: "#09090F",
    fontWeight: "700",
  },
  scroll: {
    width: "100%",
    maxWidth: "100%",
  },
  pillsRow: {
    gap: 8,
    paddingTop: 12,
  },
  storePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderRadius: KUPONGO_THEME.radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  pillStore: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "600",
  },
  pillBadge: {
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 12,
    fontWeight: "700",
  },
});
