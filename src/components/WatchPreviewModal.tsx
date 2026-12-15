import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  isDemoLoyaltyCard,
  openExternalTarget,
  resolveRedirectDestination,
} from "../services/appRedirectService";
import { sendWatchTestNotification } from "../services/geofenceService";
import { resolveLoyaltyImageUri } from "../services/loyaltyImageStorage";
import {
  buildAppleWalletPass,
  buildGoogleWalletPass,
} from "../services/watchWalletService";
import { GTA6_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RetailStore, StoreCoupon } from "../types/coupon";

interface WatchPreviewModalProps {
  visible: boolean;
  store: RetailStore | null;
  matchingLoyaltyCard: LoyaltyCard | null;
  totalSavedHuf: number;
  onClose: () => void;
  onRedeemFromWatch: (store: RetailStore, coupon: StoreCoupon) => void;
  onSnoozeFromWatch: (store: RetailStore) => void;
  onOpenWatchInterface?: () => void;
}

export const WatchPreviewModal: React.FC<WatchPreviewModalProps> = ({
  visible,
  store,
  matchingLoyaltyCard,
  totalSavedHuf,
  onClose,
  onRedeemFromWatch,
  onSnoozeFromWatch,
  onOpenWatchInterface,
}) => {
  const [showLoyaltyImage, setShowLoyaltyImage] = useState(false);
  const [loyaltyImageUri, setLoyaltyImageUri] = useState<string | null>(null);
  const [showWalletPassJson, setShowWalletPassJson] = useState(false);
  const [watchNotice, setWatchNotice] = useState("");

  const topCoupon = store?.coupons[0] ?? null;

  useEffect(() => {
    let active = true;
    resolveLoyaltyImageUri(matchingLoyaltyCard?.imageUri)
      .then((uri) => {
        if (active) setLoyaltyImageUri(uri);
      })
      .catch(() => {
        if (active) setLoyaltyImageUri(null);
      });
    return () => {
      active = false;
    };
  }, [matchingLoyaltyCard?.imageUri]);

  const passBundle = useMemo(() => {
    if (!store) return null;
    return {
      apple: buildAppleWalletPass(store, topCoupon),
      google: buildGoogleWalletPass(store, topCoupon),
    };
  }, [store, topCoupon]);

  if (!store) return null;

  const hasCoupons = store.coupons.length > 0;

  const hasRealLoyaltyCard = Boolean(
    matchingLoyaltyCard && !isDemoLoyaltyCard(matchingLoyaltyCard)
  );
  const isAppRedirect = topCoupon?.redemptionType === "app_redirect";
  const redirectTarget = topCoupon
    ? resolveRedirectDestination(topCoupon, store.name)
    : null;

  const handleTestWatchPush = async () => {
    const ok = await sendWatchTestNotification(store);
    setWatchNotice(
      ok
        ? "Értesítés elküldve! Apple Watch / Wear OS órádon gombokkal jelenik meg."
        : "Valódi push értesítés telefonon (iOS / Android buildben) fog megjelenni."
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.topRow}>
            <Text style={styles.topTitle}>⌚ Okosóra &amp; Wallet Pass</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeBtn}>Bezár ✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {/* Apple Watch / Wear OS sötét óratok előnézet */}
            <View style={styles.watchBezel}>
              <View style={styles.watchHeader}>
                <Text style={styles.watchBrand}>KUPONGO</Text>
                <Text style={styles.watchComplication}>AKTÍV RADAR</Text>
              </View>

              <View
                style={[
                  styles.watchTag,
                  {
                    backgroundColor: hasCoupons
                      ? GTA6_THEME.colors.turquoise
                      : GTA6_THEME.colors.gold,
                  },
                ]}
              >
                <Text style={styles.watchTagText}>
                  {hasCoupons
                    ? isAppRedirect && !loyaltyImageUri
                      ? "HIVATALOS APP AJÁNLAT"
                      : "VAN KUPON · KÁRTYAKÉP"
                    : "NINCS AKTÍV KUPON"}
                </Text>
              </View>

              <Text style={styles.watchStore}>{store.name}</Text>

              {hasCoupons && topCoupon ? (
                <>
                  <Text style={styles.watchDeal}>
                    {topCoupon.discountBadge} —{" "}
                    {isAppRedirect
                      ? topCoupon.appName || topCoupon.code
                      : topCoupon.code}
                  </Text>

                  {hasRealLoyaltyCard && matchingLoyaltyCard && loyaltyImageUri && (
                    <TouchableOpacity
                      style={styles.switchBarcodeBtn}
                      onPress={() => setShowLoyaltyImage((p) => !p)}
                    >
                      <Text style={styles.switchBarcodeText}>
                        {showLoyaltyImage
                          ? "Kuponinformációk mutatása"
                          : `Eredeti ${matchingLoyaltyCard.brandName} kártyakép`}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {showLoyaltyImage && loyaltyImageUri ? (
                    <View style={styles.watchBarcodeWrap}>
                      <Image
                        source={{ uri: loyaltyImageUri }}
                        style={styles.originalLoyaltyImage}
                        resizeMode="contain"
                      />
                    </View>
                  ) : (
                    <View style={styles.watchAppInfoBox}>
                      <Text style={styles.watchAppInfoText}>
                        {isAppRedirect
                          ? `📲 Aktiváld a telefonodon a hivatalos ${
                              topCoupon.appName || store.name
                            } appban!`
                          : `Kuponkód: ${topCoupon.code}`}
                      </Text>
                      {redirectTarget && (
                        <TouchableOpacity
                          style={styles.watchOpenAppBtn}
                          onPress={() => openExternalTarget(redirectTarget)}
                        >
                          <Text style={styles.watchOpenAppText}>
                            {redirectTarget.targetKind === "web"
                              ? "🌐 Oldal megnyitása ↗"
                              : "📲 App megnyitása / letöltése ↗"}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  <View style={styles.watchBtns}>
                    <TouchableOpacity
                      style={styles.watchRedeemBtn}
                      onPress={() => {
                        onRedeemFromWatch(store, topCoupon);
                        setWatchNotice("Csuklóról beváltottként jelölve! ✓");
                      }}
                    >
                      <Text style={styles.watchBtnDarkText}>Beváltottam ✓</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.watchSnoozeBtn}
                      onPress={() => {
                        onSnoozeFromWatch(store);
                        setWatchNotice(`${store.name} elnémítva 12 órára.`);
                      }}
                    >
                      <Text style={styles.watchBtnLightText}>Némít 12ó</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.watchEmptyDesc}>
                    Ne keress feleslegesen a pénztárnál!
                  </Text>
                  <TouchableOpacity
                    style={styles.watchSnoozeBtn}
                    onPress={() => {
                      onSnoozeFromWatch(store);
                      setWatchNotice(`${store.name} elnémítva 12 órára.`);
                    }}
                  >
                    <Text style={styles.watchBtnLightText}>Némítás 12 órára</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            <TouchableOpacity style={styles.testPushBtn} onPress={handleTestWatchPush}>
              <Text style={styles.testPushText}>
                🔔 Teszt értesítés küldése órára (Action Buttons)
              </Text>
            </TouchableOpacity>

            {onOpenWatchInterface ? (
              <TouchableOpacity
                style={[
                  styles.testPushBtn,
                  {
                    marginTop: 8,
                    backgroundColor: "rgba(31, 214, 198, 0.16)",
                    borderColor: "rgba(31, 214, 198, 0.45)",
                  },
                ]}
                onPress={onOpenWatchInterface}
              >
                <Text style={[styles.testPushText, { color: "#1FD6C6" }]}>
                  ⌚ Teljes Android okosóra (Wear OS) mód megnyitása
                </Text>
              </TouchableOpacity>
            ) : null}

            {Boolean(watchNotice) && (
              <Text style={styles.noticeText}>{watchNotice}</Text>
            )}

            {/* Apple Wallet .pkpass / Google Wallet relevantLocations */}
            <TouchableOpacity
              style={styles.walletToggleBtn}
              onPress={() => setShowWalletPassJson((p) => !p)}
            >
              <Text style={styles.walletToggleText}>
                {showWalletPassJson
                  ? "▼ Apple Wallet (.pkpass) & Google Wallet hely-kártya elrejtése"
                  : "▶ Apple Wallet (.pkpass) & Google Wallet Pass előnézet"}
              </Text>
            </TouchableOpacity>

            {showWalletPassJson && passBundle && (
              <View style={styles.passBox}>
                <Text style={styles.passTitle}>
                  relevantLocations (automatikus zárképernyős óra-felugrás):
                </Text>
                <Text style={styles.passCode}>
                  {JSON.stringify(
                    {
                      apple_pkpass: {
                        passTypeIdentifier: passBundle.apple.passTypeIdentifier,
                        relevantLocations: passBundle.apple.relevantLocations,
                        barcodes: passBundle.apple.barcodes,
                      },
                      google_wallet: passBundle.google,
                    },
                    null,
                    2
                  )}
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(9, 7, 20, 0.88)",
    justifyContent: "center",
    padding: 16,
  },
  sheet: {
    backgroundColor: GTA6_THEME.colors.bgMidnight,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    maxHeight: "90%",
    overflow: "hidden",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: GTA6_THEME.colors.borderSubtle,
  },
  topTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 16,
    fontWeight: "900",
  },
  closeBtn: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 14,
    fontWeight: "800",
  },
  body: {
    padding: 16,
    gap: 12,
    alignItems: "center",
  },
  watchBezel: {
    width: 248,
    backgroundColor: "#06050D",
    borderRadius: 38,
    borderWidth: 4,
    borderColor: "#332B59",
    padding: 14,
    gap: 8,
  },
  watchHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  watchBrand: {
    color: GTA6_THEME.colors.hotPink,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  watchComplication: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
  },
  watchTag: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  watchTagText: {
    color: "#090714",
    fontSize: 10,
    fontWeight: "900",
  },
  watchStore: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "900",
  },
  watchDeal: {
    color: GTA6_THEME.colors.gold,
    fontSize: 12,
    fontWeight: "800",
  },
  switchBarcodeBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  switchBarcodeText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "800",
    textAlign: "center",
  },
  watchBarcodeWrap: {
    marginVertical: 2,
  },
  originalLoyaltyImage: {
    width: 230,
    height: 88,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
  },
  watchAppInfoBox: {
    backgroundColor: GTA6_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 10,
    padding: 9,
    gap: 6,
  },
  watchAppInfoText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15,
  },
  watchOpenAppBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  watchOpenAppText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
  },
  watchBtns: {
    gap: 6,
  },
  watchRedeemBtn: {
    backgroundColor: GTA6_THEME.colors.turquoise,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  watchSnoozeBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderGold,
    borderRadius: 10,
    paddingVertical: 7,
    alignItems: "center",
  },
  watchBtnDarkText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "900",
  },
  watchBtnLightText: {
    color: GTA6_THEME.colors.gold,
    fontSize: 11,
    fontWeight: "800",
  },
  watchEmptyDesc: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    marginBottom: 6,
  },
  testPushBtn: {
    width: "100%",
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  testPushText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "900",
  },
  noticeText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  walletToggleBtn: {
    width: "100%",
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 10,
    padding: 10,
  },
  walletToggleText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 11,
    fontWeight: "800",
  },
  passBox: {
    width: "100%",
    backgroundColor: "#090714",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
  },
  passTitle: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 6,
  },
  passCode: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    fontFamily: "monospace",
  },
});
