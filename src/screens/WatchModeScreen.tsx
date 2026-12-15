import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

import {
  isDemoLoyaltyCard,
  openExternalTarget,
  resolveRedirectDestination,
} from "../services/appRedirectService";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { resolveLoyaltyImageUri } from "../services/loyaltyImageStorage";
import { findMatchingLoyaltyCardForStore } from "../services/walletService";
import { GTA6_THEME } from "../theme/gta6Theme";
import {
  LoyaltyCard,
  RetailStore,
  SavingsStats,
  StoreCoupon,
  StoreProximityResult,
} from "../types/coupon";

interface WatchModeScreenProps {
  isRoundWatch: boolean;
  isHardwareWatch: boolean;
  isLocatingGps: boolean;
  proximities: StoreProximityResult[];
  loyaltyCards: LoyaltyCard[];
  stats: SavingsStats;
  onRefreshGps: () => void;
  onRedeemCoupon: (store: RetailStore, coupon: StoreCoupon) => void;
  onSnoozeStore: (store: RetailStore) => void;
  onExitWatchMode?: () => void;
}

type WatchTab = "nearby" | "cards" | "savings";

const WatchLoyaltyImage: React.FC<{ imageUri?: string; height?: number }> = ({
  imageUri,
  height = 68,
}) => {
  const [resolvedUri, setResolvedUri] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    resolveLoyaltyImageUri(imageUri)
      .then((uri) => {
        if (active) setResolvedUri(uri);
      })
      .catch(() => {
        if (active) setResolvedUri(null);
      });
    return () => {
      active = false;
    };
  }, [imageUri]);

  return resolvedUri ? (
    <Image
      source={{ uri: resolvedUri }}
      style={{ width: "100%", height, backgroundColor: "#FFFFFF", borderRadius: 8 }}
      resizeMode="contain"
    />
  ) : null;
};

export const WatchModeScreen: React.FC<WatchModeScreenProps> = ({
  isRoundWatch,
  isHardwareWatch,
  isLocatingGps,
  proximities,
  loyaltyCards,
  stats,
  onRefreshGps,
  onRedeemCoupon,
  onSnoozeStore,
  onExitWatchMode,
}) => {
  const { width } = useWindowDimensions();
  const [watchTab, setWatchTab] = useState<WatchTab>("nearby");
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string>("");

  const horizontalInset = isRoundWatch
    ? Math.max(18, Math.round(width * 0.12))
    : 12;

  const selectedStoreProx = useMemo(
    () =>
      selectedStoreId
        ? proximities.find((p) => p.store.id === selectedStoreId) ?? null
        : null,
    [selectedStoreId, proximities]
  );

  const selectedCard = useMemo(
    () =>
      selectedCardId
        ? loyaltyCards.find((c) => c.id === selectedCardId) ?? null
        : null,
    [selectedCardId, loyaltyCards]
  );

  const visibleStores = useMemo(
    () => proximities.filter((p) => p.hasCoupons).slice(0, 14),
    [proximities]
  );

  // 1) Üzlet részletező nézet órán
  if (selectedStoreProx) {
    const { store, distanceMeters: dist } = selectedStoreProx;
    const topCoupon = store.coupons[0] ?? null;
    const matchingCard = findMatchingLoyaltyCardForStore(store, loyaltyCards);
    const hasRealCard = Boolean(matchingCard && !isDemoLoyaltyCard(matchingCard));
    const redirectTarget = topCoupon
      ? resolveRedirectDestination(topCoupon, store.name)
      : null;

    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalInset },
        ]}
      >
        <TouchableOpacity
          style={styles.backPill}
          activeOpacity={0.85}
          onPress={() => {
            setSelectedStoreId(null);
            setStatusNote("");
          }}
        >
          <Text style={styles.backPillText}>← Vissza</Text>
        </TouchableOpacity>

        <View style={styles.detailCard}>
          <Text style={styles.detailBadge}>
            {topCoupon?.discountBadge || "KUPON"} • {formatDistanceHu(dist)}
          </Text>
          <Text style={styles.detailStore} numberOfLines={2}>
            {store.name}
          </Text>
          {topCoupon && (
            <Text style={styles.detailTitle}>{topCoupon.title}</Text>
          )}
        </View>

        {hasRealCard && matchingCard && (
          <View style={styles.loyaltyCardPanel}>
            <Text style={styles.loyaltyCardBrand}>{matchingCard.brandName}</Text>
            {matchingCard.imageUri ? (
              <WatchLoyaltyImage imageUri={matchingCard.imageUri} height={68} />
            ) : (
              <Text style={styles.cardImageMissing}>
                Ehhez a kártyához még nincs eredeti kép mentve.
              </Text>
            )}
          </View>
        )}

        {redirectTarget && (
          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.85}
            onPress={() => openExternalTarget(redirectTarget)}
          >
            <Text style={styles.primaryBtnText}>
              {redirectTarget.targetKind === "web"
                ? "🌐 Oldal megnyitása"
                : "📲 App indítása"}
            </Text>
          </TouchableOpacity>
        )}

        {topCoupon && (
          <TouchableOpacity
            style={styles.redeemBtn}
            activeOpacity={0.85}
            onPress={() => {
              onRedeemCoupon(store, topCoupon);
              setStatusNote("Beváltottként jelölve ✓");
            }}
          >
            <Text style={styles.redeemBtnText}>✓ Beváltottam</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.secondaryBtn}
          activeOpacity={0.85}
          onPress={() => {
            onSnoozeStore(store);
            setStatusNote("Elnémítva 12 órára.");
          }}
        >
          <Text style={styles.secondaryBtnText}>🔕 Némítás 12ó</Text>
        </TouchableOpacity>

        {Boolean(statusNote) && (
          <Text style={styles.statusText}>{statusNote}</Text>
        )}
      </ScrollView>
    );
  }

  // 2) Kártya teljes órás vonalkód nézete
  if (selectedCard) {
    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalInset },
        ]}
      >
        <TouchableOpacity
          style={styles.backPill}
          activeOpacity={0.85}
          onPress={() => setSelectedCardId(null)}
        >
          <Text style={styles.backPillText}>← Kártyák</Text>
        </TouchableOpacity>

        <View style={styles.loyaltyCardPanel}>
          <Text style={styles.loyaltyCardBrand}>{selectedCard.brandName}</Text>
          {selectedCard.imageUri ? (
            <WatchLoyaltyImage imageUri={selectedCard.imageUri} height={92} />
          ) : (
            <Text style={styles.cardImageMissing}>
              Nincs eredeti kártyakép. A telefonos tárcában tölts fel fotót vagy képernyőképet.
            </Text>
          )}
          {Boolean(selectedCard.note) && (
            <Text style={styles.cardNote}>{selectedCard.note}</Text>
          )}
        </View>
      </ScrollView>
    );
  }

  // 3) Fő órás képernyő (Boltok / Kártyák / Spórolás)
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingHorizontal: horizontalInset },
      ]}
    >
      <Text style={styles.watchLogo}>KUPONGO</Text>

      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabChip, watchTab === "nearby" && styles.tabChipActive]}
          onPress={() => setWatchTab("nearby")}
        >
          <Text
            style={[
              styles.tabChipText,
              watchTab === "nearby" && styles.tabChipTextActive,
            ]}
          >
            Boltok
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabChip, watchTab === "cards" && styles.tabChipActive]}
          onPress={() => setWatchTab("cards")}
        >
          <Text
            style={[
              styles.tabChipText,
              watchTab === "cards" && styles.tabChipTextActive,
            ]}
          >
            Kártyák
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabChip,
            watchTab === "savings" && styles.tabChipActive,
          ]}
          onPress={() => setWatchTab("savings")}
        >
          <Text
            style={[
              styles.tabChipText,
              watchTab === "savings" && styles.tabChipTextActive,
            ]}
          >
            Állapot
          </Text>
        </TouchableOpacity>
      </View>

      {watchTab === "nearby" && (
        <>
          <TouchableOpacity
            style={styles.gpsBtn}
            activeOpacity={0.85}
            onPress={onRefreshGps}
          >
            <Text style={styles.gpsBtnText}>
              {isLocatingGps ? "GPS keresés..." : "📍 GPS Frissítés"}
            </Text>
          </TouchableOpacity>

          {visibleStores.map(({ store, distanceMeters: dist, insideZone }) => {
            const top = store.coupons[0];
            return (
              <TouchableOpacity
                key={store.id}
                style={[styles.storePill, insideZone && styles.storePillHot]}
                activeOpacity={0.85}
                onPress={() => setSelectedStoreId(store.id)}
              >
                <View style={styles.storeLeft}>
                  <Text style={styles.storeName} numberOfLines={1}>
                    {store.name}
                  </Text>
                  <Text style={styles.storeMeta} numberOfLines={1}>
                    {formatDistanceHu(dist)}
                  </Text>
                </View>
                <View style={styles.discountChip}>
                  <Text style={styles.discountChipText} numberOfLines={1}>
                    {top?.discountBadge || "KUPON"}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </>
      )}

      {watchTab === "cards" && (
        <>
          {loyaltyCards.length === 0 ? (
            <Text style={styles.emptyWatchText}>
              Még nincs mentett kártyád. Adj hozzá egyet a telefonos Tárca fülön!
            </Text>
          ) : (
            loyaltyCards.map((card) => (
              <TouchableOpacity
                key={card.id}
                style={styles.storePill}
                activeOpacity={0.85}
                onPress={() => setSelectedCardId(card.id)}
              >
                <View style={styles.storeLeft}>
                  <Text style={styles.storeName} numberOfLines={1}>
                    {card.brandName}
                  </Text>
                  <Text style={styles.storeMeta} numberOfLines={1}>
                    {card.imageUri ? "Eredeti kártyakép" : "Kártyakép nincs feltöltve"}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>
            ))
          )}
        </>
      )}

      {watchTab === "savings" && (
        <View style={styles.savingsCard}>
          <Text style={styles.savingsLabel}>KUPONGO ÁLLAPOT</Text>
          <Text style={styles.savingsAmount} numberOfLines={1} adjustsFontSizeToFit>
            {stats.redemptionsCount} beváltás
          </Text>
          <Text style={styles.savingsSub}>
            {loyaltyCards.length} mentett hűségkártya
          </Text>
        </View>
      )}

      {!isHardwareWatch && onExitWatchMode && (
        <TouchableOpacity
          style={styles.exitBtn}
          activeOpacity={0.85}
          onPress={onExitWatchMode}
        >
          <Text style={styles.exitBtnText}>📱 Vissza telefon nézetbe</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#06050C",
  },
  scrollContent: {
    paddingTop: 22,
    paddingBottom: 38,
    gap: 8,
    alignItems: "stretch",
  },
  watchLogo: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.6,
    textAlign: "center",
    marginBottom: 2,
  },
  tabRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 4,
    marginBottom: 4,
  },
  tabChip: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 999,
    backgroundColor: "#141226",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    alignItems: "center",
  },
  tabChipActive: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderColor: GTA6_THEME.colors.hotPink,
  },
  tabChipText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    fontWeight: "800",
  },
  tabChipTextActive: {
    color: "#FFFFFF",
  },
  gpsBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
  },
  gpsBtnText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "900",
  },
  storePill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#141225",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 18,
    paddingVertical: 9,
    paddingHorizontal: 12,
    gap: 6,
  },
  storePillHot: {
    borderColor: GTA6_THEME.colors.turquoise,
    backgroundColor: "#13222A",
  },
  storeLeft: {
    flex: 1,
    minWidth: 0,
  },
  storeName: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  storeMeta: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    fontWeight: "700",
  },
  discountChip: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
    maxWidth: 74,
  },
  discountChipText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },
  chevron: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 18,
    fontWeight: "900",
  },
  backPill: {
    alignSelf: "center",
    backgroundColor: "#1B1830",
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  backPillText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },
  detailCard: {
    backgroundColor: "#141226",
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    alignItems: "center",
    gap: 4,
  },
  detailBadge: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
  },
  detailStore: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
  },
  detailTitle: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    textAlign: "center",
    lineHeight: 14,
  },
  loyaltyCardPanel: {
    backgroundColor: "#141226",
    borderRadius: 14,
    padding: 8,
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  loyaltyCardBrand: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },
  cardImageMissing: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    lineHeight: 15,
    textAlign: "center",
  },
  cardNote: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 9,
    textAlign: "center",
  },
  primaryBtn: {
    backgroundColor: GTA6_THEME.colors.turquoise,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "900",
  },
  redeemBtn: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  redeemBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  secondaryBtn: {
    backgroundColor: "#1B1830",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  secondaryBtnText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 11,
    fontWeight: "800",
  },
  statusText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 2,
  },
  savingsCard: {
    backgroundColor: "#141226",
    borderRadius: 18,
    padding: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    gap: 4,
  },
  savingsLabel: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  savingsAmount: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 22,
    fontWeight: "900",
  },
  savingsSub: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  emptyWatchText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 11,
    textAlign: "center",
    padding: 10,
    lineHeight: 16,
  },
  exitBtn: {
    marginTop: 4,
    backgroundColor: "#1B1830",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  exitBtnText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    fontWeight: "800",
  },
});
