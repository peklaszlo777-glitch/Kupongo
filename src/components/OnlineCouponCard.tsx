import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import {
  computeTrustScore,
  formatExpiryDays,
  formatRelativeMinutes,
} from "../services/couponService";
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

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.storeMeta}>
          <Text style={styles.storeName}>{coupon.storeName}</Text>
          <Text style={styles.categoryText}>{coupon.category}</Text>
        </View>
        <View style={styles.discountBadge}>
          <Text style={styles.discountText}>{coupon.discountLabel}</Text>
        </View>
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
          <Text
            style={[
              styles.verifyText,
              {
                color: isExpired
                  ? GTA6_THEME.colors.hotPink
                  : isWarning
                  ? GTA6_THEME.colors.gold
                  : GTA6_THEME.colors.turquoise,
              },
            ]}
          >
            {isExpired
              ? "LEJÁRT"
              : isWarning
              ? `FIGYELEM · ${trust}% működik`
              : `✓ ELLENŐRIZVE · ${trust}%`}
          </Text>
        </View>
        <Text style={styles.timeText}>{formatRelativeMinutes(coupon.verifiedAtIso)}</Text>
      </View>

      <View style={styles.metaLine}>
        <Text style={styles.metaSmall}>
          {coupon.minSpendHuf > 0
            ? `Min. kosár: ${coupon.minSpendHuf.toLocaleString("hu-HU")} Ft`
            : "Nincs minimum kosárérték"}
        </Text>
        <Text style={styles.metaSmall}>{formatExpiryDays(coupon.expiresAtIso)}</Text>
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
            <TouchableOpacity
              style={styles.redeemPill}
              onPress={() => onRedeem(coupon)}
            >
              <Text style={styles.redeemText}>
                Beváltottam ✓ (+{estSaving.toLocaleString("hu-HU")} Ft)
              </Text>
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
    marginBottom: 12,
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
    fontWeight: "800",
  },
  categoryText: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
  },
  discountBadge: {
    backgroundColor: GTA6_THEME.colors.hotPink,
    paddingHorizontal: 10,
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
    marginBottom: 8,
    gap: 8,
  },
  verifyPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  verifyText: {
    fontSize: 11,
    fontWeight: "800",
  },
  timeText: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 11,
  },
  metaLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  metaSmall: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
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
    borderWidth: 1.5,
    borderColor: GTA6_THEME.colors.turquoise,
    borderStyle: "dashed",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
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
    fontWeight: "800",
  },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  saveBtnActive: {
    borderColor: GTA6_THEME.colors.gold,
    backgroundColor: GTA6_THEME.colors.warningBg,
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
    backgroundColor: "rgba(255, 46, 136, 0.22)",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.hotPink,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  redeemText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 11,
    fontWeight: "800",
  },
});
