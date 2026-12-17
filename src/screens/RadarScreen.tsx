import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { AppIcon } from "../components/AppIcon";
import { LiquidGlassView, PressableScale, SegmentedControl } from "../components/AppleUI";
import { GtaRadarMap } from "../components/GtaRadarMap";
import { MallSummaryCard } from "../components/MallSummaryCard";
import { StoreMap } from "../components/StoreMap";
import { HUNGARIAN_MALLS } from "../data/malls";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import {
  LoyaltyCard,
  MallSummary,
  MallZone,
  RetailStore,
  StoreProximityResult,
} from "../types/coupon";

interface RadarScreenProps {
  userLat: number;
  userLng: number;
  gpsMode: "demo" | "live";
  gpsStatusLabel: string;
  gpsErrorMessage?: string | null;
  isLocatingGps?: boolean;
  isLoadingRealStores?: boolean;
  radiusMeters: number;
  proximities: StoreProximityResult[];
  mapProximities: StoreProximityResult[];
  mallSummary: MallSummary | null;
  onlyMallFilter: boolean;
  onToggleMallFilter: () => void;
  cooldownHours: number;
  cooldownMutedMessage: string | null;
  onClearCooldowns: () => void;
  onTeleportMall: (mall: MallZone) => void;
  onUseLiveGps: () => void;
  onOpenWatchPreview: () => void;
  onOpenOnboarding: () => void;
  onSimulateEnterStore: (store: RetailStore) => void;
  onOpenStore: (storeId: string) => void;
  getMatchingLoyaltyCard: (store: RetailStore) => LoyaltyCard | null;
  onOpenLoyaltyCard: (card: LoyaltyCard) => void;
}

type StoreBenefitKind = "both" | "card" | "coupon";

const SPATIAL_OPTIONS = [
  { value: "radar", label: "Animált radar", icon: "radar" },
  { value: "map", label: "OpenStreetMap", icon: "map" },
] as const;

export const RadarScreen: React.FC<RadarScreenProps> = ({
  userLat,
  userLng,
  gpsMode,
  gpsStatusLabel,
  gpsErrorMessage = null,
  isLocatingGps = false,
  isLoadingRealStores = false,
  radiusMeters,
  proximities,
  mapProximities,
  mallSummary,
  onlyMallFilter,
  onToggleMallFilter,
  cooldownHours,
  cooldownMutedMessage,
  onClearCooldowns,
  onTeleportMall,
  onUseLiveGps,
  onOpenWatchPreview,
  onOpenOnboarding,
  onSimulateEnterStore,
  onOpenStore,
  getMatchingLoyaltyCard,
  onOpenLoyaltyCard,
}) => {
  const [showDemoLocations, setShowDemoLocations] = useState(false);
  const [spatialView, setSpatialView] = useState<"map" | "radar">("radar");

  // Combine coupon stores & real saved-loyalty-card stores, sorted by distance
  const enrichedStores = useMemo(() => {
    const source = gpsMode === "live" && mapProximities.length > 0 ? mapProximities : proximities;
    const base = source
      .map((item) => {
        const card = getMatchingLoyaltyCard(item.store);
        const realCard = card && card.isDemo !== true ? card : null;
        if (!item.hasCoupons && !realCard) return null;
        const kind: StoreBenefitKind =
          item.hasCoupons && realCard ? "both" : realCard ? "card" : "coupon";
        return { ...item, realCard, kind };
      })
      .filter(
        (
          entry
        ): entry is StoreProximityResult & {
          realCard: LoyaltyCard | null;
          kind: StoreBenefitKind;
        } => entry !== null
      );

    if (onlyMallFilter && mallSummary) {
      return base.filter((item) => item.store.mallId === mallSummary.mall.id);
    }
    return base;
  }, [proximities, mapProximities, gpsMode, getMatchingLoyaltyCard, onlyMallFilter, mallSummary]);

  const featuredStore = enrichedStores[0] ?? null;
  const remainingStores = enrichedStores.slice(1, 24);
  const demoStores = useMemo(
    () => proximities.filter((item) => item.hasCoupons).slice(0, 6),
    [proximities]
  );

  // Discreet Smart Arrival card suggestion when physically inside a saved-card store (live GPS only)
  const smartArrivalReady = useMemo(() => {
    if (gpsMode !== "live") return null;
    return (
      enrichedStores.find((entry) => entry.insideZone && entry.realCard !== null) ??
      null
    );
  }, [gpsMode, enrichedStores]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Discreet Smart Arrival floating Liquid Glass prompt when at a matched card store */}
      {smartArrivalReady && smartArrivalReady.realCard ? (
        <PressableScale
          haptic="light"
          onPress={() => onOpenLoyaltyCard(smartArrivalReady.realCard!)}
          accessibilityLabel={`Smart Arrival: ${smartArrivalReady.realCard.brandName} megnyitása`}
        >
          <LiquidGlassView variant="control" style={styles.smartArrivalPill}>
            <View style={styles.smartArrivalIcon}>
              <AppIcon name="card" size={16} color="#09090F" />
            </View>
            <View style={styles.smartArrivalText}>
              <Text style={styles.smartArrivalEyebrow}>SMART ARRIVAL · KÉZNÉL</Text>
              <Text style={styles.smartArrivalTitle} numberOfLines={1}>
                {smartArrivalReady.realCard.brandName} · {smartArrivalReady.store.name}
              </Text>
            </View>
            <AppIcon name="chevron-right" size={16} color={KUPONGO_THEME.colors.turquoise} />
          </LiquidGlassView>
        </PressableScale>
      ) : null}

      {/* Letisztult helyadat sáv */}
      <View style={styles.locationRow}>
        <View style={styles.locationInfo}>
          <View style={styles.statusMetaRow}>
            <View
              style={[
                styles.statusDot,
                gpsMode === "live" ? styles.statusDotLive : styles.statusDotDemo,
              ]}
            />
            <Text style={styles.statusEyebrow} numberOfLines={1}>
              {gpsMode === "live" ? "ÉLŐ HELYADAT" : "PÉLDAHELYSZÍN"}
            </Text>
          </View>
          <Text style={styles.locationText} numberOfLines={1}>
            {gpsStatusLabel}
          </Text>
          {gpsErrorMessage ? (
            <Text style={styles.errorText}>{gpsErrorMessage}</Text>
          ) : null}
        </View>

        <View style={styles.locationActions}>
          <PressableScale
            haptic="selection"
            onPress={onOpenOnboarding}
            accessibilityLabel="Helyadatok beállítása"
            contentStyle={styles.iconCircleBtn}
          >
            <AppIcon name="location" size={16} color={KUPONGO_THEME.colors.textDusk} />
          </PressableScale>
          <PressableScale
            haptic="selection"
            onPress={onOpenWatchPreview}
            accessibilityLabel="Okosóra előnézet"
            contentStyle={styles.iconCircleBtn}
          >
            <AppIcon name="watch" size={16} color={KUPONGO_THEME.colors.textDusk} />
          </PressableScale>
          <PressableScale
            haptic="light"
            onPress={onUseLiveGps}
            accessibilityLabel="Élő GPS frissítése"
            contentStyle={styles.gpsCircleBtn}
          >
            {isLocatingGps ? (
              <ActivityIndicator size="small" color="#09090F" />
            ) : (
              <AppIcon
                name={gpsMode === "live" ? "refresh" : "navigate"}
                size={16}
                color="#09090F"
              />
            )}
          </PressableScale>
        </View>
      </View>

      {isLoadingRealStores ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={KUPONGO_THEME.colors.turquoise} />
          <Text style={styles.loadingText}>Közeli üzletek frissítése…</Text>
        </View>
      ) : null}

      {cooldownMutedMessage ? (
        <View style={styles.cooldownNotice}>
          <Text style={styles.cooldownNoticeText}>{cooldownMutedMessage}</Text>
          <PressableScale haptic="selection" onPress={onClearCooldowns} hitSlop={8}>
            <Text style={styles.clearNotice}>Törlés</Text>
          </PressableScale>
        </View>
      ) : null}

      {/* Központi Kupon Radar szakasz + Apple Segmented Control */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionEyebrow}>KÖRNYÉKED</Text>
          <Text style={styles.pageTitle}>Kupon Radar</Text>
        </View>
      </View>

      <SegmentedControl
        options={SPATIAL_OPTIONS}
        value={spatialView}
        onChange={setSpatialView}
      />

      {spatialView === "map" ? (
        <StoreMap
          userLat={userLat}
          userLng={userLng}
          radiusMeters={radiusMeters}
          gpsMode={gpsMode}
          proximities={gpsMode === "live" ? mapProximities : enrichedStores}
          onSelectStore={onOpenStore}
          getMatchingLoyaltyCard={getMatchingLoyaltyCard}
          onOpenLoyaltyCard={onOpenLoyaltyCard}
        />
      ) : (
        <GtaRadarMap
          userLat={userLat}
          userLng={userLng}
          radiusMeters={radiusMeters}
          proximities={enrichedStores}
          onSelectStore={onOpenStore}
          getMatchingLoyaltyCard={getMatchingLoyaltyCard}
        />
      )}

      {/* Legközelebbi kiemelt üzlet — 1-koppintásos fő fókusz */}
      {featuredStore ? (
        <PressableScale
          haptic="light"
          onPress={() => onOpenStore(featuredStore.store.id)}
          accessibilityLabel={`Legközelebbi üzlet: ${featuredStore.store.name}`}
          contentStyle={styles.heroCard}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadgeRow}>
              <View
                style={[
                  styles.kindDot,
                  {
                    backgroundColor:
                      featuredStore.kind === "both"
                        ? KUPONGO_THEME.colors.gold
                        : featuredStore.kind === "card"
                          ? KUPONGO_THEME.colors.turquoise
                          : KUPONGO_THEME.colors.hotPink,
                  },
                ]}
              />
              <Text style={styles.heroEyebrow}>
                {featuredStore.insideZone ? "MOST ITT VAGY" : "LEGKÖZELEBBI ÜZLET"}
              </Text>
            </View>
            <Text style={[styles.heroDistance, KUPONGO_THEME.typography.tabular]}>
              {formatDistanceHu(featuredStore.distanceMeters)}
            </Text>
          </View>

          <View style={styles.heroMainRow}>
            <View
              style={[
                styles.heroMonogram,
                featuredStore.kind === "both"
                  ? styles.markBoth
                  : featuredStore.kind === "card"
                    ? styles.markCard
                    : styles.markCoupon,
              ]}
            >
              <Text
                style={[
                  styles.heroMonogramText,
                  featuredStore.kind !== "coupon" && styles.markTextDark,
                ]}
              >
                {featuredStore.store.brandShort}
              </Text>
            </View>

            <View style={styles.heroInfo}>
              <Text style={styles.heroStoreName} numberOfLines={1}>
                {featuredStore.store.name}
              </Text>
              <Text style={styles.heroSubtitle} numberOfLines={1}>
                {featuredStore.store.coupons[0]
                  ? `${featuredStore.store.coupons[0].discountBadge} · ${featuredStore.store.coupons[0].title}`
                  : featuredStore.realCard
                    ? `Mentett ${featuredStore.realCard.brandName} hűségkártya`
                    : featuredStore.store.category}
              </Text>
            </View>
            <AppIcon name="chevron-right" size={18} color={KUPONGO_THEME.colors.textMuted} />
          </View>

          {featuredStore.realCard ? (
            <PressableScale
              haptic="light"
              onPress={() => onOpenLoyaltyCard(featuredStore.realCard!)}
              contentStyle={styles.heroCardShortcut}
            >
              <AppIcon name="card" size={14} color="#09090F" />
              <Text style={styles.heroCardShortcutText} numberOfLines={1}>
                {featuredStore.realCard.brandName} megnyitása
              </Text>
            </PressableScale>
          ) : null}
        </PressableScale>
      ) : null}

      {mallSummary ? (
        <MallSummaryCard
          summary={mallSummary}
          onlyMallFilter={onlyMallFilter}
          onToggleMallFilter={onToggleMallFilter}
          onSelectStore={onOpenStore}
        />
      ) : null}

      {/* Üzletek a közelben — Apple Grouped List */}
      <View style={styles.listHeading}>
        <Text style={styles.sectionTitle}>
          {onlyMallFilter && mallSummary
            ? mallSummary.mall.name.replace(" Bevásárlóközpont", "")
            : "Üzletek a közelben"}
        </Text>
        <Text style={[styles.listCount, KUPONGO_THEME.typography.tabular]}>
          {enrichedStores.length}
        </Text>
      </View>

      {enrichedStores.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <AppIcon name="search" size={20} color={KUPONGO_THEME.colors.textDusk} />
          </View>
          <Text style={styles.emptyTitle}>Nincs közeli kuponos vagy kártyás üzlet</Text>
          <Text style={styles.emptyText}>
            Indítsd el az élő GPS-t, hogy a Kupongo megkeresse a környék valódi üzleteit.
          </Text>
        </View>
      ) : remainingStores.length > 0 ? (
        <View style={styles.groupedList}>
          {remainingStores.map(({ store, distanceMeters, insideZone, realCard, kind }, index) => {
            const topCoupon = store.coupons[0];
            const isLast = index === remainingStores.length - 1;
            const kindLabel =
              kind === "both"
                ? `${topCoupon?.discountBadge || "Kupon"} · Saját kártya`
                : kind === "card"
                  ? `Saját ${realCard?.brandName || "hűségkártya"}`
                  : topCoupon?.discountBadge
                    ? `${topCoupon.discountBadge} · ${
                        topCoupon.redemptionType === "app_redirect"
                          ? "Hivatalos app"
                          : `${store.coupons.length} kupon`
                      }`
                    : `${store.coupons.length} aktív kupon`;

            return (
              <View key={store.id}>
                <PressableScale
                  haptic="light"
                  scaleTo={0.985}
                  onPress={() => onOpenStore(store.id)}
                  contentStyle={styles.listRow}
                >
                  <View
                    style={[
                      styles.rowMark,
                      kind === "both"
                        ? styles.markBoth
                        : kind === "card"
                          ? styles.markCard
                          : styles.markCouponSoft,
                    ]}
                  >
                    <Text
                      style={[
                        styles.rowMarkText,
                        kind !== "coupon" && styles.markTextDark,
                      ]}
                    >
                      {store.brandShort}
                    </Text>
                  </View>

                  <View style={styles.rowBody}>
                    <View style={styles.rowTop}>
                      <Text style={styles.rowName} numberOfLines={1}>
                        {store.name}
                      </Text>
                      <Text
                        style={[
                          styles.rowDistance,
                          KUPONGO_THEME.typography.tabular,
                          insideZone && styles.rowDistanceInside,
                        ]}
                      >
                        {formatDistanceHu(distanceMeters)}
                      </Text>
                    </View>
                    <View style={styles.rowBottom}>
                      <View
                        style={[
                          styles.inlineDot,
                          {
                            backgroundColor:
                              kind === "both"
                                ? KUPONGO_THEME.colors.gold
                                : kind === "card"
                                  ? KUPONGO_THEME.colors.turquoise
                                  : KUPONGO_THEME.colors.hotPink,
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.rowMeta,
                          kind === "both"
                            ? { color: KUPONGO_THEME.colors.gold }
                            : kind === "card"
                              ? { color: KUPONGO_THEME.colors.turquoise }
                              : null,
                        ]}
                        numberOfLines={1}
                      >
                        {kindLabel}
                      </Text>
                    </View>
                  </View>

                  <AppIcon name="chevron-right" size={16} color={KUPONGO_THEME.colors.textMuted} />
                </PressableScale>
                {!isLast ? <View style={styles.insetDivider} /> : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {/* Demóhelyszínek (összecsukható, csak példa módban) */}
      {gpsMode === "demo" ? (
        <View style={styles.demoSection}>
          <PressableScale
            haptic="selection"
            scaleTo={0.99}
            onPress={() => setShowDemoLocations((visible) => !visible)}
            contentStyle={styles.demoHeader}
          >
            <View style={styles.demoHeaderText}>
              <Text style={styles.demoTitle}>Demóhelyszínek kipróbálása</Text>
              <Text style={styles.demoSub}>Plázák és értesítés-előnézet</Text>
            </View>
            <AppIcon
              name={showDemoLocations ? "chevron-up" : "chevron-down"}
              size={16}
              color={KUPONGO_THEME.colors.textDusk}
            />
          </PressableScale>

          {showDemoLocations ? (
            <View style={styles.demoBody}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.mallRow}
              >
                {HUNGARIAN_MALLS.map((mall) => {
                  const active = mallSummary?.mall.id === mall.id;
                  return (
                    <PressableScale
                      key={mall.id}
                      haptic="selection"
                      onPress={() => onTeleportMall(mall)}
                      contentStyle={[styles.mallChip, active && styles.mallChipActive]}
                    >
                      <Text style={[styles.mallChipText, active && styles.mallChipTextActive]}>
                        {mall.name.replace(" Bevásárlóközpont", "")}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>

              <Text style={styles.demoSubLabel}>Értesítés tesztelése</Text>
              {demoStores.slice(0, 4).map(({ store }) => (
                <PressableScale
                  key={store.id}
                  haptic="light"
                  scaleTo={0.99}
                  onPress={() => onSimulateEnterStore(store)}
                  contentStyle={styles.demoStoreRow}
                >
                  <Text style={styles.demoStoreName} numberOfLines={1}>
                    {store.name}
                  </Text>
                  <Text style={styles.demoStoreAction}>Előnézet</Text>
                </PressableScale>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: KUPONGO_THEME.colors.bgMidnight,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 112,
    gap: 14,
  },
  smartArrivalPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 16,
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
  },
  smartArrivalIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    alignItems: "center",
    justifyContent: "center",
  },
  smartArrivalText: { flex: 1, minWidth: 0 },
  smartArrivalEyebrow: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.55,
  },
  smartArrivalTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 1,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  locationInfo: { flex: 1, minWidth: 0 },
  statusMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusDotLive: { backgroundColor: KUPONGO_THEME.colors.turquoise },
  statusDotDemo: { backgroundColor: KUPONGO_THEME.colors.gold },
  statusEyebrow: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.45,
  },
  cooldownChip: {
    color: KUPONGO_THEME.colors.textMuted,
    fontSize: 10,
    fontWeight: "600",
  },
  locationText: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.subhead,
    marginTop: 3,
  },
  errorText: {
    color: KUPONGO_THEME.colors.coral,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
  },
  locationActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  gpsCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
  },
  loadingText: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.footnote,
  },
  cooldownNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: KUPONGO_THEME.radii.md,
    backgroundColor: KUPONGO_THEME.colors.warningBg,
  },
  cooldownNoticeText: {
    flex: 1,
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.footnote,
  },
  clearNotice: {
    color: KUPONGO_THEME.colors.gold,
    fontSize: 12,
    fontWeight: "700",
  },
  sectionHeader: {
    marginTop: 2,
  },
  sectionEyebrow: {
    color: KUPONGO_THEME.colors.turquoise,
    ...KUPONGO_THEME.typography.eyebrow,
  },
  pageTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.title2,
    marginTop: 2,
  },
  heroCard: {
    padding: 15,
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    gap: 11,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  kindDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  heroEyebrow: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.eyebrow,
  },
  heroDistance: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 13,
    fontWeight: "700",
  },
  heroMainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroMonogram: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  heroMonogramText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  heroInfo: { flex: 1, minWidth: 0, gap: 2 },
  heroStoreName: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  heroSubtitle: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.subhead,
  },
  heroCardShortcut: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 38,
    borderRadius: 12,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    paddingHorizontal: 12,
  },
  heroCardShortcutText: {
    color: "#09090F",
    fontSize: 13,
    fontWeight: "700",
  },
  markCoupon: {
    backgroundColor: KUPONGO_THEME.colors.hotPink,
  },
  markCouponSoft: {
    backgroundColor: KUPONGO_THEME.colors.dangerBg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderPink,
  },
  markCard: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
  },
  markBoth: {
    backgroundColor: KUPONGO_THEME.colors.gold,
  },
  markTextDark: {
    color: "#09090F",
  },
  listHeading: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: 4,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.sectionTitle,
  },
  listCount: {
    color: KUPONGO_THEME.colors.textMuted,
    ...KUPONGO_THEME.typography.subhead,
  },
  emptyCard: {
    alignItems: "center",
    padding: 24,
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  emptyIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  emptyTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.cardTitle,
    textAlign: "center",
  },
  emptyText: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.subhead,
    textAlign: "center",
    marginTop: 4,
  },
  groupedList: {
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    overflow: "hidden",
  },
  listRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  insetDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: KUPONGO_THEME.colors.borderSubtle,
    marginLeft: 64,
  },
  rowMark: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  rowMarkText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "800",
  },
  rowBody: { flex: 1, minWidth: 0, gap: 3 },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  rowName: {
    flex: 1,
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.cardTitle,
  },
  rowDistance: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "600",
  },
  rowDistanceInside: {
    color: KUPONGO_THEME.colors.turquoise,
  },
  rowBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  inlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  rowMeta: {
    flex: 1,
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.footnote,
  },
  demoSection: {
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    overflow: "hidden",
  },
  demoHeader: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  demoHeaderText: { flex: 1, gap: 2 },
  demoTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "600",
  },
  demoSub: {
    color: KUPONGO_THEME.colors.textMuted,
    ...KUPONGO_THEME.typography.footnote,
  },
  demoBody: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
  },
  mallRow: { gap: 8, paddingVertical: 12 },
  mallChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: KUPONGO_THEME.radii.pill,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
  },
  mallChipActive: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
  },
  mallChipText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "600",
  },
  mallChipTextActive: {
    color: "#09090F",
    fontWeight: "700",
  },
  demoSubLabel: {
    color: KUPONGO_THEME.colors.textMuted,
    ...KUPONGO_THEME.typography.caption,
    marginBottom: 6,
  },
  demoStoreRow: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
  },
  demoStoreName: {
    flex: 1,
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.subhead,
  },
  demoStoreAction: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "600",
  },
});
