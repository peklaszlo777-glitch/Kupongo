import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { AppIcon } from "../components/AppIcon";
import { GtaRadarMap } from "../components/GtaRadarMap";
import { MallSummaryCard } from "../components/MallSummaryCard";
import { StoreMap } from "../components/StoreMap";
import { HUNGARIAN_MALLS } from "../data/malls";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import {
  MallSummary,
  MallZone,
  LoyaltyCard,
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
  const [spatialView, setSpatialView] = useState<"map" | "radar">("map");
  const couponProximities = useMemo(
    () => proximities.filter((item) => item.hasCoupons),
    [proximities]
  );
  const visibleStores = useMemo(() => {
    if (onlyMallFilter && mallSummary) {
      return couponProximities.filter(
        (item) => item.store.mallId === mallSummary.mall.id
      );
    }
    return couponProximities;
  }, [couponProximities, onlyMallFilter, mallSummary]);

  const demoStores = couponProximities.slice(0, 8);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.statusCard}>
        <View style={styles.statusMain}>
          <View style={styles.statusTitleRow}>
            <View
              style={[
                styles.statusDot,
                gpsMode === "live" ? styles.statusDotLive : styles.statusDotDemo,
              ]}
            />
            <Text style={styles.statusEyebrow}>
              {gpsMode === "live" ? "ÉLŐ HELYADAT" : "PÉLDAHELYSZÍN"}
            </Text>
            {cooldownHours > 0 ? (
              <Text style={styles.cooldownLabel}>ÚJRAJELZÉS {cooldownHours}ó</Text>
            ) : null}
          </View>
          <Text style={styles.statusLocation} numberOfLines={2}>
            {gpsStatusLabel}
          </Text>
          {gpsErrorMessage ? (
            <Text style={styles.errorText}>{gpsErrorMessage}</Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={styles.gpsButton}
          activeOpacity={0.84}
          onPress={onUseLiveGps}
          accessibilityLabel="Élő GPS frissítése"
        >
          {isLocatingGps ? (
            <ActivityIndicator size="small" color="#09120F" />
          ) : (
            <AppIcon name={gpsMode === "live" ? "refresh" : "navigate"} size={19} color="#09120F" />
          )}
        </TouchableOpacity>
      </View>

      {isLoadingRealStores ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={KUPONGO_THEME.colors.turquoise} />
          <Text style={styles.loadingText}>Valós közeli üzletek keresése…</Text>
        </View>
      ) : null}

      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.quickAction} onPress={onOpenOnboarding} activeOpacity={0.82}>
          <AppIcon name="location" size={17} color={KUPONGO_THEME.colors.turquoise} />
          <Text style={styles.quickActionText}>Helyadatok</Text>
          <AppIcon name="chevron-right" size={15} color={KUPONGO_THEME.colors.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickAction} onPress={onOpenWatchPreview} activeOpacity={0.82}>
          <AppIcon name="watch" size={17} color={KUPONGO_THEME.colors.textDusk} />
          <Text style={styles.quickActionText}>Óra előnézet</Text>
          <AppIcon name="chevron-right" size={15} color={KUPONGO_THEME.colors.textMuted} />
        </TouchableOpacity>
      </View>

      {cooldownMutedMessage ? (
        <View style={styles.cooldownNotice}>
          <Text style={styles.cooldownNoticeText}>{cooldownMutedMessage}</Text>
          <TouchableOpacity onPress={onClearCooldowns} hitSlop={8}>
            <Text style={styles.clearNotice}>Törlés</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {mallSummary ? (
        <MallSummaryCard
          summary={mallSummary}
          onlyMallFilter={onlyMallFilter}
          onToggleMallFilter={onToggleMallFilter}
          onSelectStore={onOpenStore}
        />
      ) : null}

      <View style={styles.radarHeading}>
        <View style={styles.radarHeadingText}>
          <Text style={styles.eyebrow}>KÖRNYÉKED</Text>
          <Text style={styles.sectionTitle}>Kupon Radar</Text>
        </View>
        <View style={styles.radarCount}>
          <Text style={styles.radarCountText}>{couponProximities.length} üzlet</Text>
        </View>
      </View>

      <View style={styles.spatialModeRow}>
        <TouchableOpacity
          style={[styles.spatialModeButton, spatialView === "map" && styles.spatialModeButtonActive]}
          activeOpacity={0.82}
          onPress={() => setSpatialView("map")}
          accessibilityRole="button"
          accessibilityState={{ selected: spatialView === "map" }}
        >
          <AppIcon name="map" size={14} color={spatialView === "map" ? KUPONGO_THEME.colors.turquoise : KUPONGO_THEME.colors.textDusk} />
          <Text style={[styles.spatialModeText, spatialView === "map" && styles.spatialModeTextActive]}>Google Térkép</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.spatialModeButton, spatialView === "radar" && styles.spatialModeButtonActive]}
          activeOpacity={0.82}
          onPress={() => setSpatialView("radar")}
          accessibilityRole="button"
          accessibilityState={{ selected: spatialView === "radar" }}
        >
          <AppIcon name="radar" size={14} color={spatialView === "radar" ? KUPONGO_THEME.colors.turquoise : KUPONGO_THEME.colors.textDusk} />
          <Text style={[styles.spatialModeText, spatialView === "radar" && styles.spatialModeTextActive]}>Animált radar</Text>
        </TouchableOpacity>
      </View>

      {spatialView === "map" ? (
        gpsMode === "live" ? (
          <StoreMap
            userLat={userLat}
            userLng={userLng}
            radiusMeters={radiusMeters}
            proximities={mapProximities}
            onSelectStore={onOpenStore}
            getMatchingLoyaltyCard={getMatchingLoyaltyCard}
            onOpenLoyaltyCard={onOpenLoyaltyCard}
          />
        ) : (
          <View style={styles.mapGpsNotice}>
            <AppIcon name="location" size={20} color={KUPONGO_THEME.colors.turquoise} />
            <View style={styles.mapGpsNoticeText}>
              <Text style={styles.emptyTitle}>A valós térképhez élő GPS kell</Text>
              <Text style={styles.emptyText}>Demókoordinátákat nem jelenítünk meg a Google Térképen.</Text>
            </View>
            <TouchableOpacity style={styles.mapGpsButton} onPress={onUseLiveGps} activeOpacity={0.82}>
              <Text style={styles.mapGpsButtonText}>GPS indítása</Text>
            </TouchableOpacity>
          </View>
        )
      ) : (
        <GtaRadarMap
          userLat={userLat}
          userLng={userLng}
          radiusMeters={radiusMeters}
          proximities={visibleStores}
          onSelectStore={onOpenStore}
        />
      )}

      <View style={styles.listHeading}>
        <View style={styles.listTitleWrap}>
          <Text style={styles.sectionTitle}>
            {onlyMallFilter && mallSummary
              ? mallSummary.mall.name.replace(" Bevásárlóközpont", "")
              : "Üzletek a közelben"}
          </Text>
          <Text style={styles.sectionSub}>Távolság szerint rendezve</Text>
        </View>
        <Text style={styles.listCount}>{visibleStores.length}</Text>
      </View>

      {visibleStores.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <AppIcon name="search" size={19} color={KUPONGO_THEME.colors.textDusk} />
          </View>
          <Text style={styles.emptyTitle}>Itt még nincs kuponos üzletadat</Text>
          <Text style={styles.emptyText}>
            Kapcsold be az élő GPS-t, hogy a Kupongo a környék valós üzleteit keresse.
          </Text>
        </View>
      ) : (
        visibleStores.slice(0, 24).map(({ store, distanceMeters, insideZone }) => {
          const topCoupon = store.coupons[0];
          const isAppRedirect = topCoupon?.redemptionType === "app_redirect";
          return (
            <TouchableOpacity
              key={store.id}
              style={styles.storeCard}
              activeOpacity={0.84}
              onPress={() => onOpenStore(store.id)}
            >
              <View style={[styles.storeMark, insideZone && styles.storeMarkInside]}>
                <Text style={styles.storeMarkText}>{store.brandShort}</Text>
              </View>
              <View style={styles.storeInfo}>
                <View style={styles.storeNameRow}>
                  <Text style={styles.storeName} numberOfLines={1}>{store.name}</Text>
                  <Text style={styles.storeDistance}>{formatDistanceHu(distanceMeters)}</Text>
                </View>
                <Text style={styles.storeMeta} numberOfLines={1}>
                  {store.category} · {store.mallName}
                </Text>
                <View style={styles.storeFooter}>
                  <View style={styles.couponPill}>
                    <AppIcon name="bookmark" size={12} color={KUPONGO_THEME.colors.hotPink} />
                    <Text style={styles.couponPillText}>
                      {isAppRedirect ? "Hivatalos app" : `${store.coupons.length} aktív kupon`}
                    </Text>
                  </View>
                  {topCoupon?.discountBadge ? (
                    <Text style={styles.discountBadge}>{topCoupon.discountBadge}</Text>
                  ) : null}
                  {insideZone ? <Text style={styles.insideLabel}>KÖZEL</Text> : null}
                </View>
              </View>
              <AppIcon name="chevron-right" size={18} color={KUPONGO_THEME.colors.textMuted} />
            </TouchableOpacity>
          );
        })
      )}

      {gpsMode === "demo" ? (
        <View style={styles.demoSection}>
          <TouchableOpacity
            style={styles.demoHeader}
            onPress={() => setShowDemoLocations((visible) => !visible)}
            activeOpacity={0.82}
          >
            <View style={styles.demoHeaderText}>
              <Text style={styles.demoTitle}>Próbáld ki a demóhelyszíneket</Text>
              <Text style={styles.sectionSub}>Nem élő GPS-adatok</Text>
            </View>
            <AppIcon
              name={showDemoLocations ? "chevron-up" : "chevron-down"}
              size={17}
              color={KUPONGO_THEME.colors.textDusk}
            />
          </TouchableOpacity>
          {showDemoLocations ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mallRow}>
                {HUNGARIAN_MALLS.map((mall) => {
                  const active = mallSummary?.mall.id === mall.id;
                  return (
                    <TouchableOpacity
                      key={mall.id}
                      style={[styles.mallChip, active && styles.mallChipActive]}
                      activeOpacity={0.82}
                      onPress={() => onTeleportMall(mall)}
                    >
                      <Text style={[styles.mallChipText, active && styles.mallChipTextActive]}>
                        {mall.name.replace(" Bevásárlóközpont", "")}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <Text style={[styles.sectionSub, { marginTop: 12, marginBottom: 8 }]}>
                Üzletbelépés szimulálása
              </Text>
              {demoStores.slice(0, 5).map(({ store }) => (
                <TouchableOpacity
                  key={store.id}
                  style={styles.demoStoreRow}
                  activeOpacity={0.82}
                  onPress={() => onSimulateEnterStore(store)}
                >
                  <Text style={styles.demoStoreName}>{store.name}</Text>
                  <Text style={styles.demoStoreAction}>Értesítés előnézet</Text>
                </TouchableOpacity>
              ))}
            </>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: KUPONGO_THEME.colors.bgMidnight },
  content: { padding: 14, paddingBottom: 28, gap: 12 },
  statusCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  statusMain: { flex: 1, minWidth: 0 },
  statusTitleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusDotLive: { backgroundColor: KUPONGO_THEME.colors.turquoise },
  statusDotDemo: { backgroundColor: KUPONGO_THEME.colors.gold },
  statusEyebrow: { color: KUPONGO_THEME.colors.textDusk, fontSize: 9, fontWeight: "800", letterSpacing: 0.6 },
  cooldownLabel: { color: KUPONGO_THEME.colors.textMuted, fontSize: 8, fontWeight: "700", marginLeft: "auto" },
  statusLocation: { color: KUPONGO_THEME.colors.textIvory, fontSize: 12, lineHeight: 17, fontWeight: "600", marginTop: 5 },
  errorText: { color: KUPONGO_THEME.colors.coral, fontSize: 11, lineHeight: 15, marginTop: 5 },
  gpsButton: { width: 42, height: 42, borderRadius: 13, backgroundColor: KUPONGO_THEME.colors.turquoise, alignItems: "center", justifyContent: "center" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 3 },
  loadingText: { color: KUPONGO_THEME.colors.textDusk, fontSize: 11 },
  quickActions: { flexDirection: "row", gap: 8 },
  quickAction: { flex: 1, minHeight: 42, paddingHorizontal: 10, borderRadius: 12, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  quickActionText: { color: KUPONGO_THEME.colors.textIvory, fontSize: 10, fontWeight: "700", flex: 1 },
  cooldownNotice: { flexDirection: "row", alignItems: "center", gap: 10, padding: 11, borderRadius: 12, backgroundColor: KUPONGO_THEME.colors.warningBg, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderGold },
  cooldownNoticeText: { flex: 1, color: KUPONGO_THEME.colors.textDusk, fontSize: 11, lineHeight: 15 },
  clearNotice: { color: KUPONGO_THEME.colors.gold, fontSize: 10, fontWeight: "800" },
  radarHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 3 },
  radarHeadingText: { gap: 2 },
  eyebrow: { color: KUPONGO_THEME.colors.turquoise, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  sectionTitle: { color: KUPONGO_THEME.colors.textIvory, fontSize: 17, fontWeight: "800" },
  radarCount: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: KUPONGO_THEME.colors.bgElevated },
  radarCountText: { color: KUPONGO_THEME.colors.textDusk, fontSize: 10, fontWeight: "700" },
  spatialModeRow: { flexDirection: "row", alignSelf: "flex-start", gap: 6, padding: 4, borderRadius: 13, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  spatialModeButton: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, borderRadius: 10 },
  spatialModeButtonActive: { backgroundColor: KUPONGO_THEME.colors.bgElevated },
  spatialModeText: { color: KUPONGO_THEME.colors.textDusk, fontSize: 10, fontWeight: "700" },
  spatialModeTextActive: { color: KUPONGO_THEME.colors.textIvory },
  mapGpsNotice: { minHeight: 92, flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 15, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  mapGpsNoticeText: { flex: 1, gap: 4 },
  mapGpsButton: { paddingHorizontal: 11, paddingVertical: 9, borderRadius: 10, backgroundColor: KUPONGO_THEME.colors.turquoise },
  mapGpsButtonText: { color: "#09120F", fontSize: 10, fontWeight: "800" },
  listHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 5 },
  listTitleWrap: { gap: 2 },
  sectionSub: { color: KUPONGO_THEME.colors.textMuted, fontSize: 10, lineHeight: 14 },
  listCount: { color: KUPONGO_THEME.colors.textDusk, fontSize: 12, fontWeight: "700" },
  emptyCard: { alignItems: "center", padding: 18, borderRadius: 16, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  emptyIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: KUPONGO_THEME.colors.bgElevated, alignItems: "center", justifyContent: "center", marginBottom: 9 },
  emptyTitle: { color: KUPONGO_THEME.colors.textIvory, fontSize: 13, fontWeight: "700", textAlign: "center" },
  emptyText: { color: KUPONGO_THEME.colors.textDusk, fontSize: 11, lineHeight: 16, textAlign: "center", marginTop: 5 },
  storeCard: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 11, paddingVertical: 10, borderRadius: 15, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  storeMark: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: KUPONGO_THEME.colors.purpleDeep },
  storeMarkInside: { backgroundColor: KUPONGO_THEME.colors.successBg },
  storeMarkText: { color: KUPONGO_THEME.colors.textIvory, fontSize: 11, fontWeight: "800" },
  storeInfo: { flex: 1, minWidth: 0 },
  storeNameRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  storeName: { flex: 1, color: KUPONGO_THEME.colors.textIvory, fontSize: 12, fontWeight: "700" },
  storeDistance: { color: KUPONGO_THEME.colors.turquoise, fontSize: 10, fontWeight: "700" },
  storeMeta: { color: KUPONGO_THEME.colors.textMuted, fontSize: 10, marginTop: 3 },
  storeFooter: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 6 },
  couponPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, backgroundColor: KUPONGO_THEME.colors.dangerBg },
  couponPillText: { color: KUPONGO_THEME.colors.textDusk, fontSize: 9, fontWeight: "700" },
  discountBadge: { color: KUPONGO_THEME.colors.hotPink, fontSize: 10, fontWeight: "800" },
  insideLabel: { color: KUPONGO_THEME.colors.turquoise, fontSize: 8, fontWeight: "800", marginLeft: "auto" },
  demoSection: { marginTop: 4, padding: 12, borderRadius: 15, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  demoHeader: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 10 },
  demoHeaderText: { flex: 1, gap: 2 },
  demoTitle: { color: KUPONGO_THEME.colors.textIvory, fontSize: 12, fontWeight: "700" },
  mallRow: { gap: 7, paddingVertical: 9 },
  mallChip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, backgroundColor: KUPONGO_THEME.colors.bgElevated, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  mallChipActive: { backgroundColor: KUPONGO_THEME.colors.purpleDeep, borderColor: KUPONGO_THEME.colors.neonViolet },
  mallChipText: { color: KUPONGO_THEME.colors.textDusk, fontSize: 10, fontWeight: "700" },
  mallChipTextActive: { color: KUPONGO_THEME.colors.textIvory },
  demoStoreRow: { minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, borderTopWidth: 1, borderTopColor: KUPONGO_THEME.colors.borderSubtle },
  demoStoreName: { flex: 1, color: KUPONGO_THEME.colors.textDusk, fontSize: 10, fontWeight: "600" },
  demoStoreAction: { color: KUPONGO_THEME.colors.turquoise, fontSize: 9, fontWeight: "700" },
});
