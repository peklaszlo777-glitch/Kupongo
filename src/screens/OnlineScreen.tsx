import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { AppIcon } from "../components/AppIcon";
import { PressableScale } from "../components/AppleUI";
import { OnlineCouponCard } from "../components/OnlineCouponCard";
import { computeTrustScore, formatRelativeMinutes } from "../services/couponService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { OnlineCategory, OnlineCoupon } from "../types/coupon";

interface OnlineScreenProps {
  coupons: OnlineCoupon[];
  savedIds: string[];
  copiedCode: string | null;
  lastSyncIso: string;
  isSyncing: boolean;
  onRefresh: () => void;
  onCopyCode: (coupon: OnlineCoupon) => void;
  onToggleSave: (couponId: string) => void;
  onVote: (couponId: string, worked: boolean) => void;
  onRedeem?: (coupon: OnlineCoupon) => void;
}

const CATEGORIES: ("Mind" | OnlineCategory)[] = [
  "Mind",
  "Elektronika",
  "Szépség & Drogéria",
  "Divat",
  "Étel & Kiszállítás",
  "Sport & Otthon",
  "Utazás",
];

export const OnlineScreen: React.FC<OnlineScreenProps> = ({
  coupons,
  savedIds,
  copiedCode,
  lastSyncIso,
  isSyncing,
  onRefresh,
  onCopyCode,
  onToggleSave,
  onVote,
  onRedeem,
}) => {
  const [search, setSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState<"Mind" | OnlineCategory>("Mind");
  const [onlyTrusted90, setOnlyTrusted90] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return coupons.filter((c) => {
      if (selectedCat !== "Mind" && c.category !== selectedCat) return false;
      if (onlyTrusted90 && (c.status !== "verified" || computeTrustScore(c) < 90)) {
        return false;
      }
      if (
        q &&
        !c.storeName.toLowerCase().includes(q) &&
        !c.title.toLowerCase().includes(q) &&
        !c.code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [coupons, search, selectedCat, onlyTrusted90]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Apple Large Title header + diszkrét frissítés */}
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>ONLINE AJÁNLATOK</Text>
          <Text style={styles.title}>Online kuponok</Text>
          <Text style={[styles.subtitle, KUPONGO_THEME.typography.tabular]}>
            {formatRelativeMinutes(lastSyncIso)} · {coupons.length} hivatalos kód
          </Text>
        </View>

        <PressableScale
          haptic="light"
          disabled={isSyncing}
          onPress={onRefresh}
          accessibilityLabel="Kuponok frissítése"
          contentStyle={styles.refreshBtn}
        >
          {isSyncing ? (
            <ActivityIndicator size="small" color={KUPONGO_THEME.colors.turquoise} />
          ) : (
            <AppIcon name="refresh" size={18} color={KUPONGO_THEME.colors.turquoise} />
          )}
        </PressableScale>
      </View>

      {/* Keresőmező + 90%+ szűrő */}
      <View style={styles.searchRow}>
        <View style={styles.searchField}>
          <AppIcon name="search" size={16} color={KUPONGO_THEME.colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Webáruház vagy kód keresése"
            placeholderTextColor={KUPONGO_THEME.colors.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 ? (
            <PressableScale
              haptic="selection"
              onPress={() => setSearch("")}
              hitSlop={8}
              accessibilityLabel="Keresés törlése"
            >
              <AppIcon name="close" size={15} color={KUPONGO_THEME.colors.textMuted} />
            </PressableScale>
          ) : null}
        </View>

        <PressableScale
          haptic="selection"
          onPress={() => setOnlyTrusted90((prev) => !prev)}
          accessibilityState={{ selected: onlyTrusted90 }}
          contentStyle={[styles.trustToggle, onlyTrusted90 && styles.trustToggleActive]}
        >
          <Text
            style={[
              styles.trustToggleText,
              KUPONGO_THEME.typography.tabular,
              onlyTrusted90 && styles.trustToggleTextActive,
            ]}
          >
            90%+
          </Text>
        </PressableScale>
      </View>

      {/* Kategória választó */}
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.horizontalScroll}
        contentContainerStyle={styles.catRow}
      >
        {CATEGORIES.map((cat) => {
          const active = selectedCat === cat;
          return (
            <PressableScale
              key={cat}
              haptic="selection"
              onPress={() => setSelectedCat(cat)}
              accessibilityState={{ selected: active }}
              contentStyle={[styles.catPill, active && styles.catPillActive]}
            >
              <Text style={[styles.catText, active && styles.catTextActive]}>
                {cat}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      {filtered.length === 0 ? (
        <View style={styles.emptyBox}>
          <AppIcon name="search" size={22} color={KUPONGO_THEME.colors.textMuted} />
          <Text style={styles.emptyText}>
            {!search.trim() && !onlyTrusted90 && selectedCat !== "Mind"
              ? "Ebben a kategóriában jelenleg nincs aktív, hivatalos webáruház-oldalon igazolt kuponkód."
              : "Nincs találat a megadott szűrőkre."}
          </Text>
        </View>
      ) : (
        filtered.map((c) => (
          <OnlineCouponCard
            key={c.id}
            coupon={c}
            isSaved={savedIds.includes(c.id)}
            isCopied={copiedCode === c.code}
            onCopyCode={onCopyCode}
            onToggleSave={onToggleSave}
            onVote={onVote}
            onRedeem={onRedeem}
          />
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    minWidth: 0,
    backgroundColor: KUPONGO_THEME.colors.bgMidnight,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 112,
    width: "100%",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
  },
  headerText: { flex: 1, minWidth: 0 },
  eyebrow: {
    color: KUPONGO_THEME.colors.turquoise,
    ...KUPONGO_THEME.typography.eyebrow,
  },
  title: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.largeTitle,
    marginTop: 2,
  },
  subtitle: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.footnote,
    marginTop: 4,
  },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
    width: "100%",
    minWidth: 0,
  },
  searchField: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
    paddingVertical: 8,
  },
  trustToggle: {
    minHeight: 42,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    justifyContent: "center",
    alignItems: "center",
  },
  trustToggleActive: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderColor: KUPONGO_THEME.colors.turquoise,
  },
  trustToggleText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12.5,
    fontWeight: "700",
  },
  trustToggleTextActive: {
    color: "#09090F",
  },
  horizontalScroll: {
    width: "100%",
    maxWidth: "100%",
  },
  catRow: {
    gap: 7,
    paddingBottom: 14,
  },
  catPill: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  catPillActive: {
    backgroundColor: KUPONGO_THEME.colors.textIvory,
    borderColor: KUPONGO_THEME.colors.textIvory,
  },
  catText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12.5,
    fontWeight: "600",
  },
  catTextActive: {
    color: "#09090F",
    fontWeight: "700",
  },
  emptyBox: {
    padding: 32,
    alignItems: "center",
    gap: 8,
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  emptyText: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.subhead,
    textAlign: "center",
  },
});
