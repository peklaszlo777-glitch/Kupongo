import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import React, { useState } from "react";
import {
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  getWebBrowserPosition,
  setupWatchNotificationCategories,
  WebPositionResult,
} from "../services/geofenceService";
import { hapticSuccess } from "../services/hapticsService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { AppIcon } from "./AppIcon";
import { AppleSheet, PressableScale } from "./AppleUI";

const PRIVACY_POLICY_URL =
  "https://peklaszlo777-glitch.github.io/Kupongo/privacy.html";

interface PermissionOnboardingModalProps {
  visible: boolean;
  onComplete: (perms: {
    foreground: boolean;
    background: boolean;
    notifications: boolean;
    initialCoords?: WebPositionResult;
  }) => void;
  onSkipDemo: () => void;
}

export const PermissionOnboardingModal: React.FC<
  PermissionOnboardingModalProps
> = ({ visible, onComplete, onSkipDemo }) => {
  const [fgOk, setFgOk] = useState(false);
  const [bgOk, setBgOk] = useState(false);
  const [notifOk, setNotifOk] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const isWeb = Platform.OS === "web";

  const handleOpenPrivacy = () => {
    Linking.openURL(PRIVACY_POLICY_URL).catch(() => {});
  };

  const handleWebStartLiveGps = async () => {
    setBusy(true);
    setStatusMsg("Valódi GPS koordináta lekérése...");
    try {
      const coords = await getWebBrowserPosition();
      setFgOk(true);
      hapticSuccess();
      setStatusMsg(
        `GPS megvan (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
      );
      onComplete({
        foreground: true,
        background: false,
        notifications: false,
        initialCoords: coords,
      });
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : "Engedélyezd a helymeghatározást a böngészőben, majd próbáld újra."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStep1Foreground = async () => {
    if (isWeb) {
      await handleWebStartLiveGps();
      return;
    }
    setBusy(true);
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      const granted = fg.status === "granted";
      setFgOk(granted);
      if (granted) hapticSuccess();
      setStatusMsg(
        granted
          ? "1/3 Előtér helymeghatározás engedélyezve"
          : "A helymeghatározás szükséges a közeli üzletek listázásához."
      );
    } catch {
      setStatusMsg("Kézi helyszínválasztóval is használhatod az alkalmazást.");
    } finally {
      setBusy(false);
    }
  };

  const handleStep2Background = async () => {
    setBusy(true);
    try {
      if (!fgOk) {
        const fg = await Location.requestForegroundPermissionsAsync();
        if (fg.status !== "granted") {
          setStatusMsg(
            "Előbb az 1. lépésben engedélyezd a helymeghatározást."
          );
          setBusy(false);
          return;
        }
        setFgOk(true);
      }
      const bg = await Location.requestBackgroundPermissionsAsync();
      const granted = bg.status === "granted";
      setBgOk(granted);
      if (granted) hapticSuccess();
      setStatusMsg(
        granted
          ? "2/3 Háttér-radar (18 közeli boltzóna) aktív"
          : "A zsebben lévő jelzéshez válaszd az „Engedélyezés mindig” opciót a rendszerablakban."
      );
    } catch {
      setStatusMsg(
        "A háttér-helymeghatározás a telefon beállításaiban is módosítható."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStep3Notifications = async () => {
    setBusy(true);
    try {
      let hasFg = fgOk;
      if (!hasFg) {
        try {
          const fg = await Location.requestForegroundPermissionsAsync();
          hasFg = fg.status === "granted";
          setFgOk(hasFg);
        } catch {
          hasFg = false;
        }
      }
      const n = await Notifications.requestPermissionsAsync();
      const granted = n.status === "granted";
      setNotifOk(granted);
      await setupWatchNotificationCategories();
      if (granted) hapticSuccess();
      setStatusMsg(
        granted
          ? "3/3 Telefon és okosóra értesítések aktiválva"
          : "Értesítések nélkül csak az app megnyitásával látod a kuponokat."
      );
      onComplete({
        foreground: hasFg,
        background: bgOk,
        notifications: granted,
      });
    } catch {
      onComplete({ foreground: fgOk, background: bgOk, notifications: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppleSheet visible={visible} onClose={onSkipDemo} maxHeightPct="90%">
      <View style={styles.header}>
        <View style={styles.headerBadge}>
          <AppIcon
            name="location"
            size={18}
            color={KUPONGO_THEME.colors.turquoise}
          />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>
            {isWeb ? "VALÓDI BÖNGÉSZŐS GPS" : "HELYALAPÚ KUPONRADAR"}
          </Text>
          <Text style={styles.title}>
            {isWeb ? "Közeli üzletek élő GPS-szel" : "Radar és értesítések"}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>
          {isWeb
            ? "A Kupongo megmutatja, milyen kedvezményed és hűségkártyád hasznos ott, ahol éppen vásárolsz."
            : "Állítsd be a közeli üzletkeresést és a kártya-előkészítő értesítéseket telefonra és okosórára."}
        </Text>

        {!isWeb ? (
          <View style={styles.disclosureBox}>
            <View style={styles.disclosureHeader}>
              <AppIcon
                name="shield"
                size={15}
                color={KUPONGO_THEME.colors.turquoise}
              />
              <Text style={styles.disclosureTitle}>
                Kiemelt adatkezelési tájékoztató (Helyadatok)
              </Text>
            </View>
            <Text style={styles.disclosureText}>
              A Kupongo hozzáfér a helyadataidhoz, és az alábbi funkciókhoz{" "}
              <Text style={styles.disclosureBold}>
                a háttérben akkor is használja a tartózkodási helyedet, amikor az alkalmazás be van zárva vagy nincs használatban
              </Text>
              :{"\n"}• közeli magyarországi üzletek és plázák azonosítása,{"\n"}• automatikus kupon- és törzsvásárlói figyelmeztetés küldése boltzónába lépéskor (telefonon és Wear OS okosórán).{"\n"}A helyadatokat nem adjuk el, és hirdetési célra nem használjuk.
            </Text>
            <PressableScale
              haptic="selection"
              onPress={handleOpenPrivacy}
              contentStyle={styles.privacyLinkBtn}
            >
              <AppIcon
                name="lock"
                size={13}
                color={KUPONGO_THEME.colors.turquoise}
              />
              <Text style={styles.privacyLinkText}>
                Adatvédelmi tájékoztató megnyitása
              </Text>
              <AppIcon
                name="external"
                size={13}
                color={KUPONGO_THEME.colors.turquoise}
              />
            </PressableScale>
          </View>
        ) : null}

        {isWeb ? (
          <View style={[styles.stepCard, fgOk && styles.stepCardDone]}>
            <View style={styles.stepTop}>
              <Text style={styles.stepNum}>VALÓDI POZÍCIÓ</Text>
              <Text style={styles.stepStatus}>
                {fgOk ? "Aktív" : "Böngésző GPS"}
              </Text>
            </View>
            <Text style={styles.stepTitle}>
              Környező valódi üzletek betöltése
            </Text>
            <Text style={styles.stepDesc}>
              Egy koppintással engedélyezd a helyadatokat, és máris látod a körülötted lévő üzleteket és kuponjaikat.
            </Text>
            <PressableScale
              disabled={busy}
              haptic="light"
              onPress={handleWebStartLiveGps}
              contentStyle={styles.primaryBtn}
            >
              <AppIcon name="navigate" size={16} color="#09090F" />
              <Text style={styles.primaryBtnText}>
                {busy ? "GPS lekérése…" : "Valódi GPS indítása"}
              </Text>
            </PressableScale>
          </View>
        ) : (
          <>
            <View style={[styles.stepCard, fgOk && styles.stepCardDone]}>
              <View style={styles.stepTop}>
                <Text style={styles.stepNum}>1. LÉPÉS</Text>
                <Text style={styles.stepStatus}>
                  {fgOk ? "Engedélyezve" : "Előtér hely"}
                </Text>
              </View>
              <Text style={styles.stepTitle}>Közeli üzletek felderítése</Text>
              <Text style={styles.stepDesc}>
                A helyadataidat ahhoz használjuk, hogy megtaláljuk a hozzád legközelebbi üzleteket és plázákat.
              </Text>
              <PressableScale
                disabled={busy}
                haptic="light"
                onPress={handleStep1Foreground}
                contentStyle={[styles.stepBtn, fgOk && styles.stepBtnDone]}
              >
                {fgOk ? (
                  <AppIcon
                    name="check"
                    size={15}
                    color={KUPONGO_THEME.colors.turquoise}
                  />
                ) : null}
                <Text
                  style={[
                    styles.stepBtnText,
                    fgOk && styles.stepBtnTextDone,
                  ]}
                >
                  {fgOk ? "1/3 Rendben" : "Használat közben engedélyezem"}
                </Text>
              </PressableScale>
            </View>

            <View style={[styles.stepCard, bgOk && styles.stepCardDone]}>
              <View style={styles.stepTop}>
                <Text style={styles.stepNum}>2. LÉPÉS · OPCIONÁLIS</Text>
                <Text style={styles.stepStatus}>
                  {bgOk ? "Engedélyezve" : "Háttér-helyadatok"}
                </Text>
              </View>
              <Text style={styles.stepTitle}>
                Érkezési jelzés zárt alkalmazásnál is
              </Text>
              <Text style={styles.stepDesc}>
                Ha engedélyezed a háttérben történő helyhozzáférést („Mindig”), az app zárt állapotban is figyelheti a közeli üzletzónákat.
              </Text>
              <PressableScale
                disabled={busy}
                haptic="light"
                onPress={handleStep2Background}
                contentStyle={[styles.stepBtn, bgOk && styles.stepBtnDone]}
              >
                {bgOk ? (
                  <AppIcon
                    name="check"
                    size={15}
                    color={KUPONGO_THEME.colors.turquoise}
                  />
                ) : null}
                <Text
                  style={[
                    styles.stepBtnText,
                    bgOk && styles.stepBtnTextDone,
                  ]}
                >
                  {bgOk ? "2/3 Háttér aktív" : "Háttér-radar engedélyezése"}
                </Text>
              </PressableScale>
            </View>

            <View style={[styles.stepCard, notifOk && styles.stepCardDone]}>
              <View style={styles.stepTop}>
                <Text style={styles.stepNum}>3. LÉPÉS</Text>
                <Text style={styles.stepStatus}>
                  {notifOk ? "Aktív" : "Telefon és óra"}
                </Text>
              </View>
              <Text style={styles.stepTitle}>
                Értesítések telefonon és okosórán
              </Text>
              <Text style={styles.stepDesc}>
                Üzletbe érkezéskor előkészíti a kedvezményt és a megfelelő hűségkártyát a csuklódon is.
              </Text>
              <PressableScale
                disabled={busy}
                haptic="light"
                onPress={handleStep3Notifications}
                contentStyle={styles.primaryBtn}
              >
                <AppIcon name="bell" size={16} color="#09090F" />
                <Text style={styles.primaryBtnText}>
                  Értesítések bekapcsolása és indítás
                </Text>
              </PressableScale>
            </View>
          </>
        )}

        {Boolean(statusMsg) ? (
          <Text style={styles.statusFeedback}>{statusMsg}</Text>
        ) : null}

        <PressableScale
          haptic="selection"
          onPress={() => {
            if (fgOk) {
              onComplete({
                foreground: true,
                background: bgOk,
                notifications: notifOk,
              });
            } else {
              onSkipDemo();
            }
          }}
          contentStyle={styles.skipBtn}
        >
          <Text style={styles.skipText}>
            {fgOk
              ? "Tovább az élő Radarhoz"
              : "Kihagyás — böngészés GPS nélkül"}
          </Text>
        </PressableScale>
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
    borderBottomWidth: 1,
    borderBottomColor: KUPONGO_THEME.colors.borderSubtle,
  },
  headerBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    ...KUPONGO_THEME.typography.eyebrow,
    color: KUPONGO_THEME.colors.turquoise,
  },
  title: {
    ...KUPONGO_THEME.typography.title2,
    color: KUPONGO_THEME.colors.textIvory,
    marginTop: 2,
  },
  body: {
    padding: 18,
    paddingBottom: 28,
    gap: 12,
  },
  subtitle: {
    ...KUPONGO_THEME.typography.subhead,
    color: KUPONGO_THEME.colors.textDusk,
    lineHeight: 19,
  },
  disclosureBox: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
    borderRadius: KUPONGO_THEME.radii.lg,
    padding: 14,
    gap: 8,
  },
  disclosureHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  disclosureTitle: {
    ...KUPONGO_THEME.typography.subhead,
    color: KUPONGO_THEME.colors.turquoise,
    fontWeight: "700",
    flex: 1,
  },
  disclosureText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    lineHeight: 18,
  },
  disclosureBold: {
    fontWeight: "700",
    color: KUPONGO_THEME.colors.textIvory,
  },
  privacyLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  privacyLinkText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
    fontWeight: "600",
  },
  stepCard: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.lg,
    padding: 14,
    gap: 7,
  },
  stepCardDone: {
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
  },
  stepTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  stepNum: {
    ...KUPONGO_THEME.typography.eyebrow,
    color: KUPONGO_THEME.colors.gold,
  },
  stepStatus: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
    fontWeight: "600",
  },
  stepTitle: {
    ...KUPONGO_THEME.typography.cardTitle,
    color: KUPONGO_THEME.colors.textIvory,
  },
  stepDesc: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    lineHeight: 18,
  },
  stepBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 11,
    marginTop: 4,
  },
  stepBtnDone: {
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
    backgroundColor: KUPONGO_THEME.colors.successBg,
  },
  stepBtnText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "600",
  },
  stepBtnTextDone: {
    color: KUPONGO_THEME.colors.turquoise,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 13,
    marginTop: 4,
  },
  primaryBtnText: {
    color: "#09090F",
    fontSize: 14,
    fontWeight: "700",
  },
  statusFeedback: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
    fontWeight: "600",
    textAlign: "center",
  },
  skipBtn: {
    paddingVertical: 10,
    alignItems: "center",
  },
  skipText: {
    ...KUPONGO_THEME.typography.subhead,
    color: KUPONGO_THEME.colors.textMuted,
    fontWeight: "600",
  },
});
