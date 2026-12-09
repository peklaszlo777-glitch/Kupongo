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

import { estimateSavingFromBadge } from "../services/walletService";
import { GTA6_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RetailStore, StoreCoupon } from "../types/coupon";
import { BarcodeView } from "./BarcodeView";

interface StoreDetailModalProps {
  store: RetailStore | null;
  distanceMeters: number | null;
  copiedCode: string | null;
  matchingLoyaltyCard?: LoyaltyCard | null;
  onOpenLoyaltyCard?: (card: LoyaltyCard) => void;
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
  onOpenWatchPreview,
  onClose,
  onCopyStoreCoupon,
  onRedeemStoreCoupon,
  onJumpToSubmit,
}) => {
  if (!store) return null;
  const hasCoupons = store.coupons.length > 0;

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
            {matchingLoyaltyCard && onOpenLoyaltyCard && (
              <TouchableOpacity
                style={styles.loyaltyShortcut}
                activeOpacity={0.85}
                onPress={() => onOpenLoyaltyCard(matchingLoyaltyCard)}
              >
                <View style={styles.loyaltyLeft}>
                  <Text style={styles.loyaltyTag}>TÖRZSVÁSÁRLÓI KÁRTYA EGYEZÉS</Text>
                  <Text style={styles.loyaltyTitle}>
                    Törzsvásárlói kártyád megnyitása: {matchingLoyaltyCard.brandName}
                  </Text>
                </View>
                <View style={styles.loyaltyBtnPill}>
                  <Text style={styles.loyaltyBtnText}>Vonalkód →</Text>
                </View>
              </TouchableOpacity>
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
                return (
                  <View key={c.id} style={styles.couponBox}>
                    <View style={styles.couponTop}>
                      <View style={styles.discountPill}>
                        <Text style={styles.discountPillText}>{c.discountBadge}</Text>
                      </View>
                      <Text style={styles.verifiedTag}>✓ {c.verifiedLabel}</Text>
                    </View>
                    <Text style={styles.couponTitle}>{c.title}</Text>
                    <Text style={styles.couponNote}>{c.note}</Text>

                    {/* Valódi vonalkód komponens pénztári beolvasáshoz */}
                    <View style={styles.barcodeWrap}>
                      <BarcodeView digits={c.barcodeDigits} height={46} />
                    </View>

                    <TouchableOpacity
                      style={styles.copyBtn}
                      onPress={() => onCopyStoreCoupon(c)}
                    >
                      <Text style={styles.copyBtnCode}>{c.code}</Text>
                      <Text style={styles.copyBtnHint}>
                        {copiedCode === c.code ? "MÁSOLVA ✓" : "KÓD MÁSOLÁSA"}
                      </Text>
                    </TouchableOpacity>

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
  loyaltyLeft: {
    flex: 1,
  },
  loyaltyTag: {
    color: GTA6_THEME.colors.turquoise,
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
  barcodeWrap: {
    marginBottom: 10,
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
