import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { isDemoLoyaltyCard } from "../services/appRedirectService";
import { GTA6_THEME } from "../theme/gta6Theme";
import { LoyaltyCard } from "../types/coupon";
import { BarcodeView } from "./BarcodeView";

interface LoyaltyCardModalProps {
  card: LoyaltyCard | null;
  onClose: () => void;
}

export const LoyaltyCardModal: React.FC<LoyaltyCardModalProps> = ({
  card,
  onClose,
}) => {
  if (!card) return null;
  const isDemo = isDemoLoyaltyCard(card);

  return (
    <Modal
      visible={Boolean(card)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { borderColor: card.accentHex }]}>
          <LinearGradient
            colors={[card.accentHex, "#231947", "#17132B"] as const}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.headerTop}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {isDemo ? "MINTA KÁRTYA (DEMO)" : "SAJÁT TÖRZSVÁSÁRLÓI KÁRTYÁD"}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose}>
                <Text style={styles.closeText}>Bezár ✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.brandName}>{card.brandName}</Text>
            <Text style={styles.cardNote}>{card.note}</Text>
          </LinearGradient>

          <View style={styles.body}>
            <Text style={styles.scanHint}>
              {isDemo
                ? "⚠️ Ez csak minta vonalkód. A Tárca fülön szkenneld vagy add hozzá a saját kártyád!"
                : "Tartsd a kassza vagy önkiszolgáló olvasó alá:"}
            </Text>
            <BarcodeView digits={card.cardNumber} height={74} />

            <TouchableOpacity style={styles.doneBtn} onPress={onClose}>
              <Text style={styles.doneBtnText}>Kész, bezárás</Text>
            </TouchableOpacity>
          </View>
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
    padding: 18,
  },
  sheet: {
    backgroundColor: GTA6_THEME.colors.bgMidnight,
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
  },
  header: {
    padding: 18,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  badge: {
    backgroundColor: "rgba(13, 11, 26, 0.78)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  closeText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "800",
  },
  brandName: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 24,
    fontWeight: "900",
  },
  cardNote: {
    color: "rgba(255, 247, 250, 0.88)",
    fontSize: 12,
    marginTop: 4,
  },
  body: {
    padding: 18,
    gap: 14,
  },
  scanHint: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    textAlign: "center",
    fontWeight: "700",
  },
  doneBtn: {
    backgroundColor: GTA6_THEME.colors.turquoise,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  doneBtnText: {
    color: "#090714",
    fontSize: 14,
    fontWeight: "900",
  },
});
