import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { openExternalTarget } from "../services/appRedirectService";
import {
  formatCouponTrustBadge,
  formatExpiryDays,
} from "../services/couponService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { OnlineCoupon } from "../types/coupon";
import { AppIcon } from "./AppIcon";
import { PressableScale } from "./AppleUI";

interface OnlineCouponCardProps {
  coupon: OnlineCoupon;
  isSaved: boolean;
  isCopied: boolean;
  onCopyCode: (coupon: OnlineCoupon) => void;
  onToggleSave: (couponId: string) => void;
  onVote: (couponId: string, worked: boolean) => void;
  onRedeem?: (coupon: OnlineCoupon) => void;
}

export const OnlineCouponCard: React.FC<OnlineCouponCardProps> = ({
  coupon,
  isSaved,
  isCopied,
  onCopyCode,
  onToggleSave,
  onVote,
  onRedeem,
}) => {
  const isWarning = coupon.status === "warning";
  const isExpired = coupon.status === "expired";

  const statusColor = isExpired
    ? KUPONGO_THEME.colors.coral
    : isWarning
      ? KUPONGO_THEME.colors.gold
      : KUPONGO_THEME.colors.turquoise;

  const statusBg = isExpired
    ? KUPONGO_THEME.colors.dangerBg
    : isWarning
      ? KUPONGO_THEME.colors.warningBg
      : KUPONGO_THEME.colors.successBg;

  const statusLabel = formatCouponTrustBadge(coupon);

  return (
    <View style={[styles.card, isExpired && styles.cardExpired]}>
      {/* Kereskedő + Kiemelt kedvezményérték */}
      <View style={styles.headerRow}>
        <View style={styles.merchantBlock}>
          <Text style={styles.storeName} numberOfLines={1}>
            {coupon.storeName}
          </Text>
          <Text style={styles.categoryText} numberOfLines={1}>
            {coupon.category}
          </Text>
        </View>
        <View style={styles.discountBadge}>
          <Text style={[styles.discountText, KUPONGO_THEME.typography.tabular]}>
            {coupon.discountLabel}
          </Text>
        </View>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {coupon.title}
      </Text>

      {/* Ellenőrzöttség, lejárat, min. kosár — egyetlen letisztult sorban */}
      <View style={styles.metaRow}>
        <View style={[styles.statusPill, { backgroundColor: statusBg }]}>
          <AppIcon
            name={isExpired ? "close" : isWarning ? "warning" : "check-circle"}
            size={12}
            color={statusColor}
          />
          <Text style={[styles.statusText, KUPONGO_THEME.typography.tabular, { color: statusColor }]}>
            {statusLabel}
          </Text>
        </View>

        <Text style={[styles.metaItem, KUPONGO_THEME.typography.tabular]}>
          {formatExpiryDays(coupon.expiresAtIso)}
        </Text>

        {coupon.minSpendHuf > 0 ? (
          <Text style={[styles.metaItem, KUPONGO_THEME.typography.tabular]}>
            · Min. {coupon.minSpendHuf.toLocaleString("hu-HU")} Ft
          </Text>
        ) : null}
      </View>

      {/* Elsődleges akció: kód másolás + mentés */}
      <View style={styles.actionRow}>
        <PressableScale
          haptic="success"
          onPress={() => onCopyCode(coupon)}
          style={{ flex: 1 }}
          contentStyle={[styles.codeBtn, isCopied && styles.codeBtnCopied]}
        >
          <Text
            style={[
              styles.codeText,
              KUPONGO_THEME.typography.tabular,
              isCopied && styles.codeTextCopied,
            ]}
            numberOfLines={1}
          >
            {coupon.code}
          </Text>
          <View style={styles.copyTag}>
            <AppIcon
              name={isCopied ? "check" : "copy"}
              size={14}
              color={isCopied ? "#09090F" : KUPONGO_THEME.colors.turquoise}
            />
            <Text style={[styles.copyLabel, isCopied && styles.copyLabelCopied]}>
              {isCopied ? "Másolva" : "Másolás"}
            </Text>
          </View>
        </PressableScale>

        <PressableScale
          haptic="selection"
          onPress={() => onToggleSave(coupon.id)}
          accessibilityLabel={isSaved ? "Mentés eltávolítása" : "Kupon mentése"}
          contentStyle={[styles.saveBtn, isSaved && styles.saveBtnActive]}
        >
          <AppIcon
            name={isSaved ? "bookmark" : "bookmark-outline"}
            size={17}
            color={isSaved ? KUPONGO_THEME.colors.gold : KUPONGO_THEME.colors.textDusk}
          />
        </PressableScale>
      </View>

      {/* Diszkrét másodlagos sor: hivatalos oldal, visszajelzés, beváltás */}
      <View style={styles.footerRow}>
        {coupon.affiliateUrl ? (
          <PressableScale
            haptic="light"
            accessibilityRole="link"
            onPress={() => openExternalTarget(coupon.affiliateUrl)}
            contentStyle={styles.shopLink}
          >
            <Text style={styles.shopLinkText}>Webáruház</Text>
            <AppIcon name="external" size={13} color={KUPONGO_THEME.colors.turquoise} />
          </PressableScale>
        ) : (
          <View />
        )}

        <View style={styles.footerRight}>
          <PressableScale
            haptic="selection"
            onPress={() => onVote(coupon.id, true)}
            accessibilityLabel="Működött a kód"
            contentStyle={styles.votePill}
          >
            <AppIcon name="thumbs-up" size={13} color={KUPONGO_THEME.colors.textDusk} />
            {coupon.worksCount > 0 ? (
              <Text style={[styles.voteCount, KUPONGO_THEME.typography.tabular]}>
                {coupon.worksCount}
              </Text>
            ) : null}
          </PressableScale>

          <PressableScale
            haptic="selection"
            onPress={() => onVote(coupon.id, false)}
            accessibilityLabel="Nem működött a kód"
            contentStyle={styles.votePill}
          >
            <AppIcon name="thumbs-down" size={13} color={KUPONGO_THEME.colors.textMuted} />
            {coupon.failedCount > 0 ? (
              <Text style={[styles.voteCount, KUPONGO_THEME.typography.tabular]}>
                {coupon.failedCount}
              </Text>
            ) : null}
          </PressableScale>

          {onRedeem ? (
            <PressableScale
              haptic="success"
              onPress={() => onRedeem(coupon)}
              contentStyle={styles.redeemBtn}
            >
              <Text style={styles.redeemText}>Beváltottam</Text>
            </PressableScale>
          ) : null}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.lg,
    padding: 15,
    marginBottom: 12,
    gap: 10,
  },
  cardExpired: {
    opacity: 0.72,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  merchantBlock: { flex: 1, minWidth: 0 },
  storeName: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  categoryText: {
    color: KUPONGO_THEME.colors.textMuted,
    ...KUPONGO_THEME.typography.footnote,
    marginTop: 1,
  },
  discountBadge: {
    backgroundColor: KUPONGO_THEME.colors.dangerBg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderPink,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  discountText: {
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 14,
    fontWeight: "700",
  },
  title: {
    color: KUPONGO_THEME.colors.textIvory,
    ...KUPONGO_THEME.typography.body,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 7,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: KUPONGO_THEME.radii.pill,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  metaItem: {
    color: KUPONGO_THEME.colors.textMuted,
    ...KUPONGO_THEME.typography.footnote,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  codeBtn: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 13,
    gap: 10,
  },
  codeBtnCopied: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderColor: KUPONGO_THEME.colors.turquoise,
  },
  codeText: {
    flex: 1,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.7,
  },
  codeTextCopied: { color: "#09090F" },
  copyTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  copyLabel: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "600",
  },
  copyLabelCopied: { color: "#09090F", fontWeight: "700" },
  saveBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnActive: {
    backgroundColor: KUPONGO_THEME.colors.warningBg,
    borderColor: KUPONGO_THEME.colors.borderGold,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
  },
  shopLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 4,
  },
  shopLinkText: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 12.5,
    fontWeight: "600",
  },
  footerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  votePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: KUPONGO_THEME.colors.neutralFill,
  },
  voteCount: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 11.5,
    fontWeight: "600",
  },
  redeemBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: KUPONGO_THEME.colors.dangerBg,
  },
  redeemText: {
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 11.5,
    fontWeight: "700",
  },
});
