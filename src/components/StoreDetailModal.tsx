import React from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import {
  inferLoyaltyPresetForStore,
  isDemoLoyaltyCard,
  openExternalTarget,
  resolveRedirectDestination,
} from "../services/appRedirectService";
import { estimateSavingFromBadge } from "../services/walletService";
import { GTA6_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RetailStore, StoreCoupon } from "../types/coupon";

interface StoreDetailModalProps {
  store: RetailStore | null;
  distanceMeters: number | null;
  copiedCode: string | null;
  matchingLoyaltyCard?: LoyaltyCard | null;
  onOpenLoyaltyCard?: (card: LoyaltyCard) => void;
  onAddLoyaltyCardForStore?: (store: RetailStore) => void;
  onOpenWatchPreview?: (store: RetailStore) => void;
  onClose: () => void;
  onCopyStoreCoupon: (coupon: StoreCoupon) => void;
  onRedeemStoreCoupon: (store: RetailStore, coupon: StoreCoupon) => void;
  onJumpToSubmit: () => void;
}

export const StoreDetailModal: React.FC<StoreDetailModalProps> = ({
  store,
  distanceMeters,
  copiedCode,
  matchingLoyaltyCard,
  onOpenLoyaltyCard,
  onAddLoyaltyCardForStore,
  onOpenWatchPreview,
  onClose,
  onCopyStoreCoupon,
  onRedeemStoreCoupon,
  onJumpToSubmit,
}) => {
  if (!store) return null;
  const hasCoupons = store.coupons.length > 0;
  const hasRealLoyaltyCard = Boolean(
    matchingLoyaltyCard && !isDemoLoyaltyCard(matchingLoyaltyCard)
  );
  const presetBrand = inferLoyaltyPresetForStore(store.name);

  return (
    <Modal visible={Boolean(store)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <LinearGradient
            colors={
              hasCoupons
                ? GTA6_THEME.gradients.sunsetHeader
                : GTA6_THEME.gradients.noCoupon
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.headerTop}>
              <View style={styles.statusChip}>
                <Text style={styles.statusChipText}>
                  {hasCoupons
                    ? `${store.coupons.length} AKTÍV KUPON`
                    : "JELENLEG NINCS KUPON"}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose}>
                <Text style={styles.closeBtn}>Bezár ✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.storeName}>{store.name}</Text>
            <Text style={styles.storeAddr}>
              {store.mallName} • {store.address}
              {distanceMeters !== null ? ` (${distanceMeters} m)` : ""}
            </Text>
          </LinearGradient>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {hasRealLoyaltyCard && matchingLoyaltyCard && onOpenLoyaltyCard ? (
              <TouchableOpacity
                style={styles.loyaltyShortcut}
                activeOpacity={0.85}
                onPress={() => onOpenLoyaltyCard(matchingLoyaltyCard)}
              >
                <View style={styles.loyaltyLeft}>
                  <Text style={styles.loyaltyTag}>SAJÁT TÖRZSVÁSÁRLÓI KÁRTYÁD</Text>
                  <Text style={styles.loyaltyTitle}>
                    Saját kártyád megnyitása: {matchingLoyaltyCard.brandName}
                  </Text>
                </View>
                <View style={styles.loyaltyBtnPill}>
                  <Text style={styles.loyaltyBtnText}>Vonalkód →</Text>
                </View>
              </TouchableOpacity>
            ) : (
              <>
                {onAddLoyaltyCardForStore && (presetBrand || hasCoupons) && (
                  <TouchableOpacity
                    style={styles.addCardShortcut}
                    activeOpacity={0.85}
                    onPress={() => {
                      onClose();
                      onAddLoyaltyCardForStore(store);
                    }}
                  >
                    <View style={styles.loyaltyLeft}>
                      <Text style={styles.addCardTag}>TÖRZSVÁSÁRLÓI TÁRCA</Text>
                      <Text style={styles.loyaltyTitle}>
                        + Saját {presetBrand ?? store.name} kártyám felvétele a Tárcába
                      </Text>
                    </View>
                    <View style={styles.addCardPill}>
                      <Text style={styles.addCardPillText}>Rögzítés →</Text>
                    </View>
                  </TouchableOpacity>
                )}

                {matchingLoyaltyCard && onOpenLoyaltyCard && (
                  <TouchableOpacity
                    style={styles.demoCardNotice}
                    activeOpacity={0.85}
                    onPress={() => onOpenLoyaltyCard(matchingLoyaltyCard)}
                  >
                    <Text style={styles.demoCardNoticeText}>
                      👁️ Minta {matchingLoyaltyCard.brandName} kártya előnézete (cseréld le a sajátodra!)
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            )}

            {onOpenWatchPreview && (
              <TouchableOpacity
                style={styles.watchBtn}
                activeOpacity={0.85}
                onPress={() => onOpenWatchPreview(store)}
              >
                <Text style={styles.watchBtnText}>
                  ⌚ Okosóra &amp; Wallet Pass (.pkpass) előnézet →
                </Text>
              </TouchableOpacity>
            )}

            {hasCoupons ? (
              store.coupons.map((c) => {
                const saving =
                  c.estimatedSavingHuf ??
                  estimateSavingFromBadge(c.discountBadge, c.minSpendHuf);
                const redirectTarget = resolveRedirectDestination(c, store.name);
                const isAppRedirect = c.redemptionType === "app_redirect";

                return (
                  <View key={c.id} style={styles.couponBox}>
                    <View style={styles.couponTop}>
                      <View style={styles.discountPill}>
                        <Text style={styles.discountPillText}>{c.discountBadge}</Text>
                      </View>
                      <Text style={styles.verifiedTag}>
                        {isAppRedirect
                          ? "📲 Hivatalos app-ajánlat"
                          : `✓ ${c.verifiedLabel}`}
                      </Text>
                    </View>
                    <Text style={styles.couponTitle}>{c.title}</Text>
                    <Text style={styles.couponNote}>{c.note}</Text>

                    {isAppRedirect ? (
                      <View style={styles.appRedirectBox}>
                        <Text style={styles.appRedirectHeader}>
                          HIVATALOS APP / KLUBRENDSZER BEVÁLTÁS
                        </Text>
                        <Text style={styles.appRedirectSub}>
                          {redirectTarget?.subLabel ??
                            "A pénztárnál a cég hivatalos appja vagy a saját mentett hűségkártyád szükséges — nem generálunk hamis vonalkódot."}
                        </Text>

                        {redirectTarget && (
                          <TouchableOpacity
                            style={styles.appRedirectBtn}
                            activeOpacity={0.86}
                            onPress={() => openExternalTarget(redirectTarget.url)}
                          >
                            <Text style={styles.appRedirectBtnText}>
                              {redirectTarget.label}
                            </Text>
                          </TouchableOpacity>
                        )}

                        {hasRealLoyaltyCard && matchingLoyaltyCard && onOpenLoyaltyCard && (
                          <TouchableOpacity
                            style={styles.inlineCardBtn}
                            activeOpacity={0.85}
                            onPress={() => onOpenLoyaltyCard(matchingLoyaltyCard)}
                          >
                            <Text style={styles.inlineCardBtnText}>
                              💳 Saját {matchingLoyaltyCard.brandName} kártyám felmutatása →
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={styles.copyBtn}
                          onPress={() => onCopyStoreCoupon(c)}
                        >
                          <Text style={styles.copyBtnCode}>{c.code}</Text>
                          <Text style={styles.copyBtnHint}>
                            {copiedCode === c.code ? "MÁSOLVA ✓" : "KÓD MÁSOLÁSA"}
                          </Text>
                        </TouchableOpacity>

                        {redirectTarget && (
                          <TouchableOpacity
                            style={styles.webLinkBtn}
                            activeOpacity={0.85}
                            onPress={() => openExternalTarget(redirectTarget.url)}
                          >
                            <Text style={styles.webLinkBtnText}>
                              {redirectTarget.label}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </>
                    )}

                    <TouchableOpacity
                      style={styles.redeemBtn}
                      onPress={() => onRedeemStoreCoupon(store, c)}
                    >
                      <Text style={styles.redeemBtnText}>
                        Beváltottam (+{saving.toLocaleString("hu-HU")} Ft &amp; +40 XP)
                      </Text>
                    </TouchableOpacity>

                    <Text style={styles.expiry}>
                      {c.minSpendHuf > 0
                        ? `Min. költés: ${c.minSpendHuf.toLocaleString("hu-HU")} Ft • `
                        : ""}
                      Érvényes: {c.expiresLabel}
                    </Text>
                  </View>
                );
              })
            ) : (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>
                  Ehhez az üzlethez most nincs aktív kupon
                </Text>
                <Text style={styles.emptySub}>
                  A Kupongo radar figyelmeztetett, hogy ne keress feleslegesen a pénztárnál. Ha találtál egy friss kódot ehhez a bolthoz, küldd be a közösségnek (+50 XP)!
                </Text>
                <TouchableOpacity
                  style={styles.submitBtn}
                  onPress={() => {
                    onClose();
                    onJumpToSubmit();
                  }}
                >
                  <Text style={styles.submitBtnText}>+ Kupon beküldése (+50 XP)</Text>
                </TouchableOpacity>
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
    backgroundColor: "rgba(9, 7, 20, 0.8)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: GTA6_THEME.colors.bgMidnight,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "88%",
    borderTopWidth: 2,
    borderColor: GTA6_THEME.colors.borderPink,
    overflow: "hidden",
  },
  header: {
    padding: 18,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  statusChip: {
    backgroundColor: "rgba(13, 11, 26, 0.72)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusChipText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "900",
  },
  closeBtn: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "800",
  },
  storeName: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 22,
    fontWeight: "900",
  },
  storeAddr: {
    color: "rgba(255, 247, 250, 0.85)",
    fontSize: 12,
    marginTop: 4,
  },
  body: {
    paddingHorizontal: 16,
  },
  bodyContent: {
    paddingVertical: 16,
    gap: 12,
  },
  loyaltyShortcut: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: GTA6_THEME.colors.successBg,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  addCardShortcut: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderGold,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  loyaltyLeft: {
    flex: 1,
  },
  loyaltyTag: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  addCardTag: {
    color: GTA6_THEME.colors.gold,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  loyaltyTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 2,
  },
  loyaltyBtnPill: {
    backgroundColor: GTA6_THEME.colors.turquoise,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  loyaltyBtnText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "900",
  },
  addCardPill: {
    backgroundColor: GTA6_THEME.colors.gold,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addCardPillText: {
    color: "#090714",
    fontSize: 12,
    fontWeight: "900",
  },
  demoCardNotice: {
    backgroundColor: GTA6_THEME.colors.warningBg,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderGold,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  demoCardNoticeText: {
    color: GTA6_THEME.colors.gold,
    fontSize: 11,
    fontWeight: "700",
  },
  watchBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  watchBtnText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "800",
  },
  couponBox: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    padding: 14,
  },
  couponTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  discountPill: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  discountPillText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "900",
  },
  verifiedTag: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "700",
  },
  couponTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 4,
  },
  couponNote: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    marginBottom: 10,
  },
  appRedirectBox: {
    backgroundColor: GTA6_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  appRedirectHeader: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  appRedirectSub: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    lineHeight: 17,
  },
  appRedirectBtn: {
    backgroundColor: GTA6_THEME.colors.turquoise,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  appRedirectBtnText: {
    color: "#090714",
    fontSize: 13,
    fontWeight: "900",
    textAlign: "center",
  },
  inlineCardBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  inlineCardBtnText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "800",
  },
  copyBtn: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: GTA6_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderStyle: "dashed",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  copyBtnCode: {
    color: GTA6_THEME.colors.gold,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 1,
  },
  copyBtnHint: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "800",
  },
  webLinkBtn: {
    marginTop: 8,
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  webLinkBtnText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "800",
  },
  redeemBtn: {
    marginTop: 8,
    backgroundColor: GTA6_THEME.colors.hotPink,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  redeemBtnText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "900",
  },
  expiry: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 11,
    marginTop: 8,
  },
  emptyBox: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderGold,
    padding: 20,
    alignItems: "center",
  },
  emptyTitle: {
    color: GTA6_THEME.colors.gold,
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 8,
  },
  emptySub: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 16,
  },
  submitBtn: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  submitBtnText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "800",
  },
});
