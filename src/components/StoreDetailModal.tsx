import React, { useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { AppIcon } from "./AppIcon";
import { buildGoogleMapsDirectionsUrl } from "./StoreMap";
import {
  inferLoyaltyPresetForStore,
  isDemoLoyaltyCard,
  openExternalTarget,
  resolveRedirectDestination,
} from "../services/appRedirectService";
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
  const [selectedCouponKey, setSelectedCouponKey] = useState<string | null>(null);
  if (!store) return null;

  const activeCoupon =
    store.coupons.find((coupon) => `${store.id}:${coupon.id}` === selectedCouponKey) ??
    store.coupons[0] ??
    null;
  const redirectTarget = activeCoupon
    ? resolveRedirectDestination(activeCoupon, store.name)
    : null;
  const isAppRedirect = activeCoupon?.redemptionType === "app_redirect";
  const actionKind = !activeCoupon
    ? null
    : isAppRedirect && redirectTarget
      ? "redirect"
      : activeCoupon.code
        ? "copy"
        : redirectTarget
          ? "redirect"
          : "mark";
  const actionLabel =
    actionKind === "redirect"
      ? redirectTarget?.label ?? "Hivatalos oldal megnyitása"
      : actionKind === "copy" && activeCoupon
        ? copiedCode === activeCoupon.code
          ? "Kuponkód másolva ✓"
          : `Kuponkód másolása${activeCoupon.code ? ` · ${activeCoupon.code}` : ""}`
        : "Beváltás rögzítése";
  const hasRealLoyaltyCard = Boolean(
    matchingLoyaltyCard && !isDemoLoyaltyCard(matchingLoyaltyCard)
  );
  const canAddCard = Boolean(
    onAddLoyaltyCardForStore &&
      (inferLoyaltyPresetForStore(store.name) || store.coupons.length > 0)
  );

  return (
    <Modal
      visible={Boolean(store)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.storeName}>{store.name}</Text>
              <Text style={styles.storeMeta} numberOfLines={2}>
                {[store.mallName, store.address, distanceMeters !== null ? `${distanceMeters} m` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Adatlap bezárása"
            >
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {hasRealLoyaltyCard && matchingLoyaltyCard && onOpenLoyaltyCard ? (
              <TouchableOpacity
                style={styles.loyaltyLink}
                activeOpacity={0.84}
                onPress={() => onOpenLoyaltyCard(matchingLoyaltyCard)}
                accessibilityRole="button"
              >
                <Text style={styles.loyaltyLinkText}>
                  Saját {matchingLoyaltyCard.brandName} hűségkártya megnyitása
                </Text>
                <Text style={styles.linkArrow}>→</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.secondaryLinks}>
                {canAddCard && onAddLoyaltyCardForStore && (
                  <TouchableOpacity
                    onPress={() => {
                      onClose();
                      onAddLoyaltyCardForStore(store);
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={styles.secondaryLinkText}>+ Saját hűségkártya hozzáadása</Text>
                  </TouchableOpacity>
                )}
                {matchingLoyaltyCard && onOpenLoyaltyCard && (
                  <TouchableOpacity
                    onPress={() => onOpenLoyaltyCard(matchingLoyaltyCard)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.mutedLinkText}>
                      Minta {matchingLoyaltyCard.brandName} kártya megtekintése
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <TouchableOpacity
              style={styles.mapsNavButton}
              activeOpacity={0.84}
              onPress={() =>
                openExternalTarget(buildGoogleMapsDirectionsUrl(store.lat, store.lng))
              }
              accessibilityRole="link"
              accessibilityLabel={`Google Maps útvonal ide: ${store.name}`}
            >
              <AppIcon name="navigate" size={16} color={GTA6_THEME.colors.turquoise} />
              <Text style={styles.mapsNavText}>Google Maps útvonal megnyitása</Text>
              <Text style={styles.mapsNavArrow}>↗</Text>
            </TouchableOpacity>

            {store.coupons.length > 0 ? (
              <View style={styles.couponSection}>
                <Text style={styles.sectionTitle}>Aktív kuponok</Text>
                {store.coupons.length > 1 ? (
                  <View style={styles.couponPicker}>
                    {store.coupons.map((coupon) => {
                      const selected = activeCoupon?.id === coupon.id;
                      return (
                        <TouchableOpacity
                          key={coupon.id}
                          style={[styles.couponOption, selected && styles.couponOptionActive]}
                          onPress={() => setSelectedCouponKey(`${store.id}:${coupon.id}`)}
                          activeOpacity={0.82}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                        >
                          <Text style={[styles.couponOptionTitle, selected && styles.couponOptionTitleActive]}>
                            {coupon.title}
                          </Text>
                          <View style={styles.couponMetaRow}>
                            {coupon.discountBadge ? (
                              <Text style={styles.discountBadge}>{coupon.discountBadge}</Text>
                            ) : null}
                            {coupon.expiresLabel ? (
                              <Text style={styles.expiry}>Lejár: {coupon.expiresLabel}</Text>
                            ) : null}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : null}

                {activeCoupon ? (
                  <View style={styles.couponItem}>
                    {store.coupons.length === 1 ? (
                      <>
                        <Text style={styles.couponTitle}>{activeCoupon.title}</Text>
                        <View style={styles.couponMetaRow}>
                          {activeCoupon.discountBadge ? (
                            <Text style={styles.discountBadge}>{activeCoupon.discountBadge}</Text>
                          ) : null}
                          {activeCoupon.expiresLabel ? (
                            <Text style={styles.expiry}>Lejár: {activeCoupon.expiresLabel}</Text>
                          ) : null}
                        </View>
                      </>
                    ) : null}
                    {activeCoupon.minSpendHuf > 0 ? (
                      <Text style={styles.expiry}>
                        Minimum költés: {activeCoupon.minSpendHuf.toLocaleString("hu-HU")} Ft
                      </Text>
                    ) : null}
                    {activeCoupon.note ? (
                      <Text style={styles.couponNote} numberOfLines={2}>
                        {activeCoupon.note}
                      </Text>
                    ) : null}

                    <TouchableOpacity
                      style={styles.primaryAction}
                      activeOpacity={0.86}
                      onPress={() => {
                        if (actionKind === "redirect" && redirectTarget) {
                          openExternalTarget(redirectTarget);
                        } else if (actionKind === "copy") {
                          onCopyStoreCoupon(activeCoupon);
                        } else {
                          onRedeemStoreCoupon(store, activeCoupon);
                        }
                      }}
                      accessibilityRole="button"
                    >
                      <Text style={styles.primaryActionText} numberOfLines={2}>
                        {actionLabel}
                      </Text>
                    </TouchableOpacity>

                    {actionKind !== "mark" ? (
                      <TouchableOpacity
                        style={styles.quietAction}
                        onPress={() => onRedeemStoreCoupon(store, activeCoupon)}
                        accessibilityRole="button"
                      >
                        <Text style={styles.quietActionText}>Beváltottként jelölöm</Text>
                      </TouchableOpacity>
                    ) : null}

                    {!isAppRedirect && redirectTarget ? (
                      <TouchableOpacity
                        style={styles.officialLink}
                        onPress={() => openExternalTarget(redirectTarget)}
                        accessibilityRole="link"
                      >
                        <Text style={styles.officialLinkText}>{redirectTarget.label}</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.noCouponRow}>
                <Text style={styles.noCouponText}>Ehhez az üzlethez most nincs aktív kupon.</Text>
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    onJumpToSubmit();
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.secondaryLinkText}>Kupon beküldése →</Text>
                </TouchableOpacity>
              </View>
            )}

            {onOpenWatchPreview ? (
              <TouchableOpacity
                style={styles.watchLink}
                activeOpacity={0.82}
                onPress={() => {
                  onClose();
                  onOpenWatchPreview(store);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.mutedLinkText}>⌚ Okosóra / Wallet Pass előnézet</Text>
                <Text style={styles.linkArrow}>→</Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(9, 7, 20, 0.78)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: GTA6_THEME.colors.bgMidnight,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: "82%",
    borderTopWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 13,
    backgroundColor: GTA6_THEME.colors.bgSurface,
  },
  headerText: { flex: 1, minWidth: 0 },
  storeName: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 20,
    fontWeight: "900",
  },
  storeMeta: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  closeBtn: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 19,
    fontWeight: "700",
    paddingHorizontal: 4,
  },
  body: { paddingHorizontal: 18 },
  bodyContent: { paddingTop: 15, paddingBottom: 26, gap: 17 },
  loyaltyLink: {
    minHeight: 46,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: GTA6_THEME.colors.successBg,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  loyaltyLinkText: {
    flex: 1,
    color: GTA6_THEME.colors.turquoise,
    fontSize: 13,
    fontWeight: "800",
  },
  linkArrow: { color: GTA6_THEME.colors.turquoise, fontSize: 17, fontWeight: "800" },
  secondaryLinks: { gap: 8 },
  secondaryLinkText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "800",
  },
  mutedLinkText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 11,
    fontWeight: "700",
  },
  couponSection: { gap: 10 },
  couponPicker: { gap: 5 },
  couponOption: { gap: 4, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 9 },
  couponOptionActive: { backgroundColor: GTA6_THEME.colors.bgSurface },
  couponOptionTitle: { color: GTA6_THEME.colors.textDusk, fontSize: 12, fontWeight: "700" },
  couponOptionTitleActive: { color: GTA6_THEME.colors.textIvory },
  sectionTitle: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  couponItem: { gap: 8 },
  divider: { height: 1, backgroundColor: GTA6_THEME.colors.borderSubtle, marginVertical: 3 },
  couponTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20,
  },
  couponMetaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  discountBadge: {
    color: GTA6_THEME.colors.hotPink,
    fontSize: 12,
    fontWeight: "900",
  },
  expiry: { color: GTA6_THEME.colors.textMuted, fontSize: 10, fontWeight: "600" },
  couponNote: { color: GTA6_THEME.colors.textDusk, fontSize: 11, lineHeight: 15 },
  primaryAction: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: GTA6_THEME.colors.hotPink,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryActionText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
  },
  quietAction: { alignSelf: "center", paddingVertical: 4, paddingHorizontal: 8 },
  quietActionText: { color: GTA6_THEME.colors.textMuted, fontSize: 10, fontWeight: "700" },
  officialLink: { alignSelf: "center", paddingVertical: 3, paddingHorizontal: 8 },
  officialLinkText: { color: GTA6_THEME.colors.turquoise, fontSize: 10, fontWeight: "700" },
  noCouponRow: { gap: 9, paddingVertical: 5 },
  noCouponText: { color: GTA6_THEME.colors.textDusk, fontSize: 12 },
  watchLink: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: GTA6_THEME.colors.borderSubtle,
  },
  mapsNavButton: {
    minHeight: 44,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: GTA6_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  mapsNavText: {
    flex: 1,
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "800",
  },
  mapsNavArrow: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 15,
    fontWeight: "900",
  },
});
