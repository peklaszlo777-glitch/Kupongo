import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { OnlineCouponCard } from "../components/OnlineCouponCard";
import { computeTrustScore, formatRelativeMinutes } from "../services/couponService";
import { GTA6_THEME } from "../theme/gta6Theme";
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
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Élő ellenőrző fejléc */}
      <LinearGradient
        colors={GTA6_THEME.gradients.radarGlass}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.syncCard, GTA6_THEME.shadows.glowTurquoise]}
      >
        <View style={styles.syncInfo}>
          <Text style={styles.syncTitle}>🌐 Napi Frissítésű Magyar Kuponok</Text>
          <Text style={styles.syncSub}>
            {formatRelativeMinutes(lastSyncIso)} • {coupons.length} aktív magyar kód
          </Text>
        </View>
        <TouchableOpacity
          style={styles.syncBtn}
          onPress={onRefresh}
          disabled={isSyncing}
        >
          <Text style={styles.syncBtnText}>
            {isSyncing ? "Frissítés..." : "Frissítés ↻"}
          </Text>
        </TouchableOpacity>
      </LinearGradient>

      {/* Kereső + 90% szűrő */}
      <View style={styles.searchRow}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Webáruház vagy kód keresése (pl. Alza, Wolt)..."
          placeholderTextColor={GTA6_THEME.colors.textMuted}
          style={styles.searchInput}
        />
        <TouchableOpacity
          style={[styles.trustToggle, onlyTrusted90 && styles.trustToggleActive]}
          onPress={() => setOnlyTrusted90((prev) => !prev)}
        >
          <Text
            style={[
              styles.trustToggleText,
              onlyTrusted90 && { color: "#090714" },
            ]}
          >
            90%+
          </Text>
        </TouchableOpacity>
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
            <TouchableOpacity
              key={cat}
              style={[styles.catPill, active && styles.catPillActive]}
              onPress={() => setSelectedCat(cat)}
            >
              <Text style={[styles.catText, active && styles.catTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Lista */}
      {filtered.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Nincs találat a megadott szűrőkre.</Text>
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
    backgroundColor: GTA6_THEME.colors.bgMidnight,
  },
  content: {
    padding: 14,
    paddingBottom: 30,
    width: "100%",
  },
  horizontalScroll: {
    width: "100%",
    maxWidth: "100%",
  },
  syncCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: GTA6_THEME.radii.md,
    padding: 12,
    marginBottom: 12,
  },
  syncInfo: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  syncTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "800",
  },
  syncSub: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    marginTop: 2,
  },
  syncBtn: {
    flexShrink: 0,
    backgroundColor: GTA6_THEME.colors.turquoise,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  syncBtnText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "900",
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
    width: "100%",
    minWidth: 0,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
  },
  trustToggle: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 10,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  trustToggleActive: {
    backgroundColor: GTA6_THEME.colors.turquoise,
  },
  trustToggleText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "900",
  },
  catRow: {
    gap: 8,
    paddingBottom: 12,
  },
  catPill: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  catPillActive: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderColor: GTA6_THEME.colors.hotPink,
  },
  catText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "700",
  },
  catTextActive: {
    color: GTA6_THEME.colors.textIvory,
  },
  emptyBox: {
    padding: 24,
    alignItems: "center",
  },
  emptyText: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 13,
  },
});
