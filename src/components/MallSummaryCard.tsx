import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { GTA6_THEME } from "../theme/gta6Theme";
import { MallSummary } from "../types/coupon";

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

  return (
    <LinearGradient
      colors={["#1B1B30", "#141626", "#101B28"] as const}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, GTA6_THEME.shadows.glowTurquoise]}
    >
      <View style={styles.topRow}>
        <View style={styles.chip}>
          <Text style={styles.chipText}>PLÁZA ÖSSZEFOGLALÓ · {summary.distanceMeters} m</Text>
        </View>
        <TouchableOpacity
          onPress={onToggleMallFilter}
          style={[styles.filterBtn, onlyMallFilter && styles.filterBtnActive]}
        >
          <Text style={[styles.filterBtnText, onlyMallFilter && styles.filterBtnTextActive]}>
            {onlyMallFilter ? "✓ Csak pláza boltok" : "Csak pláza boltok"}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.headline}>{summary.headline}</Text>
      <Text style={styles.subline}>
        {summary.storesWithCoupons} kuponos üzletben összesen {summary.totalActiveCoupons} beváltási ajánlat vár rád itt.
      </Text>

      {summary.topStores.length > 0 && (
        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          style={{ width: "100%", maxWidth: "100%" }}
          contentContainerStyle={styles.pillsRow}
        >
          {summary.topStores.map((st) => (
            <TouchableOpacity
              key={st.storeId}
              style={styles.storePill}
              onPress={() => onSelectStore(st.storeId)}
            >
              <Text style={styles.pillStore}>{st.storeName.split(" ")[0]}</Text>
              <Text style={styles.pillBadge}>{st.topBadge || `${st.couponCount} kupon`}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: GTA6_THEME.radii.md,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    padding: 13,
    marginTop: 12,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    rowGap: 6,
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    flexShrink: 1,
    backgroundColor: GTA6_THEME.colors.successBg,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  filterBtn: {
    flexShrink: 0,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    backgroundColor: GTA6_THEME.colors.dangerBg,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  filterBtnActive: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderColor: GTA6_THEME.colors.hotPink,
  },
  filterBtnText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "800",
  },
  filterBtnTextActive: {
    color: GTA6_THEME.colors.textIvory,
  },
  headline: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "900",
  },
  subline: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    marginTop: 2,
  },
  pillsRow: {
    gap: 8,
    paddingTop: 10,
  },
  storePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(13, 11, 26, 0.72)",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillStore: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "800",
  },
  pillBadge: {
    color: GTA6_THEME.colors.gold,
    fontSize: 11,
    fontWeight: "900",
  },
});
