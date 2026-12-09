import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { GTA6_THEME } from "../theme/gta6Theme";
import { GeofenceAlertEvent } from "../types/coupon";

interface GeofenceBannerProps {
  alert: GeofenceAlertEvent | null;
  onPress: () => void;
  onDismiss: () => void;
}

export const GeofenceBanner: React.FC<GeofenceBannerProps> = ({
  alert,
  onPress,
  onDismiss,
}) => {
  if (!alert) return null;

  const colors = alert.hasCoupons
    ? GTA6_THEME.gradients.hotDeal
    : GTA6_THEME.gradients.noCoupon;

  return (
    <TouchableOpacity activeOpacity={0.92} onPress={onPress} style={styles.wrapper}>
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.banner,
          alert.hasCoupons ? GTA6_THEME.shadows.glowPink : GTA6_THEME.shadows.glowGold,
          {
            borderColor: alert.hasCoupons
              ? GTA6_THEME.colors.turquoise
              : GTA6_THEME.colors.gold,
          },
        ]}
      >
        <View style={styles.topRow}>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: alert.hasCoupons
                  ? GTA6_THEME.colors.turquoise
                  : GTA6_THEME.colors.gold,
              },
            ]}
          >
            <Text style={styles.badgeText}>
              {alert.hasCoupons ? "KUPON ÉSZLELVE" : "NINCS AKTÍV KUPON"}
            </Text>
          </View>
          <TouchableOpacity onPress={onDismiss} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.headline}>{alert.headline}</Text>
        <Text style={styles.subline} numberOfLines={2}>
          {alert.subline}
        </Text>
      </LinearGradient>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 14,
    marginTop: 8,
    marginBottom: 4,
  },
  banner: {
    borderRadius: GTA6_THEME.radii.md,
    borderWidth: 1.5,
    padding: 12,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    color: "#090714",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  closeText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "700",
  },
  headline: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "800",
  },
  subline: {
    color: "rgba(255, 247, 250, 0.9)",
    fontSize: 12,
    marginTop: 2,
  },
});
