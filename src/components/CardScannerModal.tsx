import React, { useMemo, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  detectBrandFromBarcode,
  validateBarcodeDigits,
} from "../services/watchWalletService";
import { GTA6_THEME } from "../theme/gta6Theme";

interface CardScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScannedCard: (input: {
    brandName: string;
    cardNumber: string;
    accentHex?: string;
    note?: string;
  }) => void;
}

const DEMO_SCAN_CHIPS = [
  { label: "Rossmann+", digits: "5990001204882" },
  { label: "dm Active Beauty", digits: "5990004407781" },
  { label: "Tesco Clubcard", digits: "6340009911224" },
  { label: "Lidl Plus", digits: "2090112233445" },
  { label: "Decathlon", digits: "5990009905535" },
];

export const CardScannerModal: React.FC<CardScannerModalProps> = ({
  visible,
  onClose,
  onScannedCard,
}) => {
  const [digits, setDigits] = useState("");
  const [customBrand, setCustomBrand] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const detected = useMemo(() => detectBrandFromBarcode(digits), [digits]);
  const resolvedBrand = customBrand.trim() || detected?.brandName || "";
  const isValid = validateBarcodeDigits(digits);

  const handleSave = () => {
    const cleanDigits = digits.replace(/\s+/g, "");
    if (!validateBarcodeDigits(cleanDigits)) {
      setErrorMsg("Adj meg legalább 6 karakteres szám- vagy vonalkódot!");
      return;
    }
    if (!resolvedBrand) {
      setErrorMsg("Írd be a bolt nevét (vagy válassz egy gyorsmintát felül)!");
      return;
    }
    onScannedCard({
      brandName: resolvedBrand,
      cardNumber: cleanDigits,
      accentHex: detected?.accentHex,
      note: detected?.defaultNote,
    });
    setDigits("");
    setCustomBrand("");
    setErrorMsg("");
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.topBar}>
            <Text style={styles.title}>💳 Törzsvásárlói Kártya Vonalkód</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeBtn}>Bezár ✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {/* Neon optikai kereső keret */}
            <View style={styles.viewfinder}>
              <View style={[styles.corner, styles.tl]} />
              <View style={[styles.corner, styles.tr]} />
              <View style={[styles.corner, styles.bl]} />
              <View style={[styles.corner, styles.br]} />
              <View style={styles.laserLine} />
              <Text style={styles.vfTitle}>
                {detected
                  ? `FELISMEREVE: ${detected.brandName}`
                  : "ADD MEG A KÁRTYA VONALKÓDSZÁMÁT"}
              </Text>
              <Text style={styles.vfSub}>
                Írd be a kártya alatti számsort — az EAN-13 / Code-128 pénztári vonalkód azonnal elkészül!
              </Text>
            </View>

            <Text style={styles.label}>Gyors márka-kitöltés</Text>
            <View style={styles.chipRow}>
              {DEMO_SCAN_CHIPS.map((c) => (
                <TouchableOpacity
                  key={c.label}
                  style={styles.demoChip}
                  onPress={() => {
                    setDigits(c.digits);
                    setCustomBrand("");
                    setErrorMsg("");
                  }}
                >
                  <Text style={styles.demoChipText}>{c.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Vonalkód száma (kézi vagy beolvasott)</Text>
            <TextInput
              value={digits}
              onChangeText={(t) => {
                setDigits(t);
                setErrorMsg("");
              }}
              placeholder="pl. 5990004407781"
              placeholderTextColor={GTA6_THEME.colors.textMuted}
              style={styles.input}
            />

            <Text style={styles.label}>
              Kártya / üzlet neve {detected ? `(felismerve: ${detected.brandName})` : ""}
            </Text>
            <TextInput
              value={customBrand}
              onChangeText={setCustomBrand}
              placeholder={detected ? detected.brandName : "pl. SuperShop, Rossmann+, dm"}
              placeholderTextColor={GTA6_THEME.colors.textMuted}
              style={styles.input}
            />

            {Boolean(errorMsg) && <Text style={styles.errText}>{errorMsg}</Text>}

            <TouchableOpacity
              style={[styles.saveBtn, !isValid && { opacity: 0.7 }]}
              onPress={handleSave}
            >
              <Text style={styles.saveBtnText}>✓ Mentés a Kártyatárcába</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(9, 7, 20, 0.88)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: GTA6_THEME.colors.bgMidnight,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 2,
    borderColor: GTA6_THEME.colors.turquoise,
    maxHeight: "88%",
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: GTA6_THEME.colors.borderSubtle,
  },
  title: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 17,
    fontWeight: "900",
  },
  closeBtn: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 14,
    fontWeight: "800",
  },
  body: {
    padding: 16,
    gap: 10,
  },
  viewfinder: {
    backgroundColor: "#090714",
    borderRadius: 16,
    height: 150,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    position: "relative",
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
  },
  corner: {
    position: "absolute",
    width: 20,
    height: 20,
    borderColor: GTA6_THEME.colors.turquoise,
  },
  tl: { top: 12, left: 12, borderTopWidth: 3, borderLeftWidth: 3 },
  tr: { top: 12, right: 12, borderTopWidth: 3, borderRightWidth: 3 },
  bl: { bottom: 12, left: 12, borderBottomWidth: 3, borderLeftWidth: 3 },
  br: { bottom: 12, right: 12, borderBottomWidth: 3, borderRightWidth: 3 },
  laserLine: {
    position: "absolute",
    left: 24,
    right: 24,
    height: 2,
    backgroundColor: GTA6_THEME.colors.hotPink,
    opacity: 0.85,
  },
  vfTitle: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 6,
  },
  vfSub: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 16,
  },
  label: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  demoChip: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  demoChipText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "800",
  },
  input: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: GTA6_THEME.colors.textIvory,
    fontSize: 13,
  },
  errText: {
    color: GTA6_THEME.colors.hotPink,
    fontSize: 12,
    fontWeight: "700",
  },
  saveBtn: {
    backgroundColor: GTA6_THEME.colors.turquoise,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 6,
  },
  saveBtnText: {
    color: "#090714",
    fontSize: 14,
    fontWeight: "900",
  },
});
