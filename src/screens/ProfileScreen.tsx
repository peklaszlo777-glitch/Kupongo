import * as Clipboard from "expo-clipboard";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import { AppIcon } from "../components/AppIcon";
import { PressableScale } from "../components/AppleUI";
import {
  hapticSelection,
  hapticSuccess,
  hapticWarning,
} from "../services/hapticsService";
import { formatTetrisFt } from "../services/tetrisEngine";
import type {
  WalletBackupExportResult,
  WalletBackupImportResult,
} from "../services/walletBackupService";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard, RadarSettings } from "../types/coupon";

const PRIVACY_POLICY_URL =
  "https://peklaszlo777-glitch.github.io/Kupongo/privacy.html";
const FEEDBACK_ISSUE_BASE_URL =
  "https://github.com/peklaszlo777-glitch/Kupongo/issues/new";
const COOLDOWN_CHOICES = [
  { hours: 0, label: "Ki" },
  { hours: 4, label: "4 óra" },
  { hours: 12, label: "12 óra" },
  { hours: 24, label: "24 óra" },
];
const DWELL_CHOICES = [
  { seconds: 30, label: "30 mp" },
  { seconds: 60, label: "1 perc" },
  { seconds: 90, label: "90 mp" },
  { seconds: 120, label: "2 perc" },
];
const ARRIVAL_RADIUS_CHOICES = [10, 15, 18, 25, 30];
const ACCURACY_CHOICES = [15, 25, 35, 50];
const CONFIRMATION_CHOICES = [2, 3, 4];

interface ProfileScreenProps {
  settings: RadarSettings;
  loyaltyCardCount: number;
  firstLoyaltyCard?: LoyaltyCard | null;
  tetrisAvailable?: boolean;
  tetrisRemoteEnabled?: boolean;
  tetrisBestScore?: number;
  onOpenTetris?: () => void;
  onToggleLocalTetrisPreview?: () => Promise<boolean> | boolean;
  onUpdateSettings: (next: RadarSettings) => void;
  onOpenOnboarding: () => void;
  onClearCooldowns: () => void;
  onTestSmartArrivalCard?: (card: LoyaltyCard) => Promise<boolean>;
  onExportWalletBackup: () => Promise<WalletBackupExportResult>;
  onImportWalletBackup: () => Promise<WalletBackupImportResult>;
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
        <PressableScale
          key={choice.value}
          haptic="selection"
          onPress={() => onSelect(choice.value)}
          contentStyle={[styles.choice, active && styles.choiceActive]}
        >
          <Text
            style={[
              styles.choiceText,
              KUPONGO_THEME.typography.tabular,
              active && styles.choiceTextActive,
            ]}
          >
            {choice.label}
          </Text>
        </PressableScale>
      );
    })}
  </View>
);

const SettingSwitch: React.FC<{
  title: string;
  description: string;
  value: boolean;
  isLast?: boolean;
  onValueChange: (value: boolean) => void;
}> = ({ title, description, value, isLast = false, onValueChange }) => (
  <View style={[styles.switchRow, isLast && styles.switchRowLast]}>
    <View style={styles.switchText}>
      <Text style={styles.switchTitle}>{title}</Text>
      <Text style={styles.switchDescription}>{description}</Text>
    </View>
    <Switch
      value={value}
      onValueChange={(next) => {
        hapticSelection();
        onValueChange(next);
      }}
      trackColor={{
        false: "rgba(255, 255, 255, 0.14)",
        true: KUPONGO_THEME.colors.turquoise,
      }}
      thumbColor={KUPONGO_THEME.colors.textIvory}
    />
  </View>
);

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  settings,
  loyaltyCardCount,
  firstLoyaltyCard = null,
  tetrisAvailable = false,
  tetrisRemoteEnabled = false,
  tetrisBestScore = 0,
  onOpenTetris,
  onToggleLocalTetrisPreview,
  onUpdateSettings,
  onOpenOnboarding,
  onClearCooldowns,
  onTestSmartArrivalCard,
  onExportWalletBackup,
  onImportWalletBackup,
  onClearAllLocalData,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedMessage, setClearedMessage] = useState("");
  const [testFeedback, setTestFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [backupBusy, setBackupBusy] = useState<"export" | "import" | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState<
    "Nem jelzett" | "Téves bolt" | "Ötlet / egyéb"
  >("Nem jelzett");
  const [feedbackNote, setFeedbackNote] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState<string>("");
  const [versionTapCount, setVersionTapCount] = useState(0);
  const [previewNotice, setPreviewNotice] = useState("");

  const handleVersionFooterTap = async () => {
    if (!onToggleLocalTetrisPreview) return;
    const nextCount = versionTapCount + 1;
    if (nextCount < 5) {
      setVersionTapCount(nextCount);
      return;
    }
    setVersionTapCount(0);
    const enabled = await onToggleLocalTetrisPreview();
    hapticSuccess();
    setPreviewNotice(
      enabled
        ? "Kupongo Tetris helyi előnézet bekapcsolva (fent elérhető)."
        : "Kupongo Tetris helyi előnézet kikapcsolva."
    );
  };

  const update = (patch: Partial<RadarSettings>) =>
    onUpdateSettings({ ...settings, ...patch });

  const handleTestCardArrival = async () => {
    if (!firstLoyaltyCard) {
      setTestFeedback({
        kind: "error",
        text: "Előbb tölts fel legalább egy hűségkártyát a Tárca fülön.",
      });
      return;
    }
    if (!onTestSmartArrivalCard) return;
    const ok = await onTestSmartArrivalCard(firstLoyaltyCard);
    if (ok) {
      hapticSuccess();
      setTestFeedback({
        kind: "success",
        text: `5 mp múlva érkezik a ${firstLoyaltyCard.brandName} teszt — zárd le a képernyőt, hogy az órán is rezegjen, majd koppints rá a kártya megnyitásához!`,
      });
    } else {
      setTestFeedback({
        kind: "error",
        text:
          Platform.OS === "web"
            ? "A kártyaértesítés teszt Android/iOS telefonon működik."
            : "Engedélyezd az értesítéseket a fenti Helymeghatározási engedélyek menüben.",
      });
    }
  };

  const buildFeedbackReport = () =>
    [
      `Kupongo visszajelzés — ${feedbackCategory}`,
      feedbackNote.trim() ? `Megjegyzés: ${feedbackNote.trim()}` : "Megjegyzés: (nincs megadva)",
      `Platform: ${Platform.OS}`,
      `Tartózkodási idő: ${settings.dwellSeconds} mp · Közelségi cél: ${settings.smartArrivalCoreRadiusMeters} m · GPS limit: ±${settings.smartArrivalMaxAccuracyMeters} m`,
    ].join("\n");

  const handleShareFeedback = async () => {
    const message = buildFeedbackReport();
    try {
      await Share.share({
        title: `Kupongo visszajelzés (${feedbackCategory})`,
        message,
      });
      setFeedbackStatus("Kész — válassz üzenetküldőt vagy e-mail appot a küldéshez.");
    } catch {
      await Clipboard.setStringAsync(message).catch(() => {});
      setFeedbackStatus("A jelentés a vágólapra került.");
    }
  };

  const handleCopyFeedback = async () => {
    const message = buildFeedbackReport();
    await Clipboard.setStringAsync(message).catch(() => {});
    hapticSuccess();
    setFeedbackStatus("Visszajelzés kimásolva a vágólapra.");
  };

  const handleOpenFeedbackGithub = () => {
    const title = encodeURIComponent(`Kupongo visszajelzés: ${feedbackCategory}`);
    const body = encodeURIComponent(buildFeedbackReport());
    Linking.openURL(`${FEEDBACK_ISSUE_BASE_URL}?title=${title}&body=${body}`).catch(
      () => {}
    );
  };

  const handleExportBackup = async () => {
    if (backupBusy) return;
    setBackupBusy("export");
    setBackupMessage(null);
    try {
      const res = await onExportWalletBackup();
      if (res.status === "exported") {
        setBackupMessage({
          kind: "success",
          text: `Mentés kész (${res.fileName}): ${res.cardCount} hűségkártya, ${res.imageCount} fotó elmentve.`,
        });
      } else if (res.status === "error") {
        setBackupMessage({ kind: "error", text: res.message });
      }
    } finally {
      setBackupBusy(null);
    }
  };

  const handleImportBackup = async () => {
    if (backupBusy) return;
    setBackupBusy("import");
    setBackupMessage(null);
    try {
      const res = await onImportWalletBackup();
      if (res.status === "imported") {
        const total = res.addedCount + res.updatedCount;
        setBackupMessage({
          kind: "success",
          text: `Visszaállítás kész: ${total} kártya betöltve (${res.addedCount} új, ${res.updatedCount} frissítve, ${res.restoredImageCount} fotó).`,
        });
      } else if (res.status === "error") {
        setBackupMessage({ kind: "error", text: res.message });
      }
    } finally {
      setBackupBusy(null);
    }
  };

  const handleClearAll = async () => {
    if (!confirmClear) {
      hapticWarning();
      setConfirmClear(true);
      setClearedMessage("");
      return;
    }
    hapticWarning();
    setConfirmClear(false);
    await onClearAllLocalData();
    setClearedMessage("A készüléken tárolt Kupongo-adatok törlődtek.");
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Apple Large Title fejléc */}
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>BEÁLLÍTÁSOK</Text>
        <Text style={styles.title}>Profil</Text>
      </View>

      {/* Helyi profil összegző kártya */}
      <View style={styles.profileCard}>
        <View style={styles.profileIcon}>
          <AppIcon
            name="profile"
            size={24}
            color={KUPONGO_THEME.colors.turquoise}
          />
        </View>
        <View style={styles.profileText}>
          <Text style={styles.profileTitle}>Helyi profil</Text>
          <Text style={styles.profileDescription}>
            Nincs regisztráció · {loyaltyCardCount} hűségkártya és minden beállítás ezen a készüléken marad.
          </Text>
        </View>
      </View>

      {/* Ajándék minijáték a tesztelőknek (távoli app-config.json-ból bármikor szabályozható) */}
      {tetrisAvailable && onOpenTetris ? (
        <View style={styles.groupBlock}>
          <Text style={styles.groupHeader}>Ajándék a tesztelőknek</Text>
          <View style={styles.groupedPanel}>
            <PressableScale
              haptic="light"
              scaleTo={0.99}
              onPress={onOpenTetris}
              contentStyle={styles.actionRow}
            >
              <View style={[styles.actionIcon, styles.iconBgTurquoise]}>
                <AppIcon
                  name="game"
                  size={17}
                  color={KUPONGO_THEME.colors.turquoise}
                />
              </View>
              <View style={styles.actionText}>
                <View style={styles.tetrisTitleRow}>
                  <Text style={styles.actionTitle}>Kupongo Tetris</Text>
                  <View style={styles.previewBadge}>
                    <Text style={styles.previewBadgeText}>
                      {tetrisRemoteEnabled ? "AJÁNDÉK" : "ELŐNÉZET"}
                    </Text>
                  </View>
                </View>
                <Text style={styles.actionDescription}>
                  {tetrisBestScore > 0
                    ? `Rekord: ${formatTetrisFt(tetrisBestScore)} · Köszönjük, hogy tesztelsz!`
                    : "Köszönjük, hogy tesztelsz! · Reklámmentes 10×20-as minijáték"}
                </Text>
              </View>
              <AppIcon
                name="chevron-right"
                size={17}
                color={KUPONGO_THEME.colors.textMuted}
              />
            </PressableScale>
          </View>
        </View>
      ) : null}

      {/* 1. Csoport: Biztonsági mentés és visszaállítás */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupHeader}>Biztonsági mentés és visszaállítás</Text>
        <View style={styles.groupedPanel}>
          <PressableScale
            haptic="light"
            scaleTo={0.99}
            onPress={handleExportBackup}
            disabled={backupBusy !== null}
            contentStyle={styles.actionRow}
          >
            <View style={[styles.actionIcon, styles.iconBgTurquoise]}>
              {backupBusy === "export" ? (
                <ActivityIndicator
                  size="small"
                  color={KUPONGO_THEME.colors.turquoise}
                />
              ) : (
                <AppIcon
                  name="download"
                  size={16}
                  color={KUPONGO_THEME.colors.turquoise}
                />
              )}
            </View>
            <View style={styles.actionText}>
              <Text style={styles.actionTitle}>Kártyatárca mentése fájlba</Text>
              <Text style={styles.actionDescription}>
                JSON mentés ({loyaltyCardCount} kártya és eredeti fotók)
              </Text>
            </View>
            <AppIcon
              name="chevron-right"
              size={17}
              color={KUPONGO_THEME.colors.textMuted}
            />
          </PressableScale>

          <View style={styles.insetDivider} />

          <PressableScale
            haptic="light"
            scaleTo={0.99}
            onPress={handleImportBackup}
            disabled={backupBusy !== null}
            contentStyle={styles.actionRow}
          >
            <View style={[styles.actionIcon, styles.iconBgGold]}>
              {backupBusy === "import" ? (
                <ActivityIndicator
                  size="small"
                  color={KUPONGO_THEME.colors.gold}
                />
              ) : (
                <AppIcon
                  name="upload"
                  size={16}
                  color={KUPONGO_THEME.colors.gold}
                />
              )}
            </View>
            <View style={styles.actionText}>
              <Text style={styles.actionTitle}>Mentés visszaállítása fájlból</Text>
              <Text style={styles.actionDescription}>
                Korábbi Kupongo-mentés betöltése új telefonon
              </Text>
            </View>
            <AppIcon
              name="chevron-right"
              size={17}
              color={KUPONGO_THEME.colors.textMuted}
            />
          </PressableScale>

          {backupMessage ? (
            <View style={styles.feedbackWrap}>
              <Text
                style={[
                  styles.backupFeedback,
                  backupMessage.kind === "error" && styles.backupFeedbackError,
                ]}
              >
                {backupMessage.text}
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.groupFooter}>
          A mentés az eredeti kártyaképeket egyetlen helyi fájlba gyűjti telefonváltáshoz vagy újratelepítéshez.
        </Text>
      </View>

      {/* 2. Csoport: Smart Arrival */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupHeader}>Smart Arrival</Text>
        <View style={styles.groupedPanel}>
          <SettingSwitch
            title="Értesítés hűségkártyás üzletnél"
            description="Több pontos GPS-mérés és tartózkodási idő után készíti elő a megfelelő kártyát."
            value={settings.smartArrivalEnabled}
            onValueChange={(value) => update({ smartArrivalEnabled: value })}
          />

          {settings.smartArrivalEnabled ? (
            <View style={styles.controlsSection}>
              <Text style={styles.label}>Közelségi cél</Text>
              <ChoiceRow
                value={settings.smartArrivalCoreRadiusMeters}
                choices={ARRIVAL_RADIUS_CHOICES.map((meters) => ({
                  value: meters,
                  label: `${meters} m`,
                }))}
                onSelect={(value) =>
                  update({ smartArrivalCoreRadiusMeters: value })
                }
              />
              <Text style={styles.fieldHint}>
                Becsült távolság az üzlet koordinátáig; beltérben a GPS pontossága változhat.
              </Text>

              <Text style={[styles.label, styles.spacedLabel]}>
                Elfogadott GPS-pontosság
              </Text>
              <ChoiceRow
                value={settings.smartArrivalMaxAccuracyMeters}
                choices={ACCURACY_CHOICES.map((meters) => ({
                  value: meters,
                  label: `±${meters} m`,
                }))}
                onSelect={(value) =>
                  update({ smartArrivalMaxAccuracyMeters: value })
                }
              />
              <Text style={styles.fieldHint}>
                {settings.smartArrivalMinConfirmations} elkülönülő mérés és legalább {settings.dwellSeconds} mp tartózkodás szükséges az értesítéshez.
              </Text>

              <Text style={[styles.label, styles.spacedLabel]}>
                Szükséges megerősítések
              </Text>
              <ChoiceRow
                value={settings.smartArrivalMinConfirmations}
                choices={CONFIRMATION_CHOICES.map((count) => ({
                  value: count,
                  label: `${count} mérés`,
                }))}
                onSelect={(value) =>
                  update({ smartArrivalMinConfirmations: value })
                }
              />
            </View>
          ) : null}

          <View style={styles.fullDivider} />

          <PressableScale
            haptic="selection"
            scaleTo={0.99}
            onPress={onOpenOnboarding}
            contentStyle={styles.actionRow}
          >
            <View style={styles.actionIcon}>
              <AppIcon
                name="sliders"
                size={16}
                color={KUPONGO_THEME.colors.textIvory}
              />
            </View>
            <View style={styles.actionText}>
              <Text style={styles.actionTitle}>Helymeghatározási engedélyek</Text>
              <Text style={styles.actionDescription}>
                Előtér, háttér és értesítések kezelése
              </Text>
            </View>
            <AppIcon
              name="chevron-right"
              size={17}
              color={KUPONGO_THEME.colors.textMuted}
            />
          </PressableScale>

          <View style={styles.insetDivider} />

          <SettingSwitch
            title="Háttérben működés"
            description="Zárt alkalmazásnál is figyelheti a közeli kártyás boltokat."
            value={settings.backgroundAlertsEnabled}
            onValueChange={(value) => update({ backgroundAlertsEnabled: value })}
          />

          {Platform.OS !== "web" ? (
            <>
              <View style={styles.insetDivider} />
              <PressableScale
                haptic="selection"
                scaleTo={0.99}
                onPress={() => Linking.openSettings().catch(() => {})}
                contentStyle={styles.actionRow}
              >
                <View style={[styles.actionIcon, styles.iconBgGold]}>
                  <AppIcon
                    name="shield"
                    size={16}
                    color={KUPONGO_THEME.colors.gold}
                  />
                </View>
                <View style={styles.actionText}>
                  <Text style={styles.actionTitle}>
                    Akkumulátorkímélő kivétel (Xiaomi / Samsung / Huawei)
                  </Text>
                  <Text style={styles.actionDescription}>
                    Ha zárt állapotban elmarad az értesítés, állítsd „Nincs korlátozás” módra.
                  </Text>
                </View>
                <AppIcon
                  name="external"
                  size={15}
                  color={KUPONGO_THEME.colors.textMuted}
                />
              </PressableScale>
            </>
          ) : null}

          <View style={styles.insetDivider} />

          <PressableScale
            haptic="light"
            scaleTo={0.99}
            onPress={handleTestCardArrival}
            contentStyle={styles.actionRow}
          >
            <View style={[styles.actionIcon, styles.iconBgTurquoise]}>
              <AppIcon
                name="card"
                size={16}
                color={KUPONGO_THEME.colors.turquoise}
              />
            </View>
            <View style={styles.actionText}>
              <Text style={styles.actionTitle}>
                Kártyaérkezés tesztelése (5 mp)
              </Text>
              <Text style={styles.actionDescription}>
                {firstLoyaltyCard
                  ? `Próbaértesítés: ${firstLoyaltyCard.brandName} · zárd le a képernyőt`
                  : "Tölts fel előbb egy hűségkártyát a Tárcába"}
              </Text>
            </View>
            <AppIcon
              name="chevron-right"
              size={17}
              color={KUPONGO_THEME.colors.textMuted}
            />
          </PressableScale>

          {testFeedback ? (
            <View style={styles.feedbackWrap}>
              <Text
                style={[
                  styles.backupFeedback,
                  testFeedback.kind === "error" && styles.backupFeedbackError,
                ]}
              >
                {testFeedback.text}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* 3. Csoport: Radar és értesítések */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupHeader}>Radar és értesítések</Text>
        <View style={styles.groupedPanel}>
          <View style={styles.controlsSection}>
            <Text style={styles.label}>
              Minimum tartózkodási idő értesítés előtt
            </Text>
            <ChoiceRow
              value={settings.dwellSeconds}
              choices={DWELL_CHOICES.map((choice) => ({
                value: choice.seconds,
                label: choice.label,
              }))}
              onSelect={(value) => update({ dwellSeconds: value })}
            />
            <Text style={styles.fieldHint}>
              Csak akkor jelez, ha legalább ennyi ideig az üzlet közelében maradsz — puszta elhaladáskor nem értesít.
            </Text>

            <Text style={[styles.label, styles.spacedLabel]}>
              Kuponfigyelési zóna
            </Text>
            <ChoiceRow
              value={settings.radiusMeters}
              choices={[50, 100, 150, 250, 300].map((meters) => ({
                value: meters,
                label: `${meters} m`,
              }))}
              onSelect={(value) => update({ radiusMeters: value })}
            />

            <View style={styles.cooldownHeader}>
              <Text style={styles.label}>
                Ismételt értesítés ugyanannál az üzletnél
              </Text>
              <PressableScale
                haptic="selection"
                onPress={onClearCooldowns}
                hitSlop={8}
              >
                <Text style={styles.clearLink}>Előzmények törlése</Text>
              </PressableScale>
            </View>
            <ChoiceRow
              value={settings.cooldownHours}
              choices={COOLDOWN_CHOICES.map((choice) => ({
                value: choice.hours,
                label: choice.label,
              }))}
              onSelect={(value) => update({ cooldownHours: value })}
            />
          </View>

          <View style={styles.fullDivider} />

          <SettingSwitch
            title="Pláza összefoglaló"
            description="Összesített kuponszám a támogatott bevásárlóközpontoknál."
            value={settings.mallSummaryEnabled}
            isLast
            onValueChange={(value) => update({ mallSummaryEnabled: value })}
          />
        </View>
      </View>

      {/* 4. Csoport: Adatvédelem és visszajelzés */}
      <View style={styles.groupBlock}>
        <Text style={styles.groupHeader}>Adatvédelem és visszajelzés</Text>
        <View style={styles.groupedPanel}>
          <PressableScale
            haptic="selection"
            scaleTo={0.99}
            onPress={() => {
              setShowFeedbackForm((prev) => !prev);
              setFeedbackStatus("");
            }}
            contentStyle={styles.actionRow}
          >
            <View style={[styles.actionIcon, styles.iconBgGold]}>
              <AppIcon
                name="info"
                size={16}
                color={KUPONGO_THEME.colors.gold}
              />
            </View>
            <View style={styles.actionText}>
              <Text style={styles.actionTitle}>
                Visszajelzés vagy hibás üzlet jelzése
              </Text>
              <Text style={styles.actionDescription}>
                Fiók nélkül · megosztás üzenetben, e-mailben vagy másolással
              </Text>
            </View>
            <AppIcon
              name={showFeedbackForm ? "chevron-up" : "chevron-down"}
              size={16}
              color={KUPONGO_THEME.colors.textMuted}
            />
          </PressableScale>

          {showFeedbackForm ? (
            <View style={styles.feedbackComposer}>
              <ChoiceRow
                value={
                  feedbackCategory === "Nem jelzett"
                    ? 0
                    : feedbackCategory === "Téves bolt"
                      ? 1
                      : 2
                }
                choices={[
                  { value: 0, label: "Nem jelzett" },
                  { value: 1, label: "Téves bolt" },
                  { value: 2, label: "Ötlet / egyéb" },
                ]}
                onSelect={(val) =>
                  setFeedbackCategory(
                    val === 0
                      ? "Nem jelzett"
                      : val === 1
                        ? "Téves bolt"
                        : "Ötlet / egyéb"
                  )
                }
              />
              <TextInput
                value={feedbackNote}
                onChangeText={setFeedbackNote}
                placeholder="Üzlet neve, város és röviden mi történt..."
                placeholderTextColor={KUPONGO_THEME.colors.textMuted}
                multiline
                style={styles.feedbackInput}
              />
              <View style={styles.feedbackActions}>
                <PressableScale
                  haptic="light"
                  onPress={handleShareFeedback}
                  style={{ flex: 1 }}
                  contentStyle={styles.feedbackPrimaryBtn}
                >
                  <AppIcon name="external" size={14} color="#09090F" />
                  <Text style={styles.feedbackPrimaryText}>Megosztás</Text>
                </PressableScale>
                <PressableScale
                  haptic="selection"
                  onPress={handleCopyFeedback}
                  contentStyle={styles.feedbackSecondaryBtn}
                >
                  <AppIcon name="copy" size={14} color={KUPONGO_THEME.colors.textIvory} />
                  <Text style={styles.feedbackSecondaryText}>Másolás</Text>
                </PressableScale>
              </View>
              <PressableScale
                haptic="selection"
                onPress={handleOpenFeedbackGithub}
                hitSlop={6}
              >
                <Text style={styles.feedbackGithubLink}>
                  Haladó: megnyitás GitHub Issue-ként
                </Text>
              </PressableScale>
              {feedbackStatus ? (
                <Text style={styles.backupFeedback}>{feedbackStatus}</Text>
              ) : null}
            </View>
          ) : null}

          <View style={styles.insetDivider} />

          <PressableScale
            haptic="selection"
            scaleTo={0.99}
            onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {})}
            contentStyle={styles.actionRow}
          >
            <View style={[styles.actionIcon, styles.iconBgTurquoise]}>
              <AppIcon
                name="shield"
                size={16}
                color={KUPONGO_THEME.colors.turquoise}
              />
            </View>
            <View style={styles.actionText}>
              <Text style={styles.actionTitle}>Adatvédelmi tájékoztató</Text>
              <Text style={styles.actionDescription}>
                Részletes adatkezelési információk
              </Text>
            </View>
            <AppIcon
              name="external"
              size={15}
              color={KUPONGO_THEME.colors.textMuted}
            />
          </PressableScale>

          <View style={styles.insetDivider} />

          <PressableScale
            scaleTo={0.99}
            onPress={handleClearAll}
            contentStyle={[
              styles.actionRow,
              confirmClear && styles.deleteRowConfirm,
            ]}
          >
            <View
              style={[
                styles.actionIcon,
                confirmClear && styles.iconBgPink,
              ]}
            >
              <AppIcon
                name="trash"
                size={16}
                color={
                  confirmClear
                    ? KUPONGO_THEME.colors.hotPink
                    : KUPONGO_THEME.colors.textDusk
                }
              />
            </View>
            <View style={styles.actionText}>
              <Text
                style={[
                  styles.actionTitle,
                  confirmClear && styles.deleteTitleConfirm,
                ]}
              >
                {confirmClear
                  ? "Koppints újra az összes adat törléséhez"
                  : "Helyi Kupongo-adatok törlése"}
              </Text>
              <Text style={styles.actionDescription}>
                Kártyák, mentések és beállítások eltávolítása a készülékről
              </Text>
            </View>
          </PressableScale>

          {clearedMessage ? (
            <View style={styles.feedbackWrap}>
              <Text style={styles.backupFeedback}>{clearedMessage}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.groupFooter}>
          A hűségkártya képek, mentett kuponok és beállítások kizárólag ezen a készüléken tárolódnak. A GPS-adatot csak a közeli üzletek megjelenítéséhez és az érkezési értesítéshez használja az app.
        </Text>
      </View>

      {/* Diszkrét verzió lábléc (5 koppintással helyi Tetris előnézet a teszt időszaka alatt) */}
      <View style={styles.versionFooter}>
        <PressableScale
          scaleTo={0.98}
          onPress={handleVersionFooterTap}
          hitSlop={8}
        >
          <Text style={styles.versionFooterText}>Kupongo v1.0.2</Text>
        </PressableScale>
        {previewNotice ? (
          <Text style={styles.previewNoticeText}>{previewNotice}</Text>
        ) : null}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: KUPONGO_THEME.colors.bgMidnight,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 112,
    gap: 20,
  },
  heading: {
    gap: 2,
  },
  eyebrow: {
    ...KUPONGO_THEME.typography.eyebrow,
    color: KUPONGO_THEME.colors.turquoise,
  },
  title: {
    ...KUPONGO_THEME.typography.largeTitle,
    color: KUPONGO_THEME.colors.textIvory,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 15,
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  profileIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    flexShrink: 0,
  },
  profileText: {
    flex: 1,
    minWidth: 0,
  },
  profileTitle: {
    ...KUPONGO_THEME.typography.cardTitle,
    color: KUPONGO_THEME.colors.textIvory,
  },
  profileDescription: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    lineHeight: 17,
    marginTop: 2,
  },
  groupBlock: {
    gap: 8,
  },
  groupHeader: {
    ...KUPONGO_THEME.typography.subhead,
    color: KUPONGO_THEME.colors.textDusk,
    fontWeight: "600",
    paddingHorizontal: 6,
  },
  groupedPanel: {
    borderRadius: KUPONGO_THEME.radii.lg,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    overflow: "hidden",
  },
  groupFooter: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    lineHeight: 17,
    paddingHorizontal: 6,
  },
  controlsSection: {
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: KUPONGO_THEME.colors.borderSubtle,
  },
  switchRowLast: {
    borderBottomWidth: 0,
  },
  switchText: {
    flex: 1,
    minWidth: 0,
  },
  switchTitle: {
    ...KUPONGO_THEME.typography.cardTitle,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
  },
  switchDescription: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    lineHeight: 17,
    marginTop: 2,
  },
  label: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    fontWeight: "600",
    marginBottom: 8,
  },
  spacedLabel: {
    marginTop: 16,
  },
  choiceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  choice: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: KUPONGO_THEME.radii.pill,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
  },
  choiceActive: {
    backgroundColor: KUPONGO_THEME.colors.successBg,
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
  },
  choiceText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    fontWeight: "600",
  },
  choiceTextActive: {
    color: KUPONGO_THEME.colors.turquoise,
    fontWeight: "700",
  },
  fieldHint: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    lineHeight: 16,
    marginTop: 7,
  },
  fullDivider: {
    height: 1,
    backgroundColor: KUPONGO_THEME.colors.borderSubtle,
  },
  insetDivider: {
    height: 1,
    marginLeft: 58,
    backgroundColor: KUPONGO_THEME.colors.borderSubtle,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  actionIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    flexShrink: 0,
  },
  iconBgTurquoise: {
    backgroundColor: KUPONGO_THEME.colors.successBg,
  },
  iconBgGold: {
    backgroundColor: KUPONGO_THEME.colors.warningBg,
  },
  iconBgPink: {
    backgroundColor: KUPONGO_THEME.colors.dangerBg,
  },
  actionText: {
    flex: 1,
    minWidth: 0,
  },
  actionTitle: {
    ...KUPONGO_THEME.typography.cardTitle,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
  },
  actionDescription: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    marginTop: 2,
  },
  feedbackWrap: {
    borderTopWidth: 1,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  backupFeedback: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
    lineHeight: 17,
    fontWeight: "600",
  },
  backupFeedbackError: {
    color: KUPONGO_THEME.colors.hotPink,
  },
  cooldownHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
    marginTop: 16,
  },
  clearLink: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
    fontWeight: "600",
    marginBottom: 8,
  },
  deleteRowConfirm: {
    backgroundColor: KUPONGO_THEME.colors.dangerBg,
  },
  deleteTitleConfirm: {
    color: KUPONGO_THEME.colors.hotPink,
  },
  feedbackComposer: {
    borderTopWidth: 1,
    borderTopColor: KUPONGO_THEME.colors.borderSubtle,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  feedbackInput: {
    minHeight: 74,
    backgroundColor: KUPONGO_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13.5,
    textAlignVertical: "top",
  },
  feedbackActions: {
    flexDirection: "row",
    gap: 8,
  },
  feedbackPrimaryBtn: {
    minHeight: 40,
    borderRadius: 11,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  feedbackPrimaryText: {
    color: "#09090F",
    fontSize: 13.5,
    fontWeight: "700",
  },
  feedbackSecondaryBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  feedbackSecondaryText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13.5,
    fontWeight: "600",
  },
  feedbackGithubLink: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    textDecorationLine: "underline",
  },
  tetrisTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: KUPONGO_THEME.colors.warningBg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderGold,
  },
  previewBadgeText: {
    color: KUPONGO_THEME.colors.gold,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  versionFooter: {
    alignItems: "center",
    paddingTop: 4,
    gap: 6,
  },
  versionFooterText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    opacity: 0.72,
  },
  previewNoticeText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
    textAlign: "center",
  },
});
