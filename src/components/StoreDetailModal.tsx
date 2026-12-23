import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import {
  inferLoyaltyPresetForStore,
  isDemoLoyaltyCard,
  openExternalTarget,
  resolveRedirectDestination,
} from "../services/appRedirectService";
import { formatDistanceHu } from "../services/nearbyOsmService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RetailStore, StoreCoupon } from "../types/coupon";
import { AppIcon } from "./AppIcon";
import { AppleSheet, PressableScale } from "./AppleUI";
import { buildGoogleMapsDirectionsUrl } from "./StoreMap";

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

  const isCopied = Boolean(activeCoupon?.code && copiedCode === activeCoupon.code);
  const cleanRedirectLabel = redirectTarget?.label
    ? redirectTarget.label
        .replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\s]+/u, "")
        .replace(/\s*↗\s*$/u, "")
        .trim()
    : null;
  const actionLabel =
    actionKind === "redirect"
      ? cleanRedirectLabel || "Hivatalos app megnyitása"
      : actionKind === "copy" && activeCoupon
        ? isCopied
          ? "Kuponkód másolva"
          : `Kuponkód másolása · ${activeCoupon.code}`
        : "Beváltás rögzítése";

  const hasRealLoyaltyCard = Boolean(
    matchingLoyaltyCard && !isDemoLoyaltyCard(matchingLoyaltyCard)
  );
  const canAddCard = Boolean(
    onAddLoyaltyCardForStore &&
      (inferLoyaltyPresetForStore(store.name) || store.coupons.length > 0)
  );

  const metaParts = [
    store.category,
    store.mallName,
    distanceMeters !== null ? formatDistanceHu(distanceMeters) : null,
  ].filter(Boolean);

  return (
    <AppleSheet visible={Boolean(store)} onClose={onClose} maxHeightPct="88%">
      {/* 1. Az üzlet neve és arculata */}
      <View style={styles.header}>
        <View
          style={[
            styles.brandMark,
            hasRealLoyaltyCard && store.coupons.length > 0
              ? styles.brandMarkBoth
              : hasRealLoyaltyCard
                ? styles.brandMarkCard
                : styles.brandMarkCoupon,
          ]}
        >
          <Text
            style={[
              styles.brandMarkText,
              hasRealLoyaltyCard && styles.brandMarkTextDark,
            ]}
          >
            {store.brandShort}
          </Text>
        </View>
        <View style={styles.headerText}>
          <Text style={styles.storeName} numberOfLines={2}>
            {store.name}
          </Text>
          <Text style={[styles.storeMeta, KUPONGO_THEME.typography.tabular]} numberOfLines={2}>
            {metaParts.join(" · ")}
          </Text>
        </View>
        <PressableScale
          haptic="light"
          scaleTo={0.9}
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel="Adatlap bezárása"
          contentStyle={styles.closeBtn}
        >
          <AppIcon name="close" size={18} color={KUPONGO_THEME.colors.textIvory} />
        </PressableScale>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 2–5. Elérhető kedvezmények, érték, lejárat, min. feltétel és 1 elsődleges beváltási művelet */}
        {store.coupons.length > 0 && activeCoupon ? (
          <View style={styles.offerSection}>
            {store.coupons.length > 1 ? (
              <ScrollView
                horizontal
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.offerPickerRow}
              >
                {store.coupons.map((coupon) => {
                  const selected = activeCoupon.id === coupon.id;
                  return (
                    <PressableScale
                      key={coupon.id}
                      haptic="selection"
                      onPress={() => setSelectedCouponKey(`${store.id}:${coupon.id}`)}
                      accessibilityState={{ selected }}
                      contentStyle={[
                        styles.offerChip,
                        selected && styles.offerChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.offerChipBadge,
                          KUPONGO_THEME.typography.tabular,
                          selected && styles.offerChipTextActive,
                        ]}
                      >
                        {coupon.discountBadge || "Kupon"}
                      </Text>
                      <Text
                        style={[
                          styles.offerChipTitle,
                          selected && styles.offerChipTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {coupon.title}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>
            ) : null}

            <View style={styles.offerHero}>
              {/* 3. Kedvezmény mértéke és lejárata */}
              <View style={styles.offerTopRow}>
                <Text
                  style={[
                    styles.heroDiscount,
                    activeCoupon.offerKind === "loyalty_app" &&
                      styles.heroDiscountLoyalty,
                    KUPONGO_THEME.typography.tabular,
                  ]}
                >
                  {activeCoupon.discountBadge || "Aktív ajánlat"}
                </Text>
                {activeCoupon.expiresLabel ? (
                  <View style={styles.expiryPill}>
                    <AppIcon name="clock" size={12} color={KUPONGO_THEME.colors.textDusk} />
                    <Text style={[styles.expiryText, KUPONGO_THEME.typography.tabular]}>
                      {activeCoupon.expiresLabel}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View
                style={[
                  styles.offerKindPill,
                  activeCoupon.offerKind === "loyalty_app" &&
                    styles.offerKindPillLoyalty,
                ]}
              >
                <AppIcon
                  name={activeCoupon.offerKind === "loyalty_app" ? "card" : "tag"}
                  size={11}
                  color={
                    activeCoupon.offerKind === "loyalty_app"
                      ? KUPONGO_THEME.colors.turquoise
                      : KUPONGO_THEME.colors.hotPink
                  }
                />
                <Text
                  style={[
                    styles.offerKindText,
                    activeCoupon.offerKind === "loyalty_app" &&
                      styles.offerKindTextLoyalty,
                  ]}
                >
                  {activeCoupon.offerKind === "loyalty_app"
                    ? "Hűségprogram / hivatalos app"
                    : activeCoupon.verifiedLabel || "Aktuális kedvezmény"}
                </Text>
              </View>

              <Text style={styles.offerTitle}>{activeCoupon.title}</Text>

              {/* 4. Minimális vásárlási feltételek, ha vannak */}
              {activeCoupon.minSpendHuf > 0 ? (
                <View style={styles.conditionRow}>
                  <AppIcon name="info" size={14} color={KUPONGO_THEME.colors.gold} />
                  <Text style={[styles.conditionText, KUPONGO_THEME.typography.tabular]}>
                    Minimum vásárlás: {activeCoupon.minSpendHuf.toLocaleString("hu-HU")} Ft
                  </Text>
                </View>
              ) : null}

              {/* 5. Elsődleges beváltási művelet (egyértelmű fő gomb) */}
              <PressableScale
                haptic="success"
                onPress={() => {
                  if (actionKind === "redirect" && redirectTarget) {
                    openExternalTarget(redirectTarget);
                  } else if (actionKind === "copy") {
                    onCopyStoreCoupon(activeCoupon);
                  } else {
                    onRedeemStoreCoupon(store, activeCoupon);
                  }
                }}
                contentStyle={[
                  styles.primaryCta,
                  isCopied && styles.primaryCtaCopied,
                ]}
              >
                <AppIcon
                  name={
                    isCopied
                      ? "check"
                      : actionKind === "redirect"
                        ? "external"
                        : actionKind === "copy"
                          ? "copy"
                          : "check-circle"
                  }
                  size={17}
                  color={isCopied ? "#09090F" : "#FFFFFF"}
                />
                <Text
                  style={[
                    styles.primaryCtaText,
                    isCopied && styles.primaryCtaTextDark,
                  ]}
                  numberOfLines={1}
                >
                  {actionLabel}
                </Text>
              </PressableScale>
            </View>
          </View>
        ) : (
          <View style={styles.emptyOfferCard}>
            <Text style={styles.emptyOfferTitle}>Nincs aktív bolti kupon</Text>
            <Text style={styles.emptyOfferSub}>
              Ha ismersz működő kedvezményt ide, beküldheted a Tárca fülön.
            </Text>
            <PressableScale
              haptic="selection"
              onPress={() => {
                onClose();
                onJumpToSubmit();
              }}
              contentStyle={styles.emptyOfferBtn}
            >
              <Text style={styles.emptyOfferBtnText}>Kupon beküldése</Text>
              <AppIcon name="chevron-right" size={15} color={KUPONGO_THEME.colors.turquoise} />
            </PressableScale>
          </View>
        )}

        {/* 6. Mentett hűségkártya elérése */}
        {hasRealLoyaltyCard && matchingLoyaltyCard && onOpenLoyaltyCard ? (
          <PressableScale
            haptic="light"
            onPress={() => onOpenLoyaltyCard(matchingLoyaltyCard)}
            contentStyle={styles.loyaltyRow}
          >
            <View style={styles.loyaltyIcon}>
              <AppIcon name="card" size={18} color="#09090F" />
            </View>
            <View style={styles.loyaltyCopy}>
              <Text style={styles.loyaltyLabel}>MENTETT HŰSÉGKÁRTYA</Text>
              <Text style={styles.loyaltyName} numberOfLines={1}>
                {matchingLoyaltyCard.brandName} megnyitása
              </Text>
            </View>
            <AppIcon name="chevron-right" size={18} color={KUPONGO_THEME.colors.turquoise} />
          </PressableScale>
        ) : canAddCard && onAddLoyaltyCardForStore ? (
          <PressableScale
            haptic="selection"
            onPress={() => {
              onClose();
              onAddLoyaltyCardForStore(store);
            }}
            contentStyle={styles.addCardRow}
          >
            <View style={styles.utilityIcon}>
              <AppIcon name="add" size={18} color={KUPONGO_THEME.colors.turquoise} />
            </View>
            <Text style={styles.addCardText}>Saját hűségkártya hozzáadása</Text>
            <AppIcon name="chevron-right" size={16} color={KUPONGO_THEME.colors.textMuted} />
          </PressableScale>
        ) : null}

        {/* 7. Másodlagos információk és feltételek */}
        <View style={styles.utilityGroup}>
          <PressableScale
            haptic="light"
            scaleTo={0.99}
            accessibilityRole="link"
            accessibilityLabel={`Google Maps útvonal ide: ${store.name}`}
            onPress={() =>
              openExternalTarget(buildGoogleMapsDirectionsUrl(store.lat, store.lng))
            }
            contentStyle={styles.utilityRow}
          >
            <View style={styles.utilityIcon}>
              <AppIcon name="navigate" size={16} color={KUPONGO_THEME.colors.turquoise} />
            </View>
            <View style={styles.utilityText}>
              <Text style={styles.utilityTitle}>Google Maps útvonal</Text>
              {store.address ? (
                <Text style={styles.utilitySub} numberOfLines={1}>
                  {store.address}
                </Text>
              ) : null}
            </View>
            <AppIcon name="external" size={15} color={KUPONGO_THEME.colors.textMuted} />
          </PressableScale>

          {activeCoupon && actionKind !== "mark" ? (
            <>
              <View style={styles.utilityDivider} />
              <PressableScale
                haptic="success"
                scaleTo={0.99}
                onPress={() => onRedeemStoreCoupon(store, activeCoupon)}
                contentStyle={styles.utilityRow}
              >
                <View style={styles.utilityIcon}>
                  <AppIcon name="check-circle" size={16} color={KUPONGO_THEME.colors.textDusk} />
                </View>
                <Text style={styles.utilityTitle}>Beváltottként jelölöm</Text>
                <AppIcon name="chevron-right" size={16} color={KUPONGO_THEME.colors.textMuted} />
              </PressableScale>
            </>
          ) : null}

          {activeCoupon && !isAppRedirect && redirectTarget ? (
            <>
              <View style={styles.utilityDivider} />
              <PressableScale
                haptic="light"
                scaleTo={0.99}
                accessibilityRole="link"
                onPress={() => openExternalTarget(redirectTarget)}
                contentStyle={styles.utilityRow}
              >
                <View style={styles.utilityIcon}>
                  <AppIcon name="globe" size={16} color={KUPONGO_THEME.colors.textDusk} />
                </View>
                <Text style={styles.utilityTitle}>{redirectTarget.label}</Text>
                <AppIcon name="external" size={15} color={KUPONGO_THEME.colors.textMuted} />
              </PressableScale>
            </>
          ) : null}

          {onOpenWatchPreview ? (
            <>
              <View style={styles.utilityDivider} />
              <PressableScale
                haptic="selection"
                scaleTo={0.99}
                onPress={() => {
                  onClose();
                  onOpenWatchPreview(store);
                }}
                contentStyle={styles.utilityRow}
              >
                <View style={styles.utilityIcon}>
                  <AppIcon name="watch" size={16} color={KUPONGO_THEME.colors.textDusk} />
                </View>
                <Text style={styles.utilityTitle}>Okosóra és Wallet előnézet</Text>
                <AppIcon name="chevron-right" size={16} color={KUPONGO_THEME.colors.textMuted} />
              </PressableScale>
            </>
          ) : null}
        </View>

        {activeCoupon?.note ? (
          <Text style={styles.footnote}>{activeCoupon.note}</Text>
        ) : null}
      </ScrollView>
    </AppleSheet>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: KUPONGO_THEME.colors.borderSubtle,
  },
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  brandMarkCoupon: { backgroundColor: KUPONGO_THEME.colors.hotPink },
  brandMarkCard: { backgroundColor: KUPONGO_THEME.colors.turquoise },
  brandMarkBoth: { backgroundColor: KUPONGO_THEME.colors.gold },
  brandMarkText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  brandMarkTextDark: { color: "#09090F" },
  headerText: { flex: 1, minWidth: 0 },
  storeName: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.pageTitle,
  },
  storeMeta: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.footnote,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: KUPONGO_THEME.colors.neutralFillStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { paddingHorizontal: 18 },
  bodyContent: { paddingTop: 16, paddingBottom: 30, gap: 14 },
  offerSection: { gap: 10 },
  offerPickerRow: { gap: 8 },
  offerChip: {
    maxWidth: 210,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: KUPONGO_THEME.radii.pill,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  offerChipActive: {
    backgroundColor: KUPONGO_THEME.colors.hotPink,
    borderColor: KUPONGO_THEME.colors.hotPink,
  },
  offerChipBadge: {
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 12,
    fontWeight: "700",
  },
  offerChipTitle: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "500",
    flexShrink: 1,
  },
  offerChipTextActive: { color: "#FFFFFF" },
  offerHero: {
    padding: 16,
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    gap: 11,
  },
  offerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  heroDiscount: {
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  heroDiscountLoyalty: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 22,
  },
  offerKindPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: KUPONGO_THEME.radii.pill,
    backgroundColor: KUPONGO_THEME.colors.dangerBg,
  },
  offerKindPillLoyalty: {
    backgroundColor: KUPONGO_THEME.colors.successBg,
  },
  offerKindText: {
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 11,
    fontWeight: "700",
  },
  offerKindTextLoyalty: {
    color: KUPONGO_THEME.colors.turquoise,
  },
  expiryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: KUPONGO_THEME.radii.pill,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
  },
  expiryText: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.footnote,
  },
  offerTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.sectionTitle,
  },
  conditionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  conditionText: {
    color: KUPONGO_THEME.colors.gold,
    ...KUPONGO_THEME.typography.footnote,
  },
  primaryCta: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: KUPONGO_THEME.colors.hotPink,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  primaryCtaCopied: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
  },
  primaryCtaText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.15,
  },
  primaryCtaTextDark: { color: "#09090F" },
  emptyOfferCard: {
    padding: 16,
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    gap: 6,
  },
  emptyOfferTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.cardTitle,
  },
  emptyOfferSub: {
    color: KUPONGO_THEME.colors.textDusk,
    ...KUPONGO_THEME.typography.subhead,
  },
  emptyOfferBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
    alignSelf: "flex-start",
  },
  emptyOfferBtnText: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 13,
    fontWeight: "600",
  },
  loyaltyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
  },
  loyaltyIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    alignItems: "center",
    justifyContent: "center",
  },
  loyaltyCopy: { flex: 1, minWidth: 0 },
  loyaltyLabel: {
    color: KUPONGO_THEME.colors.turquoise,
    ...KUPONGO_THEME.typography.eyebrow,
  },
  loyaltyName: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.cardTitle,
    marginTop: 1,
  },
  addCardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  addCardText: {
    flex: 1,
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 14,
    fontWeight: "600",
  },
  utilityGroup: {
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    overflow: "hidden",
  },
  utilityRow: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  utilityIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  utilityText: { flex: 1, minWidth: 0 },
  utilityTitle: {
    flex: 1,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "500",
  },
  utilitySub: {
    color: KUPONGO_THEME.colors.textMuted,
    ...KUPONGO_THEME.typography.footnote,
    marginTop: 1,
  },
  utilityDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: KUPONGO_THEME.colors.borderSubtle,
    marginLeft: 58,
  },
  footnote: {
    color: KUPONGO_THEME.colors.textMuted,
    ...KUPONGO_THEME.typography.footnote,
    paddingHorizontal: 4,
  },
});
