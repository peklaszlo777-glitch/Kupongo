import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { AppIcon } from "../components/AppIcon";
import { StoreMap } from "../components/StoreMap";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { StoreProximityResult } from "../types/coupon";

interface MapScreenProps {
  userLat: number;
  userLng: number;
  gpsMode: "demo" | "live";
  gpsStatusLabel: string;
  isLocatingGps: boolean;
  radiusMeters: number;
  proximities: StoreProximityResult[];
  onUseLiveGps: () => void;
  onSelectStore: (storeId: string) => void;
}

export const MapScreen: React.FC<MapScreenProps> = ({
  userLat,
  userLng,
  gpsMode,
  gpsStatusLabel,
  isLocatingGps,
  radiusMeters,
  proximities,
  onUseLiveGps,
  onSelectStore,
}) => {
  const stores =
    gpsMode === "live"
      ? proximities.filter((item) => item.hasCoupons)
      : [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headingRow}>
        <View style={styles.headingText}>
          <Text style={styles.eyebrow}>KÖZELI HELYEK</Text>
          <Text style={styles.title}>Térkép</Text>
        </View>
        <TouchableOpacity
          style={styles.gpsButton}
          activeOpacity={0.84}
          onPress={onUseLiveGps}
        >
          <AppIcon name="navigate" size={17} color="#08120F" />
          <Text style={styles.gpsButtonText}>
            {isLocatingGps ? "Keresés…" : gpsMode === "live" ? "Frissítés" : "Élő GPS"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.statusCard, gpsMode === "live" && styles.statusLive]}>
        <AppIcon
          name={gpsMode === "live" ? "location" : "location-off"}
          size={17}
          color={gpsMode === "live" ? KUPONGO_THEME.colors.turquoise : KUPONGO_THEME.colors.gold}
        />
        <View style={styles.statusTextWrap}>
          <Text style={styles.statusLabel}>
            {gpsMode === "live" ? "Élő GPS" : "Példahelyszín"}
          </Text>
          <Text style={styles.statusDetail} numberOfLines={2}>
            {gpsStatusLabel}
          </Text>
        </View>
      </View>

      {gpsMode === "live" ? (
        <StoreMap
          userLat={userLat}
          userLng={userLng}
          gpsMode={gpsMode}
          radiusMeters={radiusMeters}
          proximities={proximities}
          onSelectStore={onSelectStore}
        />
      ) : (
        <View style={styles.emptyCard}>
          <View style={styles.emptyMapIcon}>
            <AppIcon name="map" size={23} color={KUPONGO_THEME.colors.turquoise} />
          </View>
          <Text style={styles.emptyTitle}>A valós térképhez élő GPS kell</Text>
          <Text style={styles.emptyText}>
            A térkép csak az aktuális pozíciódat és megbízható forrásból talált üzleteket mutatja. Demóhelyszíneket nem rajzolunk rá.
          </Text>
        </View>
      )}

      <View style={styles.listHeading}>
        <View>
          <Text style={styles.sectionTitle}>Kuponos üzletek</Text>
          <Text style={styles.sectionSubtitle}>Távolság szerint rendezve</Text>
        </View>
        <Text style={styles.countText}>{stores.length}</Text>
      </View>

      {stores.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Még nincs közeli üzletadat</Text>
          <Text style={styles.emptyText}>
            Élő GPS mellett a Kupongo a környék valós üzletadatait keresi. Ha nincs találat,
            próbálkozz később vagy ellenőrizd a helymeghatározást.
          </Text>
        </View>
      ) : (
        stores.slice(0, 20).map(({ store, distanceMeters, insideZone }) => (
          <TouchableOpacity
            key={store.id}
            activeOpacity={0.82}
            style={styles.storeRow}
            onPress={() => onSelectStore(store.id)}
          >
            <View style={styles.storeIcon}>
              <AppIcon name="store" size={18} color={KUPONGO_THEME.colors.hotPink} />
            </View>
            <View style={styles.storeInfo}>
              <Text style={styles.storeName} numberOfLines={1}>{store.name}</Text>
              <Text style={styles.storeMeta} numberOfLines={1}>
                {formatDistanceHu(distanceMeters)} · {store.coupons.length} aktív kupon
              </Text>
            </View>
            {insideZone ? <Text style={styles.nearLabel}>KÖZEL</Text> : null}
            <AppIcon name="chevron-right" size={18} color={KUPONGO_THEME.colors.textMuted} />
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: KUPONGO_THEME.colors.bgMidnight },
  content: { padding: 16, paddingBottom: 30, gap: 12 },
  headingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  headingText: { flex: 1 },
  eyebrow: { color: KUPONGO_THEME.colors.turquoise, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  title: { color: KUPONGO_THEME.colors.textIvory, fontSize: 26, fontWeight: "800", marginTop: 3 },
  gpsButton: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: KUPONGO_THEME.colors.turquoise, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 13 },
  gpsButtonText: { color: "#08120F", fontSize: 12, fontWeight: "800" },
  statusCard: { flexDirection: "row", gap: 10, alignItems: "center", padding: 12, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderColor: KUPONGO_THEME.colors.borderGold, borderWidth: 1, borderRadius: 14 },
  statusLive: { borderColor: KUPONGO_THEME.colors.borderTurquoise },
  statusTextWrap: { flex: 1 },
  statusLabel: { color: KUPONGO_THEME.colors.textIvory, fontSize: 12, fontWeight: "700" },
  statusDetail: { color: KUPONGO_THEME.colors.textDusk, fontSize: 11, marginTop: 2 },
  listHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  sectionTitle: { color: KUPONGO_THEME.colors.textIvory, fontSize: 17, fontWeight: "800" },
  sectionSubtitle: { color: KUPONGO_THEME.colors.textDusk, fontSize: 11, marginTop: 3 },
  countText: { color: KUPONGO_THEME.colors.turquoise, fontSize: 14, fontWeight: "800" },
  emptyCard: { padding: 16, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderRadius: 15, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  emptyMapIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: KUPONGO_THEME.colors.successBg, marginBottom: 10 },
  emptyTitle: { color: KUPONGO_THEME.colors.textIvory, fontSize: 14, fontWeight: "700" },
  emptyText: { color: KUPONGO_THEME.colors.textDusk, fontSize: 12, lineHeight: 18, marginTop: 6 },
  storeRow: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 11, paddingVertical: 10, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderRadius: 14 },
  storeIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: KUPONGO_THEME.colors.dangerBg },
  storeInfo: { flex: 1, minWidth: 0 },
  storeName: { color: KUPONGO_THEME.colors.textIvory, fontSize: 13, fontWeight: "700" },
  storeMeta: { color: KUPONGO_THEME.colors.textDusk, fontSize: 11, marginTop: 3 },
  nearLabel: { color: KUPONGO_THEME.colors.turquoise, fontSize: 9, fontWeight: "800", letterSpacing: 0.4 },
});
