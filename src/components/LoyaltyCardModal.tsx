import * as Brightness from "expo-brightness";
import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { hapticSelection, hapticWarning } from "../services/hapticsService";
import { resolveLoyaltyImageUri } from "../services/loyaltyImageStorage";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard } from "../types/coupon";
import { AppIcon } from "./AppIcon";
import { LiquidGlassView, PressableScale } from "./AppleUI";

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
    hapticSelection();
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

        {/* Felső lebegő Liquid Glass vezérlősáv */}
        <View style={styles.topBarWrap}>
          <LiquidGlassView variant="control" style={styles.topGlassBar}>
            <View style={styles.brandBlock}>
              <View
                style={[styles.brandDot, { backgroundColor: card.accentHex }]}
              />
              <View style={styles.brandTextCol}>
                <Text style={styles.brandTitle} numberOfLines={1}>
                  {card.brandName}
                </Text>
                {Boolean(card.note) ? (
                  <Text style={styles.brandNote} numberOfLines={1}>
                    {card.note}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.topActions}>
              {brightnessSupported ? (
                <PressableScale
                  onPress={handleToggleBrightness}
                  accessibilityLabel="Képernyőfényerő kapcsolása"
                  contentStyle={[
                    styles.iconPillBtn,
                    brightnessBoosted && styles.iconPillBtnActive,
                  ]}
                >
                  <AppIcon
                    name="brightness"
                    size={15}
                    color={
                      brightnessBoosted
                        ? "#09090F"
                        : KUPONGO_THEME.colors.textIvory
                    }
                  />
                  <Text
                    style={[
                      styles.iconPillText,
                      brightnessBoosted && styles.iconPillTextActive,
                    ]}
                  >
                    {brightnessBoosted ? "Max" : "Fényerő"}
                  </Text>
                </PressableScale>
              ) : null}

              <PressableScale
                haptic="light"
                onPress={handleClose}
                hitSlop={8}
                accessibilityLabel="Kártyanézet bezárása"
                contentStyle={styles.closeBtn}
              >
                <AppIcon
                  name="close"
                  size={19}
                  color={KUPONGO_THEME.colors.textIvory}
                />
              </PressableScale>
            </View>
          </LiquidGlassView>
        </View>

        {/* Pénztári nagy kontrasztú, változatlan eredeti kártyakép */}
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
              <View style={styles.legacyIconWrap}>
                <AppIcon
                  name="image"
                  size={28}
                  color={KUPONGO_THEME.colors.gold}
                />
              </View>
              <Text style={styles.legacyTitle}>
                Nincs még eredeti kártyakép feltöltve
              </Text>
              {card.cardNumber ? (
                <View style={styles.legacyNumberBox}>
                  <Text style={styles.legacyNumberLabel}>
                    KORÁBBAN MENTETT KÁRTYASZÁM
                  </Text>
                  <Text
                    style={[
                      styles.legacyNumberValue,
                      KUPONGO_THEME.typography.tabular,
                    ]}
                    selectable
                  >
                    {card.cardNumber}
                  </Text>
                </View>
              ) : null}
              <Text style={styles.legacyDesc}>
                A Kupongo soha nem generál hamis vonalkódot. Töltsd fel a kártya eredeti fotóját vagy képernyőképét a megbízható kasszai leolvasáshoz.
              </Text>
              {onReplaceCard ? (
                <PressableScale
                  haptic="light"
                  onPress={() => {
                    handleClose().then(() => onReplaceCard(card));
                  }}
                  contentStyle={styles.uploadNowBtn}
                >
                  <AppIcon name="image" size={17} color="#09090F" />
                  <Text style={styles.uploadNowBtnText}>
                    Eredeti kártyakép feltöltése
                  </Text>
                </PressableScale>
              ) : null}
            </View>
          )}
        </View>

        {/* Alsó műveletsor */}
        <View style={styles.footerBar}>
          <Text style={styles.scanTip}>
            {brightnessBoosted
              ? "Maximális fényerő aktív · bezáráskor visszaáll"
              : Platform.OS === "web"
                ? "Tipp: pénztárnál állítsd magasra a képernyő fényerejét."
                : "Tartsd a képernyőt a pénztári olvasó elé."}
          </Text>

          <View style={styles.actionRow}>
            {onReplaceCard ? (
              <PressableScale
                haptic="selection"
                onPress={() => {
                  handleClose().then(() => onReplaceCard(card));
                }}
                contentStyle={styles.secondaryBtn}
              >
                <AppIcon
                  name="edit"
                  size={15}
                  color={KUPONGO_THEME.colors.textIvory}
                />
                <Text style={styles.secondaryBtnText}>Csere</Text>
              </PressableScale>
            ) : null}

            {onDeleteCard ? (
              <PressableScale
                onPress={() => {
                  if (!confirmDelete) {
                    hapticWarning();
                    setConfirmDelete(true);
                    return;
                  }
                  const cardId = card.id;
                  hapticWarning();
                  handleClose().then(() => onDeleteCard(cardId));
                }}
                contentStyle={[
                  styles.secondaryBtn,
                  confirmDelete && styles.deleteConfirmBtn,
                ]}
              >
                <AppIcon
                  name="trash"
                  size={15}
                  color={
                    confirmDelete
                      ? KUPONGO_THEME.colors.hotPink
                      : KUPONGO_THEME.colors.textDusk
                  }
                />
                <Text
                  style={[
                    styles.secondaryBtnText,
                    confirmDelete && styles.deleteConfirmText,
                  ]}
                >
                  {confirmDelete ? "Törlés?" : "Törlés"}
                </Text>
              </PressableScale>
            ) : null}

            <PressableScale
              haptic="light"
              onPress={handleClose}
              style={styles.doneBtnWrap}
              contentStyle={styles.doneBtn}
            >
              <Text style={styles.doneBtnText}>Kész</Text>
            </PressableScale>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fullScreenRoot: {
    flex: 1,
    backgroundColor: "#000000",
  },
  topBarWrap: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  topGlassBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: KUPONGO_THEME.radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  brandBlock: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
  },
  brandDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    flexShrink: 0,
  },
  brandTextCol: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    ...KUPONGO_THEME.typography.sectionTitle,
    color: KUPONGO_THEME.colors.textIvory,
  },
  brandNote: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    marginTop: 1,
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  iconPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: KUPONGO_THEME.colors.neutralFill,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    borderRadius: KUPONGO_THEME.radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  iconPillBtnActive: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderColor: KUPONGO_THEME.colors.turquoise,
  },
  iconPillText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "600",
  },
  iconPillTextActive: {
    color: "#09090F",
    fontWeight: "700",
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: KUPONGO_THEME.colors.neutralFillStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  viewerStage: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  highContrastCanvas: {
    width: "100%",
    height: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 16,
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
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: 22,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  legacyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: KUPONGO_THEME.colors.warningBg,
    alignItems: "center",
    justifyContent: "center",
  },
  legacyTitle: {
    ...KUPONGO_THEME.typography.sectionTitle,
    color: KUPONGO_THEME.colors.textIvory,
    textAlign: "center",
  },
  legacyNumberBox: {
    backgroundColor: KUPONGO_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
    width: "100%",
  },
  legacyNumberLabel: {
    ...KUPONGO_THEME.typography.eyebrow,
    color: KUPONGO_THEME.colors.textMuted,
  },
  legacyNumberValue: {
    color: KUPONGO_THEME.colors.gold,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: 1.6,
    marginTop: 4,
  },
  legacyDesc: {
    ...KUPONGO_THEME.typography.subhead,
    color: KUPONGO_THEME.colors.textDusk,
    textAlign: "center",
    lineHeight: 19,
  },
  uploadNowBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingHorizontal: 18,
    paddingVertical: 12,
    marginTop: 4,
  },
  uploadNowBtnText: {
    color: "#09090F",
    fontSize: 14,
    fontWeight: "700",
  },
  footerBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 10,
  },
  scanTip: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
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
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  deleteConfirmBtn: {
    borderColor: KUPONGO_THEME.colors.borderPink,
    backgroundColor: KUPONGO_THEME.colors.dangerBg,
  },
  secondaryBtnText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "600",
  },
  deleteConfirmText: {
    color: KUPONGO_THEME.colors.hotPink,
  },
  doneBtnWrap: {
    flex: 1,
  },
  doneBtn: {
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  doneBtnText: {
    color: "#09090F",
    fontSize: 15,
    fontWeight: "700",
  },
});
