import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  isDemoLoyaltyCard,
  openExternalTarget,
  resolveRedirectDestination,
} from "../services/appRedirectService";
import {
  scheduleGeofenceNotification,
  sendWatchTestNotification,
} from "../services/geofenceService";
import { hapticSuccess } from "../services/hapticsService";
import { resolveLoyaltyImageUri } from "../services/loyaltyImageStorage";
import { sendSmartArrivalCardTestNotification } from "../services/smartArrivalService";
import {
  buildAppleWalletPass,
  buildGoogleWalletPass,
} from "../services/watchWalletService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RetailStore, StoreCoupon } from "../types/coupon";
import { AppIcon } from "./AppIcon";
import { AppleSheet, PressableScale } from "./AppleUI";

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
  totalSavedHuf: _totalSavedHuf,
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

  const handleTestWatchPush = async (delaySeconds = 0) => {
    const ok =
      hasRealLoyaltyCard && matchingLoyaltyCard
        ? await sendSmartArrivalCardTestNotification(
            matchingLoyaltyCard,
            delaySeconds,
            store
          )
        : delaySeconds > 0
          ? Boolean(await scheduleGeofenceNotification(store, delaySeconds))
          : await sendWatchTestNotification(store);
    if (ok) hapticSuccess();
    if (!ok) {
      setWatchNotice(
        "Valódi push értesítés iOS / Android telefonon fog megjelenni (ellenőrizd az értesítési engedélyt)."
      );
      return;
    }
    if (delaySeconds > 0) {
      setWatchNotice(
        hasRealLoyaltyCard && matchingLoyaltyCard
          ? `5 mp múlva érkezik a ${matchingLoyaltyCard.brandName} kártyaértesítés — zárd le a képernyőt, hogy az órán is rezegjen!`
          : "5 mp múlva érkezik a tesztértesítés — zárd le a képernyőt, hogy az órán is biztosan rezegjen!"
      );
    } else {
      setWatchNotice(
        hasRealLoyaltyCard && matchingLoyaltyCard
          ? `Elküldve! Az értesítésre koppintva egyből megnyílik a ${matchingLoyaltyCard.brandName} kártyád.`
          : "Értesítés elküldve telefonra és párosított okosórára."
      );
    }
  };

  return (
    <AppleSheet visible={visible} onClose={onClose} maxHeightPct="90%">
      <View style={styles.topRow}>
        <View style={styles.topTitleRow}>
          <View style={styles.topIcon}>
            <AppIcon
              name="watch"
              size={17}
              color={KUPONGO_THEME.colors.turquoise}
            />
          </View>
          <Text style={styles.topTitle}>Okosóra és Wallet Pass</Text>
        </View>
        <PressableScale
          haptic="light"
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel="Bezárás"
          contentStyle={styles.closeBtn}
        >
          <AppIcon
            name="close"
            size={18}
            color={KUPONGO_THEME.colors.textDusk}
          />
        </PressableScale>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {/* Finom sötét óratok előnézet */}
        <View style={styles.watchBezel}>
          <View style={styles.watchHeader}>
            <Text style={styles.watchBrand}>KUPONGO</Text>
            <Text style={styles.watchComplication}>RADAR</Text>
          </View>

          <View
            style={[
              styles.watchTag,
              {
                backgroundColor: hasCoupons
                  ? KUPONGO_THEME.colors.successBg
                  : KUPONGO_THEME.colors.warningBg,
              },
            ]}
          >
            <Text
              style={[
                styles.watchTagText,
                {
                  color: hasCoupons
                    ? KUPONGO_THEME.colors.turquoise
                    : KUPONGO_THEME.colors.gold,
                },
              ]}
            >
              {hasCoupons
                ? isAppRedirect && !loyaltyImageUri
                  ? "HIVATALOS APP AJÁNLAT"
                  : "KUPON · KÁRTYA"
                : "NINCS AKTÍV KUPON"}
            </Text>
          </View>

          <Text style={styles.watchStore} numberOfLines={1}>
            {store.name}
          </Text>

          {hasCoupons && topCoupon ? (
            <>
              <Text style={styles.watchDeal} numberOfLines={2}>
                {topCoupon.discountBadge} ·{" "}
                {isAppRedirect
                  ? topCoupon.appName || topCoupon.code
                  : topCoupon.code}
              </Text>

              {hasRealLoyaltyCard && matchingLoyaltyCard && loyaltyImageUri ? (
                <PressableScale
                  haptic="selection"
                  onPress={() => setShowLoyaltyImage((p) => !p)}
                  contentStyle={styles.switchBarcodeBtn}
                >
                  <Text style={styles.switchBarcodeText}>
                    {showLoyaltyImage
                      ? "Kupon adatai"
                      : `Eredeti ${matchingLoyaltyCard.brandName} kép`}
                  </Text>
                </PressableScale>
              ) : null}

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
                      ? `Aktiváld a hivatalos ${
                          topCoupon.appName || store.name
                        } appban`
                      : `Kuponkód: ${topCoupon.code}`}
                  </Text>
                  {redirectTarget ? (
                    <PressableScale
                      haptic="light"
                      onPress={() => openExternalTarget(redirectTarget)}
                      contentStyle={styles.watchOpenAppBtn}
                    >
                      <AppIcon
                        name={redirectTarget.targetKind === "web" ? "globe" : "phone"}
                        size={12}
                        color={KUPONGO_THEME.colors.turquoise}
                      />
                      <Text style={styles.watchOpenAppText}>
                        {redirectTarget.targetKind === "web"
                          ? "Oldal megnyitása"
                          : "App megnyitása"}
                      </Text>
                    </PressableScale>
                  ) : null}
                </View>
              )}

              <View style={styles.watchBtns}>
                <PressableScale
                  haptic="success"
                  onPress={() => {
                    onRedeemFromWatch(store, topCoupon);
                    setWatchNotice("Csuklóról beváltottként jelölve.");
                  }}
                  contentStyle={styles.watchRedeemBtn}
                >
                  <AppIcon name="check" size={14} color="#09090F" />
                  <Text style={styles.watchBtnDarkText}>Beváltottam</Text>
                </PressableScale>

                <PressableScale
                  haptic="selection"
                  onPress={() => {
                    onSnoozeFromWatch(store);
                    setWatchNotice(`${store.name} elnémítva 12 órára.`);
                  }}
                  contentStyle={styles.watchSnoozeBtn}
                >
                  <AppIcon
                    name="bell-off"
                    size={13}
                    color={KUPONGO_THEME.colors.textDusk}
                  />
                  <Text style={styles.watchBtnLightText}>Némítás 12ó</Text>
                </PressableScale>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.watchEmptyDesc}>
                Nincs aktív bolti kupon ehhez az üzlethez.
              </Text>
              <PressableScale
                haptic="selection"
                onPress={() => {
                  onSnoozeFromWatch(store);
                  setWatchNotice(`${store.name} elnémítva 12 órára.`);
                }}
                contentStyle={styles.watchSnoozeBtn}
              >
                <Text style={styles.watchBtnLightText}>Némítás 12 órára</Text>
              </PressableScale>
            </>
          )}
        </View>

        <View style={styles.actionsStack}>
          <PressableScale
            haptic="light"
            onPress={() => handleTestWatchPush(0)}
            contentStyle={styles.testPushBtn}
          >
            <AppIcon name="bell" size={16} color={KUPONGO_THEME.colors.textIvory} />
            <Text style={styles.testPushText}>
              {hasRealLoyaltyCard && matchingLoyaltyCard
                ? `Teszt kártyaértesítés (${matchingLoyaltyCard.brandName})`
                : "Teszt értesítés küldése órára"}
            </Text>
          </PressableScale>

          <PressableScale
            haptic="selection"
            onPress={() => handleTestWatchPush(5)}
            contentStyle={styles.delayedTestBtn}
          >
            <AppIcon
              name="clock"
              size={15}
              color={KUPONGO_THEME.colors.textIvory}
            />
            <Text style={styles.delayedTestText}>
              Teszt 5 mp múlva (lezárt képernyőhöz)
            </Text>
          </PressableScale>

          {onOpenWatchInterface ? (
            <PressableScale
              haptic="selection"
              onPress={onOpenWatchInterface}
              contentStyle={styles.wearModeBtn}
            >
              <AppIcon
                name="watch"
                size={16}
                color={KUPONGO_THEME.colors.turquoise}
              />
              <Text style={styles.wearModeText}>
                Teljes Wear OS nézet megnyitása
              </Text>
            </PressableScale>
          ) : null}
        </View>

        {Boolean(watchNotice) ? (
          <Text style={styles.noticeText}>{watchNotice}</Text>
        ) : null}

        {/* Apple Wallet .pkpass / Google Wallet relevantLocations */}
        <View style={styles.walletGroup}>
          <PressableScale
            haptic="selection"
            scaleTo={0.99}
            onPress={() => setShowWalletPassJson((p) => !p)}
            contentStyle={styles.walletToggleBtn}
          >
            <Text style={styles.walletToggleText}>
              Apple Wallet (.pkpass) és Google Wallet Pass előnézet
            </Text>
            <AppIcon
              name={showWalletPassJson ? "chevron-up" : "chevron-down"}
              size={16}
              color={KUPONGO_THEME.colors.textMuted}
            />
          </PressableScale>

          {showWalletPassJson && passBundle ? (
            <View style={styles.passBox}>
              <Text style={styles.passTitle}>
                relevantLocations (automatikus zárképernyős óra-felugrás)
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
          ) : null}
        </View>
      </ScrollView>
    </AppleSheet>
  );
};

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: KUPONGO_THEME.colors.borderSubtle,
  },
  topTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  topIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {
    ...KUPONGO_THEME.typography.sectionTitle,
    color: KUPONGO_THEME.colors.textIvory,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: KUPONGO_THEME.colors.neutralFill,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: 18,
    paddingBottom: 28,
    gap: 14,
    alignItems: "center",
  },
  watchBezel: {
    width: 244,
    backgroundColor: "#050509",
    borderRadius: 40,
    borderWidth: 3,
    borderColor: "rgba(255, 255, 255, 0.16)",
    padding: 15,
    gap: 8,
  },
  watchHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  watchBrand: {
    ...KUPONGO_THEME.typography.eyebrow,
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 10,
  },
  watchComplication: {
    ...KUPONGO_THEME.typography.eyebrow,
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 10,
  },
  watchTag: {
    borderRadius: KUPONGO_THEME.radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  watchTagText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  watchStore: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  watchDeal: {
    color: KUPONGO_THEME.colors.gold,
    fontSize: 12,
    fontWeight: "600",
  },
  switchBarcodeBtn: {
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  switchBarcodeText: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "600",
  },
  watchBarcodeWrap: {
    marginVertical: 2,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 4,
  },
  originalLoyaltyImage: {
    width: "100%",
    height: 82,
    borderRadius: 6,
  },
  watchAppInfoBox: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: 12,
    padding: 9,
    gap: 7,
  },
  watchAppInfoText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 11,
    lineHeight: 15,
  },
  watchOpenAppBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  watchOpenAppText: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "700",
  },
  watchBtns: {
    gap: 6,
    marginTop: 2,
  },
  watchRedeemBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: 12,
    paddingVertical: 8,
  },
  watchSnoozeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderRadius: 12,
    paddingVertical: 7,
  },
  watchBtnDarkText: {
    color: "#09090F",
    fontSize: 12,
    fontWeight: "700",
  },
  watchBtnLightText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 11,
    fontWeight: "600",
  },
  watchEmptyDesc: {
    color: KUPONGO_THEME.colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  actionsStack: {
    width: "100%",
    gap: 9,
  },
  testPushBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.hotPink,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 13,
  },
  testPushText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "700",
  },
  delayedTestBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 12,
  },
  delayedTestText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "600",
  },
  wearModeBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 12,
  },
  wearModeText: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 13,
    fontWeight: "700",
  },
  noticeText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
    fontWeight: "600",
    textAlign: "center",
  },
  walletGroup: {
    width: "100%",
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.lg,
    overflow: "hidden",
  },
  walletToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  walletToggleText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    fontWeight: "600",
    flex: 1,
  },
  passBox: {
    borderTopWidth: 1,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
    backgroundColor: KUPONGO_THEME.colors.bgInset,
    padding: 12,
    gap: 6,
  },
  passTitle: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
    fontWeight: "600",
  },
  passCode: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 10,
    fontFamily: "monospace",
  },
});
