import React, { useState } from "react";
import {
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { AppIcon } from "../components/AppIcon";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { RadarSettings } from "../types/coupon";

const PRIVACY_POLICY_URL =
  "https://peklaszlo777-glitch.github.io/Kupongo/privacy.html";
const COOLDOWN_CHOICES = [
  { hours: 0, label: "Ki" },
  { hours: 4, label: "4 óra" },
  { hours: 12, label: "12 óra" },
  { hours: 24, label: "24 óra" },
];
const ARRIVAL_RADIUS_CHOICES = [10, 15, 18, 25, 30];
const ACCURACY_CHOICES = [15, 25, 35, 50];
const CONFIRMATION_CHOICES = [2, 3, 4];

interface ProfileScreenProps {
  settings: RadarSettings;
  loyaltyCardCount: number;
  onUpdateSettings: (next: RadarSettings) => void;
  onOpenOnboarding: () => void;
  onClearCooldowns: () => void;
  onClearAllLocalData: () => Promise<void> | void;
}

const ChoiceRow: React.FC<{
  choices: Array<{ value: number; label: string }>;
  value: number;
  onSelect: (value: number) => void;
}> = ({ choices, value, onSelect }) => (
  <View style={styles.choiceRow}>
    {choices.map((choice) => {
      const active = value === choice.value;
      return (
        <TouchableOpacity
          key={choice.value}
          style={[styles.choice, active && styles.choiceActive]}
          onPress={() => onSelect(choice.value)}
          activeOpacity={0.82}
        >
          <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
            {choice.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

const SettingSwitch: React.FC<{
  title: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}> = ({ title, description, value, onValueChange }) => (
  <View style={styles.switchRow}>
    <View style={styles.switchText}>
      <Text style={styles.switchTitle}>{title}</Text>
      <Text style={styles.switchDescription}>{description}</Text>
    </View>
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: "#353248", true: KUPONGO_THEME.colors.turquoise }}
      thumbColor={KUPONGO_THEME.colors.textIvory}
    />
  </View>
);

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  settings,
  loyaltyCardCount,
  onUpdateSettings,
  onOpenOnboarding,
  onClearCooldowns,
  onClearAllLocalData,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedMessage, setClearedMessage] = useState("");

  const update = (patch: Partial<RadarSettings>) =>
    onUpdateSettings({ ...settings, ...patch });

  const handleClearAll = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setClearedMessage("");
      return;
    }
    setConfirmClear(false);
    await onClearAllLocalData();
    setClearedMessage("A készüléken tárolt Kupongo-adatok törlődtek.");
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>BEÁLLÍTÁSOK</Text>
        <Text style={styles.title}>Profil</Text>
      </View>

      <View style={styles.profileCard}>
        <View style={styles.profileIcon}>
          <AppIcon name="profile" size={27} color={KUPONGO_THEME.colors.turquoise} />
        </View>
        <View style={styles.profileText}>
          <Text style={styles.profileTitle}>Helyi profil</Text>
          <Text style={styles.profileDescription}>
            Nincs regisztráció. {loyaltyCardCount} hűségkártya és a mentett adatok ezen a készüléken maradnak.
          </Text>
        </View>
      </View>

      <View style={styles.sectionHeading}>
        <View style={styles.sectionIcon}>
          <AppIcon name="location" size={16} color={KUPONGO_THEME.colors.turquoise} />
        </View>
        <Text style={styles.sectionTitle}>Smart Arrival</Text>
      </View>
      <View style={styles.panel}>
        <SettingSwitch
          title="Értesítés hűségkártyás üzletnél"
          description="Kártyához illeszkedő, valós üzletadatoknál kér több pontos GPS-mérést, mielőtt jelez."
          value={settings.smartArrivalEnabled}
          onValueChange={(value) => update({ smartArrivalEnabled: value })}
        />

        {settings.smartArrivalEnabled && (
          <>
            <Text style={styles.label}>Közelségi cél</Text>
            <ChoiceRow
              value={settings.smartArrivalCoreRadiusMeters}
              choices={ARRIVAL_RADIUS_CHOICES.map((meters) => ({
                value: meters,
                label: `${meters} m`,
              }))}
              onSelect={(value) => update({ smartArrivalCoreRadiusMeters: value })}
            />
            <Text style={styles.fieldHint}>
              Ez a becsült távolság a bolti koordinátáig, nem a bejárat vagy a GPS pontosság garanciája.
            </Text>

            <Text style={[styles.label, styles.spacedLabel]}>Elfogadott GPS-pontosság</Text>
            <ChoiceRow
              value={settings.smartArrivalMaxAccuracyMeters}
              choices={ACCURACY_CHOICES.map((meters) => ({
                value: meters,
                label: `±${meters} m`,
              }))}
              onSelect={(value) => update({ smartArrivalMaxAccuracyMeters: value })}
            />
            <Text style={styles.fieldHint}>
              Pontatlan méréseknél az értesítés késik vagy elmaradhat. A rendszer {settings.smartArrivalMinConfirmations} időben elkülönülő, megfelelő pontosságú mérést ellenőriz.
            </Text>

            <Text style={[styles.label, styles.spacedLabel]}>Szükséges megerősítések</Text>
            <ChoiceRow
              value={settings.smartArrivalMinConfirmations}
              choices={CONFIRMATION_CHOICES.map((count) => ({
                value: count,
                label: `${count} mérés`,
              }))}
              onSelect={(value) => update({ smartArrivalMinConfirmations: value })}
            />
          </>
        )}

        <View style={styles.divider} />
        <TouchableOpacity style={styles.actionRow} onPress={onOpenOnboarding} activeOpacity={0.82}>
          <View style={styles.actionIcon}>
            <AppIcon name="sliders" size={17} color={KUPONGO_THEME.colors.textIvory} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>Helymeghatározási engedélyek</Text>
            <Text style={styles.actionDescription}>Előtér, háttér és értesítések kezelése</Text>
          </View>
          <AppIcon name="chevron-right" size={18} color={KUPONGO_THEME.colors.textMuted} />
        </TouchableOpacity>

        <SettingSwitch
          title="Háttérben működés"
          description="A Smart Arrival háttérfrissítéseket kérhet; ez több akkumulátort használhat."
          value={settings.backgroundAlertsEnabled}
          onValueChange={(value) => update({ backgroundAlertsEnabled: value })}
        />
      </View>

      <View style={styles.sectionHeading}>
        <View style={styles.sectionIconPink}>
          <AppIcon name="bell" size={16} color={KUPONGO_THEME.colors.hotPink} />
        </View>
        <Text style={styles.sectionTitle}>Radar és értesítések</Text>
      </View>
      <View style={styles.panel}>
        <Text style={styles.label}>Kuponfigyelési zóna</Text>
        <ChoiceRow
          value={settings.radiusMeters}
          choices={[50, 100, 150, 250, 300].map((meters) => ({
            value: meters,
            label: `${meters} m`,
          }))}
          onSelect={(value) => update({ radiusMeters: value })}
        />

        <View style={styles.cooldownHeader}>
          <Text style={styles.label}>Ismételt értesítés ugyanannál az üzletnél</Text>
          <TouchableOpacity onPress={onClearCooldowns}>
            <Text style={styles.clearLink}>Előzmények törlése</Text>
          </TouchableOpacity>
        </View>
        <ChoiceRow
          value={settings.cooldownHours}
          choices={COOLDOWN_CHOICES.map((choice) => ({
            value: choice.hours,
            label: choice.label,
          }))}
          onSelect={(value) => update({ cooldownHours: value })}
        />

        <SettingSwitch
          title="Pláza összefoglaló"
          description="Összesített kuponszámot mutat a támogatott bevásárlóközpontoknál."
          value={settings.mallSummaryEnabled}
          onValueChange={(value) => update({ mallSummaryEnabled: value })}
        />

        <View style={styles.divider} />
        <Text style={styles.privacyText}>
          A hűségkártya képe, a mentett kuponok és az értesítési beállítások helyben tárolódnak. A GPS-adatot a közeli üzletek megjelenítésére és a bekapcsolt érkezési értesítéshez használja az app.
        </Text>
        <TouchableOpacity
          style={styles.actionRow}
          onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {})}
          activeOpacity={0.82}
        >
          <View style={styles.actionIcon}>
            <AppIcon name="shield" size={17} color={KUPONGO_THEME.colors.turquoise} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>Adatvédelmi tájékoztató</Text>
            <Text style={styles.actionDescription}>Részletes adatkezelési információk</Text>
          </View>
          <AppIcon name="external" size={16} color={KUPONGO_THEME.colors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.deleteButton, confirmClear && styles.deleteButtonConfirm]}
          onPress={handleClearAll}
          activeOpacity={0.82}
        >
          <AppIcon name="trash" size={17} color={confirmClear ? "#FF8DAC" : KUPONGO_THEME.colors.textDusk} />
          <Text style={[styles.deleteText, confirmClear && { color: "#FF8DAC" }]}>
            {confirmClear ? "Koppints újra az összes adat törléséhez" : "Helyi Kupongo-adatok törlése"}
          </Text>
        </TouchableOpacity>
        {clearedMessage ? <Text style={styles.confirmation}>{clearedMessage}</Text> : null}
      </View>

      <Text style={styles.versionNote}>
        Az üzletkoordináta nem feltétlenül jelöli a bejáratot; beltérben a GPS pontossága romolhat. Ilyenkor az értesítés késhet vagy kimaradhat.
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: KUPONGO_THEME.colors.bgMidnight },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  heading: { marginBottom: 2 },
  eyebrow: { color: KUPONGO_THEME.colors.turquoise, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  title: { color: KUPONGO_THEME.colors.textIvory, fontSize: 26, fontWeight: "800", marginTop: 3 },
  profileCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 15, borderRadius: 16, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  profileIcon: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 15, backgroundColor: KUPONGO_THEME.colors.successBg },
  profileText: { flex: 1 },
  profileTitle: { color: KUPONGO_THEME.colors.textIvory, fontSize: 15, fontWeight: "800" },
  profileDescription: { color: KUPONGO_THEME.colors.textDusk, fontSize: 12, lineHeight: 17, marginTop: 4 },
  sectionHeading: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 7 },
  sectionIcon: { width: 28, height: 28, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: KUPONGO_THEME.colors.successBg },
  sectionIconPink: { width: 28, height: 28, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: KUPONGO_THEME.colors.dangerBg },
  sectionTitle: { color: KUPONGO_THEME.colors.textIvory, fontSize: 16, fontWeight: "800" },
  panel: { padding: 14, borderRadius: 16, backgroundColor: KUPONGO_THEME.colors.bgSurface, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderSubtle },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: KUPONGO_THEME.colors.borderSubtle },
  switchText: { flex: 1 },
  switchTitle: { color: KUPONGO_THEME.colors.textIvory, fontSize: 13, fontWeight: "700" },
  switchDescription: { color: KUPONGO_THEME.colors.textDusk, fontSize: 11, lineHeight: 16, marginTop: 3 },
  label: { color: KUPONGO_THEME.colors.textDusk, fontSize: 11, fontWeight: "700", marginBottom: 8 },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  choice: { minHeight: 34, justifyContent: "center", paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: KUPONGO_THEME.colors.borderStrong, backgroundColor: KUPONGO_THEME.colors.bgElevated },
  choiceActive: { backgroundColor: KUPONGO_THEME.colors.successBg, borderColor: KUPONGO_THEME.colors.turquoise },
  choiceText: { color: KUPONGO_THEME.colors.textDusk, fontSize: 11, fontWeight: "700" },
  choiceTextActive: { color: KUPONGO_THEME.colors.turquoise },
  fieldHint: { color: KUPONGO_THEME.colors.textMuted, fontSize: 10, lineHeight: 15, marginTop: 7 },
  spacedLabel: { marginTop: 17 },
  divider: { height: 1, backgroundColor: KUPONGO_THEME.colors.borderSubtle, marginVertical: 12 },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  actionIcon: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: KUPONGO_THEME.colors.bgElevated },
  actionText: { flex: 1 },
  actionTitle: { color: KUPONGO_THEME.colors.textIvory, fontSize: 12, fontWeight: "700" },
  actionDescription: { color: KUPONGO_THEME.colors.textDusk, fontSize: 10, marginTop: 3 },
  cooldownHeader: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6, marginTop: 16 },
  clearLink: { color: KUPONGO_THEME.colors.turquoise, fontSize: 10, fontWeight: "700" },
  privacyText: { color: KUPONGO_THEME.colors.textDusk, fontSize: 11, lineHeight: 17, marginBottom: 4 },
  deleteButton: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 42, paddingHorizontal: 10, borderRadius: 11, backgroundColor: KUPONGO_THEME.colors.bgElevated, marginTop: 8 },
  deleteButtonConfirm: { backgroundColor: KUPONGO_THEME.colors.dangerBg },
  deleteText: { flex: 1, color: KUPONGO_THEME.colors.textDusk, fontSize: 11, fontWeight: "700" },
  confirmation: { color: KUPONGO_THEME.colors.turquoise, fontSize: 11, marginTop: 8 },
  versionNote: { color: KUPONGO_THEME.colors.textMuted, fontSize: 10, lineHeight: 15, paddingHorizontal: 3 },
});
