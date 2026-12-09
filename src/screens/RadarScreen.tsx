import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { GtaRadarMap } from "../components/GtaRadarMap";
import { MallSummaryCard } from "../components/MallSummaryCard";
import { HUNGARIAN_MALLS } from "../data/malls";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { GTA6_THEME } from "../theme/gta6Theme";
import {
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
}) => {
  const demoWalkTargets = proximities
    .map((p) => p.store)
    .filter((s) =>
      [
        "store-rossmann",
        "store-muller",
        "store-mediamarkt",
        "store-zara",
        "store-mcdonalds",
        "store-pullbear-allee",
        "store-mediamarkt-allee",
        "store-rossmann-etele",
        "store-mediamarkt-debrecen",
        "store-dm-gyor",
        "store-rossmann-szeged",
      ].includes(s.id)
    );

  const visibleStores =
    onlyMallFilter && mallSummary
      ? proximities.filter((p) => p.store.mallId === mallSummary.mall.id)
      : proximities;

  const demoSimulatorSections = (
    <>
      {/* Országos pláza teleportálás teszthez (8 pláza) */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Országos Pláza teleport (8 pláza)</Text>
        <Text style={styles.sectionSub}>
          Budapest (Westend, Allee, Aréna, Mammut, Etele) + Debrecen, Győr, Szeged
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.simRow}
      >
        {HUNGARIAN_MALLS.map((mall) => {
          const isCurrent = mallSummary?.mall.id === mall.id;
          if (isCurrent) {
            return (
              <TouchableOpacity
                key={mall.id}
                activeOpacity={0.88}
                onPress={() => onTeleportMall(mall)}
              >
                <LinearGradient
                  colors={GTA6_THEME.gradients.hotDeal}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.mallPillActive, GTA6_THEME.shadows.glowPink]}
                >
                  <Text style={styles.mallPillText}>
                    {mall.name.replace(" Bevásárlóközpont", "")}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            );
          }
          return (
            <TouchableOpacity
              key={mall.id}
              style={styles.mallPill}
              onPress={() => onTeleportMall(mall)}
            >
              <Text style={styles.mallPillText}>
                {mall.name.replace(" Bevásárlóközpont", "")}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Demo besétálás gombok */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Gyors séta teszt (Belépés üzletbe)</Text>
        <Text style={styles.sectionSub}>
          Próbáld ki a „Van kupon”, „Nincs kupon” és anti-spam cooldown jelzéseket
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.simRow}
      >
        {demoWalkTargets.map((store) => {
          const has = store.coupons.length > 0;
          return (
            <TouchableOpacity
              key={store.id}
              style={[
                styles.simPill,
                has ? styles.simPillHot : styles.simPillEmpty,
              ]}
              onPress={() => onSimulateEnterStore(store)}
            >
              <Text style={styles.simPillTitle}>{store.name}</Text>
              <Text style={styles.simPillSub}>
                {has ? `${store.coupons.length} kupon` : "Nincs kupon"}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </>
  );

  const nearbyStoresSection = (
    <>
      {/* Közeli boltok listája */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          {onlyMallFilter && mallSummary
            ? `${mallSummary.mall.name} boltjai (${visibleStores.length})`
            : gpsMode === "live"
            ? `Valós közeli üzletek (${visibleStores.length})`
            : `Közeli üzletek (${visibleStores.length})`}
        </Text>
        <Text style={styles.sectionSub}>Távolság és kupon-elérhetőség szerint rendezve</Text>
      </View>

      {visibleStores.map(({ store, distanceMeters: dist, insideZone, hasCoupons }) => {
        const topDiscount = store.coupons[0]?.discountBadge;
        const isLiveOsm = store.id.startsWith("osm-");
        return (
          <TouchableOpacity
            key={store.id}
            activeOpacity={0.85}
            onPress={() => onOpenStore(store.id)}
            style={[
              styles.storeCard,
              insideZone && (hasCoupons ? styles.storeCardInsideHot : styles.storeCardInsideEmpty),
            ]}
          >
            <LinearGradient
              colors={
                hasCoupons
                  ? GTA6_THEME.gradients.storeAvatarHot
                  : GTA6_THEME.gradients.storeAvatarEmpty
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.brandAvatar,
                {
                  borderColor: hasCoupons
                    ? GTA6_THEME.colors.turquoise
                    : GTA6_THEME.colors.borderGold,
                },
              ]}
            >
              <Text style={styles.brandAvatarText}>{store.brandShort}</Text>
            </LinearGradient>

            <View style={styles.storeInfo}>
              <View style={styles.storeTopLine}>
                <Text style={styles.storeName}>{store.name}</Text>
                <View style={styles.distChevronRow}>
                  <Text style={styles.distText}>{formatDistanceHu(dist)}</Text>
                  <Text style={styles.chevronText}>›</Text>
                </View>
              </View>
              <Text style={styles.storeCategory}>
                {store.category} • {store.mallName}
              </Text>

              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.couponBadge,
                    {
                      backgroundColor: hasCoupons
                        ? GTA6_THEME.colors.successBg
                        : GTA6_THEME.colors.warningBg,
                      borderColor: hasCoupons
                        ? GTA6_THEME.colors.turquoise
                        : GTA6_THEME.colors.gold,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.couponBadgeText,
                      {
                        color: hasCoupons
                          ? GTA6_THEME.colors.turquoise
                          : GTA6_THEME.colors.gold,
                      },
                    ]}
                  >
                    {hasCoupons
                      ? `VAN KUPON (${store.coupons.length} db)`
                      : "NINCS AKTÍV KUPON"}
                  </Text>
                </View>

                {isLiveOsm && (
                  <View style={styles.liveOsmPill}>
                    <Text style={styles.liveOsmPillText}>ÉLŐ BOLT</Text>
                  </View>
                )}

                {Boolean(topDiscount) && (
                  <View style={styles.topDiscountPill}>
                    <Text style={styles.topDiscountText}>{topDiscount}</Text>
                  </View>
                )}

                {insideZone && (
                  <View style={styles.zoneBadge}>
                    <Text style={styles.zoneBadgeText}>ZÓNÁN BELÜL</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>
        );
      })}
    </>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Vice HUD GPS / Állapot kártya */}
      <LinearGradient
        colors={GTA6_THEME.gradients.radarGlass}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.statusBox}
      >
        <View style={styles.statusLeft}>
          <View style={styles.statusTagRow}>
            <View style={styles.liveDot} />
            <Text style={styles.statusTag}>
              {gpsMode === "live" ? "v2.2 · ÉLŐ GPS AKTÍV" : "v2.2 · DEMO MÓD"} • COOLDOWN:{" "}
              {cooldownHours === 0 ? "Ki" : `${cooldownHours}ó`}
            </Text>
          </View>
          <Text style={styles.statusText}>{gpsStatusLabel}</Text>
        </View>
        <View style={styles.statusActions}>
          <TouchableOpacity
            style={styles.watchQuickBtn}
            activeOpacity={0.85}
            onPress={onOpenWatchPreview}
          >
            <Text style={styles.watchQuickText}>⌚ Óra</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.85} onPress={onUseLiveGps}>
            <LinearGradient
              colors={GTA6_THEME.gradients.hotDeal}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.gpsBtn, GTA6_THEME.shadows.glowPink]}
            >
              <Text style={styles.gpsBtnText}>
                {isLocatingGps
                  ? "⏳ Keresés..."
                  : gpsMode === "live"
                  ? "🔄 GPS"
                  : "📍 Élő GPS"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Valódi GPS aktiváló / hiba kártya */}
      {(gpsMode !== "live" || Boolean(gpsErrorMessage)) && (
        <View
          style={[
            styles.gpsActionBanner,
            gpsErrorMessage ? styles.gpsActionBannerError : styles.gpsActionBannerPromo,
          ]}
        >
          <Text
            style={[
              styles.gpsActionTitle,
              gpsErrorMessage ? styles.gpsActionTitleError : styles.gpsActionTitlePromo,
            ]}
          >
            {gpsErrorMessage
              ? "⚠️ GPS helymeghatározási probléma"
              : "📡 Demó mód (Westend környéke)"}
          </Text>
          <Text style={styles.gpsActionDesc}>
            {gpsErrorMessage
              ? gpsErrorMessage
              : "Jelenleg Westend demó koordinátát látsz. Kapcsold be a valódi GPS-t a saját környéked igazi boltjaihoz!"}
          </Text>
          <TouchableOpacity activeOpacity={0.88} onPress={onUseLiveGps}>
            <LinearGradient
              colors={GTA6_THEME.gradients.hotDeal}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.gpsActionBtn, GTA6_THEME.shadows.glowPink]}
            >
              <Text style={styles.gpsActionBtnText}>
                {isLocatingGps
                  ? "⏳ GPS pozíció lekérése..."
                  : gpsErrorMessage
                  ? "📍 Valódi GPS újrapróbálása"
                  : "📍 VALÓDI GPS BEKAPCSOLÁSA"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      {/* Élő OSM közeli üzlet keresés folyamatjelző */}
      {isLoadingRealStores && (
        <View style={styles.loadingBanner}>
          <Text style={styles.loadingBannerText}>
            🔍 Valós üzletek keresése a GPS pozíciód körül (OpenStreetMap)...
          </Text>
        </View>
      )}

      {/* Varázsló gyorsgomb */}
      <TouchableOpacity style={styles.onboardPill} onPress={onOpenOnboarding}>
        <Text style={styles.onboardText}>
          📍 GPS &amp; Okosóra engedélyek (Valódi pozíció / varázsló) →
        </Text>
      </TouchableOpacity>

      {/* Anti-spam cooldown értesítés */}
      {Boolean(cooldownMutedMessage) && (
        <View style={styles.cooldownBanner}>
          <Text style={styles.cooldownText}>{cooldownMutedMessage}</Text>
          <TouchableOpacity style={styles.resetCdBtn} onPress={onClearCooldowns}>
            <Text style={styles.resetCdBtnText}>Törlés</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Pláza összefoglaló kártya */}
      <MallSummaryCard
        summary={mallSummary}
        onlyMallFilter={onlyMallFilter}
        onToggleMallFilter={onToggleMallFilter}
        onSelectStore={onOpenStore}
      />

      {/* GTA VI Vice Coast Minimap Radar */}
      <GtaRadarMap
        userLat={userLat}
        userLng={userLng}
        radiusMeters={radiusMeters}
        proximities={proximities}
        onSelectStore={onOpenStore}
      />

      {gpsMode === "live" ? (
        <>
          {nearbyStoresSection}
          {demoSimulatorSections}
        </>
      ) : (
        <>
          {demoSimulatorSections}
          {nearbyStoresSection}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: GTA6_THEME.colors.bgMidnight,
  },
  content: {
    padding: 14,
    paddingBottom: 30,
  },
  statusBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: GTA6_THEME.radii.md,
    padding: 12,
  },
  statusLeft: {
    flex: 1,
    paddingRight: 8,
  },
  statusTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: GTA6_THEME.colors.turquoise,
  },
  statusTag: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  statusText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    marginTop: 3,
  },
  statusActions: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  watchQuickBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
  },
  watchQuickText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "800",
  },
  gpsBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  gpsBtnText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "900",
  },
  gpsActionBanner: {
    marginTop: 10,
    borderRadius: GTA6_THEME.radii.md,
    borderWidth: 1.5,
    padding: 12,
    gap: 8,
  },
  gpsActionBannerPromo: {
    backgroundColor: "rgba(20, 241, 217, 0.08)",
    borderColor: GTA6_THEME.colors.turquoise,
  },
  gpsActionBannerError: {
    backgroundColor: "rgba(255, 86, 102, 0.14)",
    borderColor: GTA6_THEME.colors.coral,
  },
  gpsActionTitle: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  gpsActionTitlePromo: {
    color: GTA6_THEME.colors.turquoise,
  },
  gpsActionTitleError: {
    color: GTA6_THEME.colors.coral,
  },
  gpsActionDesc: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    lineHeight: 17,
  },
  gpsActionBtn: {
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  gpsActionBtnText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  loadingBanner: {
    marginTop: 8,
    backgroundColor: GTA6_THEME.colors.successBg,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.turquoise,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  loadingBannerText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "800",
  },
  onboardPill: {
    marginTop: 8,
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  onboardText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 11,
    fontWeight: "700",
  },
  cooldownBanner: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: GTA6_THEME.colors.warningBg,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.gold,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  cooldownText: {
    flex: 1,
    color: GTA6_THEME.colors.gold,
    fontSize: 11,
    fontWeight: "700",
  },
  resetCdBtn: {
    backgroundColor: GTA6_THEME.colors.gold,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
  },
  resetCdBtnText: {
    color: "#090714",
    fontSize: 11,
    fontWeight: "900",
  },
  sectionHeader: {
    marginTop: 14,
    marginBottom: 8,
  },
  sectionTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "800",
  },
  sectionSub: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  simRow: {
    gap: 8,
    paddingBottom: 6,
  },
  mallPill: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  mallPillActive: {
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.turquoise,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  mallPillText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "800",
  },
  simPill: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  simPillHot: {
    backgroundColor: "rgba(255, 46, 136, 0.16)",
    borderColor: GTA6_THEME.colors.hotPink,
  },
  simPillEmpty: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderColor: GTA6_THEME.colors.borderGold,
  },
  simPillTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "800",
  },
  simPillSub: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 11,
    marginTop: 2,
  },
  storeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: GTA6_THEME.radii.md,
    padding: 12,
    marginBottom: 10,
    gap: 12,
  },
  storeCardInsideHot: {
    borderColor: GTA6_THEME.colors.turquoise,
    backgroundColor: "#1B1536",
  },
  storeCardInsideEmpty: {
    borderColor: GTA6_THEME.colors.gold,
  },
  brandAvatar: {
    width: 46,
    height: 46,
    borderRadius: 13,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
  },
  brandAvatarText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "900",
  },
  storeInfo: {
    flex: 1,
  },
  storeTopLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  storeName: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "800",
    flexShrink: 1,
    paddingRight: 8,
  },
  distChevronRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  distText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "800",
  },
  chevronText: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 18,
  },
  storeCategory: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  couponBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  couponBadgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  liveOsmPill: {
    backgroundColor: "rgba(20, 241, 217, 0.12)",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  liveOsmPillText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
  },
  topDiscountPill: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  topDiscountText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "900",
  },
  zoneBadge: {
    backgroundColor: GTA6_THEME.colors.neonViolet,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  zoneBadgeText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 10,
    fontWeight: "900",
  },
});
