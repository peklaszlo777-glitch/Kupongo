import * as Brightness from "expo-brightness";
import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { resolveLoyaltyImageUri } from "../services/loyaltyImageStorage";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard } from "../types/coupon";
import { AppIcon } from "./AppIcon";

interface LoyaltyCardModalProps {
  card: LoyaltyCard | null;
  /**
   * True only when opened from an explicit user interaction (notification tap or card tap).
   * Brightness is never altered automatically in the background.
   */
  boostBrightnessOnOpen?: boolean;
  onClose: () => void;
  onReplaceCard?: (card: LoyaltyCard) => void;
  onDeleteCard?: (cardId: string) => void;
}

export const LoyaltyCardModal: React.FC<LoyaltyCardModalProps> = ({
  card,
  boostBrightnessOnOpen = false,
  onClose,
  onReplaceCard,
  onDeleteCard,
}) => {
  const [resolvedUri, setResolvedUri] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [brightnessBoosted, setBrightnessBoosted] = useState(false);
  const [brightnessSupported, setBrightnessSupported] = useState(false);

  const previousBrightnessRef = useRef<number | null>(null);
  const wasUsingSystemBrightnessRef = useRef<boolean | null>(null);
  const didChangeBrightnessRef = useRef(false);

  useEffect(() => {
    setConfirmDelete(false);
    if (!card?.imageUri) {
      setResolvedUri(null);
      return;
    }
    let cancelled = false;
    resolveLoyaltyImageUri(card.imageUri).then((uri) => {
      if (!cancelled) setResolvedUri(uri);
    });
    return () => {
      cancelled = true;
    };
  }, [card]);

  const restorePreviousBrightness = async () => {
    if (!didChangeBrightnessRef.current || Platform.OS === "web") {
      return;
    }
    didChangeBrightnessRef.current = false;
    try {
      if (Platform.OS === "android") {
        if (wasUsingSystemBrightnessRef.current !== false) {
          await Brightness.restoreSystemBrightnessAsync();
        } else if (previousBrightnessRef.current !== null) {
          await Brightness.setBrightnessAsync(previousBrightnessRef.current);
        }
      } else if (previousBrightnessRef.current !== null) {
        await Brightness.setBrightnessAsync(previousBrightnessRef.current);
      }
    } catch {
      // Ignore brightness restoration failure on unsupported devices
    } finally {
      previousBrightnessRef.current = null;
      wasUsingSystemBrightnessRef.current = null;
      setBrightnessBoosted(false);
    }
  };

  const applyMaxBrightness = async () => {
    if (Platform.OS === "web") {
      setBrightnessSupported(false);
      return;
    }
    try {
      const available = await Brightness.isAvailableAsync();
      setBrightnessSupported(available);
      if (!available) return;

      if (!didChangeBrightnessRef.current) {
        if (Platform.OS === "android") {
          try {
            wasUsingSystemBrightnessRef.current =
              await Brightness.isUsingSystemBrightnessAsync();
          } catch {
            wasUsingSystemBrightnessRef.current = null;
          }
        }
        previousBrightnessRef.current = await Brightness.getBrightnessAsync();
      }

      await Brightness.setBrightnessAsync(1);
      didChangeBrightnessRef.current = true;
      setBrightnessBoosted(true);
    } catch {
      setBrightnessBoosted(false);
    }
  };

  useEffect(() => {
    if (!card) return;
    let active = true;

    (async () => {
      if (Platform.OS === "web") {
        setBrightnessSupported(false);
        setBrightnessBoosted(false);
        return;
      }
      const available = await Brightness.isAvailableAsync().catch(() => false);
      if (!active) return;
      setBrightnessSupported(available);
      if (available && boostBrightnessOnOpen) {
        await applyMaxBrightness();
      }
    })();

    return () => {
      active = false;
      restorePreviousBrightness();
    };
  }, [card?.id, boostBrightnessOnOpen]);

  const handleClose = async () => {
    await restorePreviousBrightness();
    onClose();
  };

  const handleToggleBrightness = async () => {
    if (brightnessBoosted) {
      await restorePreviousBrightness();
    } else {
      await applyMaxBrightness();
    }
  };

  if (!card) return null;

  return (
    <Modal
      visible={Boolean(card)}
      animationType="fade"
      presentationStyle="fullScreen"
      transparent={false}
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.fullScreenRoot} edges={["top", "bottom"]}>
        <RNStatusBar barStyle="light-content" />

        {/* Felső minimalista vezérlősáv */}
        <View style={styles.topBar}>
          <View style={styles.brandBlock}>
            <View style={[styles.brandDot, { backgroundColor: card.accentHex }]} />
            <View style={styles.brandTextCol}>
              <Text style={styles.brandTitle} numberOfLines={1}>
                {card.brandName}
              </Text>
              {Boolean(card.note) && (
                <Text style={styles.brandNote} numberOfLines={1}>
                  {card.note}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.topActions}>
            {brightnessSupported && (
              <TouchableOpacity
                style={[
                  styles.iconPillBtn,
                  brightnessBoosted && styles.iconPillBtnActive,
                ]}
                activeOpacity={0.85}
                onPress={handleToggleBrightness}
              >
                <AppIcon
                  name="brightness"
                  size={16}
                  color={
                    brightnessBoosted ? "#090714" : KUPONGO_THEME.colors.textIvory
                  }
                />
                <Text
                  style={[
                    styles.iconPillText,
                    brightnessBoosted && { color: "#090714" },
                  ]}
                >
                  {brightnessBoosted ? "Max" : "Fényerő"}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.closeBtn}
              activeOpacity={0.85}
              onPress={handleClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <AppIcon name="close" size={22} color={KUPONGO_THEME.colors.textIvory} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Pénztári nagy kontrasztú kártyanézet */}
        <View style={styles.viewerStage}>
          {resolvedUri ? (
            <View style={styles.highContrastCanvas}>
              <Image
                source={{ uri: resolvedUri }}
                style={styles.originalCardImage}
                resizeMode="contain"
              />
            </View>
          ) : (
            <View style={styles.legacyFallbackBox}>
              <AppIcon name="image" size={34} color={KUPONGO_THEME.colors.gold} />
              <Text style={styles.legacyTitle}>Még nincs eredeti kártyakép feltöltve</Text>
              {card.cardNumber ? (
                <View style={styles.legacyNumberBox}>
                  <Text style={styles.legacyNumberLabel}>KORÁBBAN MENTETT KÁRTYASZÁM</Text>
                  <Text style={styles.legacyNumberValue} selectable>
                    {card.cardNumber}
                  </Text>
                </View>
              ) : null}
              <Text style={styles.legacyDesc}>
                A Kupongo már nem generál szintetikus vonalkódot. Töltsd fel a kártya eredeti fotóját vagy képernyőképét a biztos pénztári leolvasáshoz!
              </Text>
              {onReplaceCard && (
                <TouchableOpacity
                  style={styles.uploadNowBtn}
                  activeOpacity={0.88}
                  onPress={() => {
                    handleClose().then(() => onReplaceCard(card));
                  }}
                >
                  <AppIcon name="image" size={18} color="#090714" />
                  <Text style={styles.uploadNowBtnText}>
                    Eredeti kártyakép feltöltése
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* Alsó műveletsor */}
        <View style={styles.footerBar}>
          <Text style={styles.scanTip}>
            {brightnessBoosted
              ? "Maximális képernyőfényerő aktív — bezáráskor automatikusan visszaáll."
              : Platform.OS === "web"
              ? "Tipp: pénztárnál állítsd magasra a telefon fényerejét a biztos leolvasáshoz."
              : "Tartsd a telefon képernyőjét a kasszaolvasó elé."}
          </Text>

          <View style={styles.actionRow}>
            {onReplaceCard && (
              <TouchableOpacity
                style={styles.secondaryBtn}
                activeOpacity={0.86}
                onPress={() => {
                  handleClose().then(() => onReplaceCard(card));
                }}
              >
                <AppIcon name="edit" size={16} color={KUPONGO_THEME.colors.textIvory} />
                <Text style={styles.secondaryBtnText}>Csere</Text>
              </TouchableOpacity>
            )}

            {onDeleteCard && (
              <TouchableOpacity
                style={[
                  styles.secondaryBtn,
                  confirmDelete && styles.deleteConfirmBtn,
                ]}
                activeOpacity={0.86}
                onPress={() => {
                  if (!confirmDelete) {
                    setConfirmDelete(true);
                    return;
                  }
                  const cardId = card.id;
                  handleClose().then(() => onDeleteCard(cardId));
                }}
              >
                <AppIcon
                  name="trash"
                  size={16}
                  color={confirmDelete ? "#FF89B0" : KUPONGO_THEME.colors.textDusk}
                />
                <Text
                  style={[
                    styles.secondaryBtnText,
                    confirmDelete && { color: "#FF89B0" },
                  ]}
                >
                  {confirmDelete ? "Törlés megerősítése" : "Törlés"}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.doneBtn}
              activeOpacity={0.88}
              onPress={handleClose}
            >
              <Text style={styles.doneBtnText}>Bezárás</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fullScreenRoot: {
    flex: 1,
    backgroundColor: "#06050B",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: KUPONGO_THEME.colors.borderSubtle,
    gap: 12,
  },
  brandBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
  },
  brandDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  brandTextCol: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 18,
    fontWeight: "800",
  },
  brandNote: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    marginTop: 1,
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  iconPillBtnActive: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderColor: KUPONGO_THEME.colors.turquoise,
  },
  iconPillText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "700",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  viewerStage: {
    flex: 1,
    padding: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  highContrastCanvas: {
    width: "100%",
    height: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  originalCardImage: {
    width: "100%",
    height: "100%",
  },
  legacyFallbackBox: {
    width: "100%",
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderGold,
    borderRadius: 18,
    padding: 22,
    alignItems: "center",
    gap: 12,
  },
  legacyTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  legacyNumberBox: {
    backgroundColor: KUPONGO_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: "center",
    width: "100%",
  },
  legacyNumberLabel: {
    color: KUPONGO_THEME.colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.7,
  },
  legacyNumberValue: {
    color: KUPONGO_THEME.colors.gold,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 4,
  },
  legacyDesc: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  uploadNowBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 4,
  },
  uploadNowBtnText: {
    color: "#090714",
    fontSize: 13,
    fontWeight: "800",
  },
  footerBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
    gap: 10,
  },
  scanTip: {
    color: KUPONGO_THEME.colors.textMuted,
    fontSize: 12,
    textAlign: "center",
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  deleteConfirmBtn: {
    borderColor: KUPONGO_THEME.colors.hotPink,
    backgroundColor: KUPONGO_THEME.colors.dangerBg,
  },
  secondaryBtnText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "700",
  },
  doneBtn: {
    flex: 1,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  doneBtnText: {
    color: "#090714",
    fontSize: 14,
    fontWeight: "800",
  },
});
