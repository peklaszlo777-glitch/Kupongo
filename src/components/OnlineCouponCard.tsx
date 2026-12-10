import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import {
  computeTrustScore,
  formatExpiryDays,
  formatRelativeMinutes,
} from "../services/couponService";
import { openExternalTarget } from "../services/appRedirectService";
import { estimateSavingFromBadge } from "../services/walletService";
import { GTA6_THEME } from "../theme/gta6Theme";
import { OnlineCoupon } from "../types/coupon";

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
  const trust = computeTrustScore(coupon);
  const isWarning = coupon.status === "warning";
  const isExpired = coupon.status === "expired";
  const estSaving =
    coupon.estimatedSavingHuf ??
    estimateSavingFromBadge(coupon.discountLabel, coupon.minSpendHuf);

  const accentColor = isExpired
    ? GTA6_THEME.colors.hotPink
    : isWarning
    ? GTA6_THEME.colors.gold
    : GTA6_THEME.colors.turquoise;

  return (
    <View
      style={[
        styles.card,
        { borderColor: isExpired ? GTA6_THEME.colors.borderPink : GTA6_THEME.colors.borderSubtle, borderLeftColor: accentColor, borderLeftWidth: 4 },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.storeMeta}>
          <Text style={styles.storeName}>{coupon.storeName}</Text>
          <Text style={styles.categoryText}>{coupon.category}</Text>
        </View>
        <LinearGradient
          colors={GTA6_THEME.gradients.hotDeal}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.discountBadge, GTA6_THEME.shadows.glowPink]}
        >
          <Text style={styles.discountText}>{coupon.discountLabel}</Text>
        </LinearGradient>
      </View>

      <Text style={styles.title}>{coupon.title}</Text>

      <View style={styles.verifyRow}>
        <View
          style={[
            styles.verifyPill,
            {
              backgroundColor: isExpired
                ? GTA6_THEME.colors.dangerBg
                : isWarning
                ? GTA6_THEME.colors.warningBg
                : GTA6_THEME.colors.successBg,
            },
          ]}
        >
          <Text style={[styles.verifyText, { color: accentColor }]}>
            {isExpired
              ? "LEJÁRT"
              : isWarning
              ? `FIGYELEM · ${trust}% működik`
              : `✓ ELLENŐRIZVE · ${trust}%`}
          </Text>
        </View>
        <Text style={styles.timeText}>{formatRelativeMinutes(coupon.verifiedAtIso)}</Text>
      </View>

      {/* Vizuális bizalmi sáv */}
      <View style={styles.trustBarTrack}>
        <View
          style={[
            styles.trustBarFill,
            {
              width: `${Math.max(6, Math.min(100, trust))}%`,
              backgroundColor: accentColor,
            },
          ]}
        />
      </View>

      <View style={styles.metaLine}>
        <Text style={styles.metaSmall}>
          {coupon.minSpendHuf > 0
            ? `Min. kosár: ${coupon.minSpendHuf.toLocaleString("hu-HU")} Ft`
            : "Nincs minimum kosárérték"}
        </Text>
        <Text style={styles.metaSmall}>{formatExpiryDays(coupon.expiresAtIso)}</Text>
      </View>

      {/* Perforált kupon-jegy elválasztó félkör kivágásokkal */}
      <View style={styles.ticketDividerRow}>
        <View style={[styles.ticketCutout, styles.ticketCutoutLeft]} />
        <View style={styles.ticketDashLine} />
        <View style={[styles.ticketCutout, styles.ticketCutoutRight]} />
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.codeBox}
          activeOpacity={0.85}
          onPress={() => onCopyCode(coupon)}
        >
          <Text style={styles.codeLabel}>{coupon.code}</Text>
          <Text style={styles.copyHint}>{isCopied ? "MÁSOLVA ✓" : "MÁSOLÁS"}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.voteBtn, styles.saveBtn, isSaved && styles.saveBtnActive]}
          onPress={() => onToggleSave(coupon.id)}
        >
          <Text style={styles.voteText}>{isSaved ? "★ Mentve" : "☆ Ment"}</Text>
        </TouchableOpacity>
      </View>

      {Boolean(coupon.affiliateUrl) && (
        <TouchableOpacity
          style={styles.shopRedirectBtn}
          activeOpacity={0.85}
          onPress={() => openExternalTarget(coupon.affiliateUrl)}
        >
          <Text style={styles.shopRedirectText}>
            🌐 Beváltás: {coupon.storeName} hivatalos oldal megnyitása ↗
          </Text>
        </TouchableOpacity>
      )}

      <View style={styles.voteRow}>
        <Text style={styles.voteQuestion}>Működött?</Text>
        <View style={styles.voteBtns}>
          <TouchableOpacity style={styles.voteBtn} onPress={() => onVote(coupon.id, true)}>
            <Text style={styles.voteText}>👍 {coupon.worksCount}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.voteBtn} onPress={() => onVote(coupon.id, false)}>
            <Text style={styles.voteText}>👎 {coupon.failedCount}</Text>
          </TouchableOpacity>
          {onRedeem && (
            <TouchableOpacity activeOpacity={0.88} onPress={() => onRedeem(coupon)}>
              <LinearGradient
                colors={GTA6_THEME.gradients.hotDeal}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.redeemPill}
              >
                <Text style={styles.redeemText}>
                  Beváltottam ✓ (+{estSaving.toLocaleString("hu-HU")} Ft)
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: GTA6_THEME.radii.md,
    padding: 14,
    marginBottom: 14,
    overflow: "visible",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  storeMeta: {
    flex: 1,
    paddingRight: 8,
  },
  storeName: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 16,
    fontWeight: "900",
  },
  categoryText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
  },
  discountBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
  },
  discountText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "900",
  },
  title: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    marginBottom: 10,
  },
  verifyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
    gap: 8,
  },
  verifyPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  verifyText: {
    fontSize: 11,
    fontWeight: "900",
  },
  timeText: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 11,
  },
  trustBarTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: GTA6_THEME.colors.bgInset,
    overflow: "hidden",
    marginBottom: 8,
  },
  trustBarFill: {
    height: "100%",
    borderRadius: 999,
  },
  metaLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  metaSmall: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
  },
  ticketDividerRow: {
    position: "relative",
    height: 16,
    justifyContent: "center",
    marginBottom: 10,
    marginHorizontal: -14,
  },
  ticketDashLine: {
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255, 247, 250, 0.16)",
    marginHorizontal: 12,
  },
  ticketCutout: {
    position: "absolute",
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: GTA6_THEME.colors.bgMidnight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  ticketCutoutLeft: {
    left: -9,
  },
  ticketCutoutRight: {
    right: -9,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  codeBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: GTA6_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderStyle: "dashed",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  codeLabel: {
    color: GTA6_THEME.colors.gold,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1,
  },
  copyHint: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "900",
  },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  saveBtnActive: {
    borderColor: GTA6_THEME.colors.gold,
    backgroundColor: GTA6_THEME.colors.warningBg,
  },
  shopRedirectBtn: {
    marginTop: 8,
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: "center",
  },
  shopRedirectText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "800",
  },
  voteRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: GTA6_THEME.colors.borderSubtle,
  },
  voteQuestion: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 12,
  },
  voteBtns: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  voteBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  voteText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "700",
  },
  redeemPill: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  redeemText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "900",
  },
});
