import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  getWebBrowserPosition,
  setupWatchNotificationCategories,
  WebPositionResult,
} from "../services/geofenceService";
import { GTA6_THEME } from "../theme/gta6Theme";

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

  const handleWebStartLiveGps = async () => {
    setBusy(true);
    setStatusMsg("Valódi GPS koordináta lekérése...");
    try {
      const coords = await getWebBrowserPosition();
      setFgOk(true);
      setStatusMsg(
        `GPS megvan ✓ (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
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
          : "Engedélyezd a helymeghatározást a böngészőben, majd próbáld újra!"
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
      setStatusMsg(
        granted
          ? "1/3 Előtér GPS engedélyezve ✓ — most jöhet a háttér-radar!"
          : "A helymeghatározás engedélye szükséges a közeli boltokhoz."
      );
    } catch {
      setStatusMsg("Demo módban a szimulátorral is tesztelhetsz.");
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
          setStatusMsg("Előbb az 1. lépésben engedélyezd a helymeghatározást!");
          setBusy(false);
          return;
        }
        setFgOk(true);
      }
      const bg = await Location.requestBackgroundPermissionsAsync();
      const granted = bg.status === "granted";
      setBgOk(granted);
      setStatusMsg(
        granted
          ? "2/3 Háttér-radar (18 dinamikus zóna) bekapcsolva ✓"
          : "A zsebben lévő jelzéshez válaszd a „Mindig” opciót a rendszerablakban."
      );
    } catch {
      setStatusMsg("Expo Go-ban a háttér-geofencinghez EAS build szükséges.");
    } finally {
      setBusy(false);
    }
  };

  const handleStep3Notifications = async () => {
    setBusy(true);
    try {
      const n = await Notifications.requestPermissionsAsync();
      const granted = n.status === "granted";
      setNotifOk(granted);
      await setupWatchNotificationCategories();
      setStatusMsg(
        granted
          ? "3/3 Telefon + Okosóra riasztások aktiválva ✓"
          : "Értesítések nélkül csak az appban látod a kuponokat."
      );
      onComplete({
        foreground: fgOk,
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onSkipDemo}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <LinearGradient
            colors={GTA6_THEME.gradients.sunsetHeader}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <Text style={styles.chip}>
              {isWeb ? "VALÓDI BÖNGÉSZŐS GPS" : "APP STORE & PLAY KÉSZ VARÁZSLÓ"}
            </Text>
            <Text style={styles.title}>
              {isWeb ? "Valódi GPS & Közeli Boltok" : "Pláza-radar & Okosóra Aktiválás"}
            </Text>
            <Text style={styles.subtitle}>
              {isWeb
                ? "Kapcsold be a telefonod valós GPS-ét, és a Kupongo megkeresi a közeledben lévő igazi boltokat!"
                : "Az Apple és a Google szabályai szerint 3 gyors lépésben kapcsoljuk be a helyalapú kuponértesítéseket."}
            </Text>
          </LinearGradient>

          <ScrollView contentContainerStyle={styles.body}>
            {isWeb ? (
              <View style={[styles.stepCard, fgOk && styles.stepCardDone]}>
                <View style={styles.stepTop}>
                  <Text style={styles.stepNum}>VALÓDI POZÍCIÓ</Text>
                  <Text style={styles.stepStatus}>
                    {fgOk ? "AKTÍV ✓" : "Safari / Chrome GPS"}
                  </Text>
                </View>
                <Text style={styles.stepTitle}>
                  Környező igazi boltok betöltése bárhol
                </Text>
                <Text style={styles.stepDesc}>
                  1 koppintással engedélyezd a helyadatokat, és máris látod a körülötted lévő valódi üzleteket és kuponjaikat.
                </Text>
                <TouchableOpacity
                  disabled={busy}
                  style={styles.finalBtn}
                  onPress={handleWebStartLiveGps}
                >
                  <Text style={styles.finalBtnText}>
                    {busy ? "GPS lekérése..." : "📍 Valódi GPS indítása most"}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* 1. Lépés */}
                <View style={[styles.stepCard, fgOk && styles.stepCardDone]}>
                  <View style={styles.stepTop}>
                    <Text style={styles.stepNum}>1. LÉPÉS</Text>
                    <Text style={styles.stepStatus}>
                      {fgOk ? "ENGEDÉLYEZVE ✓" : "Előtér hely"}
                    </Text>
                  </View>
                  <Text style={styles.stepTitle}>Közeli magyar üzletek felderítése</Text>
                  <Text style={styles.stepDesc}>
                    Csak ahhoz kell, hogy a radarod megmutassa a hozzád legközelebbi plázát és valós boltokat.
                  </Text>
                  <TouchableOpacity
                    disabled={busy}
                    style={[styles.stepBtn, fgOk && styles.stepBtnDone]}
                    onPress={handleStep1Foreground}
                  >
                    <Text style={styles.stepBtnText}>
                      {fgOk ? "1/3 Rendben ✓" : "Használat közben engedélyezem"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* 2. Lépés */}
                <View style={[styles.stepCard, bgOk && styles.stepCardDone]}>
                  <View style={styles.stepTop}>
                    <Text style={styles.stepNum}>2. LÉPÉS</Text>
                    <Text style={styles.stepStatus}>
                      {bgOk ? "ENGEDÉLYEZVE ✓" : "Mindig (Pláza-radar)"}
                    </Text>
                  </View>
                  <Text style={styles.stepTitle}>Automatikus jelzés zsebre tett telefonnal</Text>
                  <Text style={styles.stepDesc}>
                    A Kupongo mindig csak a 18 legközelebbi boltzónát figyeli energiatakarékosan, hogy ne merítse az akkut.
                  </Text>
                  <TouchableOpacity
                    disabled={busy}
                    style={[styles.stepBtn, bgOk && styles.stepBtnDone]}
                    onPress={handleStep2Background}
                  >
                    <Text style={styles.stepBtnText}>
                      {bgOk ? "2/3 Háttér aktív ✓" : "Háttér-radar bekapcsolása"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* 3. Lépés */}
                <View style={[styles.stepCard, notifOk && styles.stepCardDone]}>
                  <View style={styles.stepTop}>
                    <Text style={styles.stepNum}>3. LÉPÉS</Text>
                    <Text style={styles.stepStatus}>
                      {notifOk ? "AKTÍV ✓" : "Telefon & Óra"}
                    </Text>
                  </View>
                  <Text style={styles.stepTitle}>Push értesítések &amp; Apple Watch / Wear OS</Text>
                  <Text style={styles.stepDesc}>
                    Belépéskor azonnal megkapod a csuklódra, hogy VAN kuponod vagy NINCS aktív kedvezmény.
                  </Text>
                  <TouchableOpacity
                    disabled={busy}
                    style={styles.finalBtn}
                    onPress={handleStep3Notifications}
                  >
                    <Text style={styles.finalBtnText}>
                      Értesítések bekapcsolása &amp; Indítás
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {Boolean(statusMsg) && (
              <Text style={styles.statusFeedback}>{statusMsg}</Text>
            )}

            <TouchableOpacity style={styles.skipBtn} onPress={onSkipDemo}>
              <Text style={styles.skipText}>
                Később, maradok demo szimulátor módban
              </Text>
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
    justifyContent: "center",
    padding: 16,
  },
  sheet: {
    backgroundColor: GTA6_THEME.colors.bgMidnight,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderTurquoise,
    maxHeight: "90%",
    overflow: "hidden",
  },
  header: {
    padding: 16,
  },
  chip: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  title: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 20,
    fontWeight: "900",
    marginTop: 4,
  },
  subtitle: {
    color: "rgba(255, 247, 250, 0.88)",
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  body: {
    padding: 14,
    gap: 10,
  },
  stepCard: {
    backgroundColor: GTA6_THEME.colors.bgTwilight,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderSubtle,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  stepCardDone: {
    borderColor: GTA6_THEME.colors.turquoise,
  },
  stepTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  stepNum: {
    color: GTA6_THEME.colors.gold,
    fontSize: 10,
    fontWeight: "900",
  },
  stepStatus: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 10,
    fontWeight: "800",
  },
  stepTitle: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "800",
  },
  stepDesc: {
    color: GTA6_THEME.colors.textDusk,
    fontSize: 12,
    lineHeight: 17,
  },
  stepBtn: {
    backgroundColor: GTA6_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: GTA6_THEME.colors.borderPink,
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: "center",
    marginTop: 4,
  },
  stepBtnDone: {
    borderColor: GTA6_THEME.colors.turquoise,
    backgroundColor: GTA6_THEME.colors.successBg,
  },
  stepBtnText: {
    color: GTA6_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "800",
  },
  finalBtn: {
    backgroundColor: GTA6_THEME.colors.turquoise,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 4,
  },
  finalBtnText: {
    color: "#090714",
    fontSize: 13,
    fontWeight: "900",
  },
  statusFeedback: {
    color: GTA6_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  skipBtn: {
    paddingVertical: 10,
    alignItems: "center",
  },
  skipText: {
    color: GTA6_THEME.colors.textMuted,
    fontSize: 12,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});
