import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { LOYALTY_BRAND_PRESETS } from "../data/malls";
import { hapticSuccess } from "../services/hapticsService";
import {
  deleteStoredLoyaltyImage,
  persistOriginalLoyaltyImage,
  resolveLoyaltyImageUri,
} from "../services/loyaltyImageStorage";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard } from "../types/coupon";
import { AppIcon } from "./AppIcon";
import { AppleSheet, PressableScale } from "./AppleUI";

interface CardUploadModalProps {
  visible: boolean;
  editingCard?: LoyaltyCard | null;
  initialBrandName?: string | null;
  onClose: () => void;
  onSaveCard: (payload: {
    id: string;
    brandName: string;
    imageUri: string;
    imageMimeType?: string;
    imageFileName?: string;
    note?: string;
    isEdit: boolean;
  }) => Promise<void> | void;
}

export const CardUploadModal: React.FC<CardUploadModalProps> = ({
  visible,
  editingCard = null,
  initialBrandName = null,
  onClose,
  onSaveCard,
}) => {
  const [brandName, setBrandName] = useState("");
  const [note, setNote] = useState("");
  const [pickedSourceUri, setPickedSourceUri] = useState<string | null>(null);
  const [pickedDisplayUri, setPickedDisplayUri] = useState<string | null>(null);
  const [pickedMimeType, setPickedMimeType] = useState<string | undefined>(
    undefined
  );
  const [pickedFileName, setPickedFileName] = useState<string | undefined>(
    undefined
  );
  const [pickedDimensions, setPickedDimensions] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!visible) return;
    setErrorMsg("");
    setPickedDimensions(null);

    if (editingCard) {
      setBrandName(editingCard.brandName);
      setNote(editingCard.note || "");
      setPickedSourceUri(editingCard.imageUri ?? null);
      setPickedMimeType(editingCard.imageMimeType);
      setPickedFileName(editingCard.imageFileName);
      if (editingCard.imageUri) {
        resolveLoyaltyImageUri(editingCard.imageUri).then((resolved) => {
          setPickedDisplayUri(resolved);
        });
      } else {
        setPickedDisplayUri(null);
      }
      return;
    }

    const defaultBrand = initialBrandName?.trim() || "";
    setBrandName(defaultBrand);
    const preset = LOYALTY_BRAND_PRESETS.find(
      (p) => p.brandName.toLowerCase() === defaultBrand.toLowerCase()
    );
    setNote(preset?.defaultNote || "");
    setPickedSourceUri(null);
    setPickedDisplayUri(null);
    setPickedMimeType(undefined);
    setPickedFileName(undefined);
  }, [visible, editingCard, initialBrandName]);

  const applyPickedAsset = (asset: ImagePicker.ImagePickerAsset) => {
    setPickedSourceUri(asset.uri);
    setPickedDisplayUri(asset.uri);
    setPickedMimeType(asset.mimeType ?? undefined);
    setPickedFileName(asset.fileName ?? undefined);
    if (asset.width && asset.height) {
      setPickedDimensions(`${asset.width} × ${asset.height} px`);
    } else {
      setPickedDimensions(null);
    }
    setErrorMsg("");
  };

  const handlePickFromLibrary = async () => {
    setErrorMsg("");
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setErrorMsg(
            "A képernyőkép vagy fotó kiválasztásához engedélyezd a fotótár-hozzáférést."
          );
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 1,
      });

      if (!result.canceled && result.assets?.[0]) {
        applyPickedAsset(result.assets[0]);
      }
    } catch {
      setErrorMsg("Nem sikerült megnyitni a képgalériát.");
    }
  };

  const handleTakePhoto = async () => {
    setErrorMsg("");
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setErrorMsg(
            "A kártya lefényképezéséhez engedélyezd a kamera használatát."
          );
          return;
        }
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 1,
      });

      if (!result.canceled && result.assets?.[0]) {
        applyPickedAsset(result.assets[0]);
      }
    } catch {
      setErrorMsg(
        Platform.OS === "web"
          ? "Weben használd a Kép vagy képernyőkép gombot."
          : "Nem sikerült elindítani a kamerát."
      );
    }
  };

  const handleSubmit = async () => {
    const cleanBrand = brandName.trim();
    if (!cleanBrand) {
      setErrorMsg("Add meg vagy válaszd ki a bolt / hűségprogram nevét.");
      return;
    }
    if (!pickedSourceUri) {
      setErrorMsg("Válassz ki egy eredeti kártyafotót vagy képernyőképet.");
      return;
    }

    setBusy(true);
    setErrorMsg("");
    const targetCardId = editingCard?.id || `lc-${Date.now()}`;

    try {
      const isSameStoredUri =
        editingCard?.imageUri && pickedSourceUri === editingCard.imageUri;

      const persistedUri = isSameStoredUri
        ? pickedSourceUri
        : await persistOriginalLoyaltyImage(
            pickedSourceUri,
            targetCardId,
            pickedMimeType
          );

      await onSaveCard({
        id: targetCardId,
        brandName: cleanBrand,
        imageUri: persistedUri,
        imageMimeType: pickedMimeType,
        imageFileName: pickedFileName,
        note: note.trim() || undefined,
        isEdit: Boolean(editingCard),
      });
      if (
        editingCard?.imageUri &&
        !isSameStoredUri &&
        editingCard.imageUri !== persistedUri
      ) {
        await deleteStoredLoyaltyImage(editingCard.imageUri);
      }
      hapticSuccess();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Nem sikerült elmenteni a hűségkártya képét."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppleSheet visible={visible} onClose={onClose} maxHeightPct="92%">
      <View style={styles.topBar}>
        <View style={styles.titleRow}>
          <View style={styles.titleIcon}>
            <AppIcon
              name="card"
              size={17}
              color={KUPONGO_THEME.colors.turquoise}
            />
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {editingCard ? "Hűségkártya szerkesztése" : "Új hűségkártya"}
          </Text>
        </View>
        <PressableScale
          haptic="light"
          onPress={onClose}
          hitSlop={10}
          accessibilityLabel="Bezárás"
          contentStyle={styles.closeBtn}
        >
          <AppIcon
            name="close"
            size={18}
            color={KUPONGO_THEME.colors.textDusk}
          />
        </PressableScale>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.privacyRow}>
          <AppIcon
            name="shield"
            size={15}
            color={KUPONGO_THEME.colors.turquoise}
          />
          <Text style={styles.privacyText}>
            Az eredeti fotót változatlanul, vonalkód-újragenerálás nélkül tároljuk a készülékeden.
          </Text>
        </View>

        <Text style={styles.label}>Üzlet vagy hűségprogram</Text>
        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.presetRow}
        >
          {LOYALTY_BRAND_PRESETS.map((preset) => {
            const active =
              brandName.trim().toLowerCase() === preset.brandName.toLowerCase();
            return (
              <PressableScale
                key={preset.brandName}
                haptic="selection"
                onPress={() => {
                  setBrandName(preset.brandName);
                  if (!note.trim()) {
                    setNote(preset.defaultNote);
                  }
                }}
                contentStyle={[
                  styles.presetChip,
                  active && styles.presetChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    active && styles.presetChipTextActive,
                  ]}
                >
                  {preset.brandName}
                </Text>
              </PressableScale>
            );
          })}
        </ScrollView>

        <TextInput
          value={brandName}
          onChangeText={(t) => {
            setBrandName(t);
            setErrorMsg("");
          }}
          placeholder="Márka neve (pl. Rossmann+, SuperShop, dm)"
          placeholderTextColor={KUPONGO_THEME.colors.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>Eredeti kártyakép</Text>
        <View style={styles.pickerRow}>
          <PressableScale
            haptic="light"
            onPress={handlePickFromLibrary}
            style={styles.pickerFlex}
            contentStyle={styles.pickerBtnPrimary}
          >
            <AppIcon name="image" size={17} color="#09090F" />
            <Text style={styles.pickerBtnPrimaryText} numberOfLines={1}>
              {pickedDisplayUri ? "Másik kép" : "Kép / képernyőkép"}
            </Text>
          </PressableScale>

          {Platform.OS !== "web" ? (
            <PressableScale
              haptic="light"
              onPress={handleTakePhoto}
              style={styles.pickerFlex}
              contentStyle={styles.pickerBtnSecondary}
            >
              <AppIcon
                name="camera"
                size={17}
                color={KUPONGO_THEME.colors.textIvory}
              />
              <Text style={styles.pickerBtnSecondaryText} numberOfLines={1}>
                Kamera
              </Text>
            </PressableScale>
          ) : null}
        </View>

        {pickedDisplayUri ? (
          <View style={styles.previewBox}>
            <View style={styles.previewCanvas}>
              <Image
                source={{ uri: pickedDisplayUri }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            </View>
            <View style={styles.previewMetaRow}>
              <Text style={styles.previewMetaText} numberOfLines={1}>
                {pickedFileName || "Eredeti hűségkártya"}
              </Text>
              {pickedDimensions ? (
                <Text
                  style={[
                    styles.previewDimText,
                    KUPONGO_THEME.typography.tabular,
                  ]}
                >
                  {pickedDimensions}
                </Text>
              ) : null}
            </View>
          </View>
        ) : (
          <PressableScale
            haptic="light"
            onPress={handlePickFromLibrary}
            contentStyle={styles.emptyUploadBox}
          >
            <AppIcon
              name="image"
              size={24}
              color={KUPONGO_THEME.colors.textMuted}
            />
            <Text style={styles.emptyUploadTitle}>
              Válaszd ki a kártya eredeti fotóját
            </Text>
            <Text style={styles.emptyUploadSub}>
              PNG, JPG, HEIC vagy WebP · eredeti felbontásban mentve
            </Text>
          </PressableScale>
        )}

        <Text style={styles.label}>Megjegyzés (opcionális)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="pl. Pénztárnál vagy önkiszolgáló kasszánál"
          placeholderTextColor={KUPONGO_THEME.colors.textMuted}
          style={styles.input}
        />

        {Boolean(errorMsg) ? (
          <Text style={styles.errorText}>{errorMsg}</Text>
        ) : null}

        <PressableScale
          disabled={busy}
          onPress={handleSubmit}
          contentStyle={styles.saveBtn}
        >
          {busy ? (
            <ActivityIndicator color="#09090F" size="small" />
          ) : (
            <>
              <AppIcon name="check" size={17} color="#09090F" />
              <Text style={styles.saveBtnText}>
                {editingCard ? "Módosítások mentése" : "Mentés a tárcába"}
              </Text>
            </>
          )}
        </PressableScale>
      </ScrollView>
    </AppleSheet>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: KUPONGO_THEME.colors.borderSubtle,
    gap: 10,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  titleIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  title: {
    ...KUPONGO_THEME.typography.sectionTitle,
    color: KUPONGO_THEME.colors.textIvory,
    flexShrink: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: KUPONGO_THEME.colors.neutralFill,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: 18,
    gap: 12,
    paddingBottom: 32,
  },
  privacyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: KUPONGO_THEME.colors.neutralFill,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  privacyText: {
    ...KUPONGO_THEME.typography.footnote,
    flex: 1,
    color: KUPONGO_THEME.colors.textDusk,
    lineHeight: 17,
  },
  label: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    fontWeight: "600",
    marginTop: 2,
  },
  presetRow: {
    gap: 7,
    paddingVertical: 2,
  },
  presetChip: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.pill,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  presetChipActive: {
    backgroundColor: KUPONGO_THEME.colors.hotPink,
    borderColor: KUPONGO_THEME.colors.hotPink,
  },
  presetChipText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textDusk,
    fontWeight: "600",
  },
  presetChipTextActive: {
    color: KUPONGO_THEME.colors.textIvory,
    fontWeight: "700",
  },
  input: {
    backgroundColor: KUPONGO_THEME.colors.bgInset,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
  },
  pickerRow: {
    flexDirection: "row",
    gap: 10,
  },
  pickerFlex: {
    flex: 1,
  },
  pickerBtnPrimary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  pickerBtnPrimaryText: {
    color: "#09090F",
    fontSize: 13,
    fontWeight: "700",
  },
  pickerBtnSecondary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  pickerBtnSecondaryText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "600",
  },
  previewBox: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: KUPONGO_THEME.radii.lg,
    overflow: "hidden",
  },
  previewCanvas: {
    backgroundColor: "#FFFFFF",
    height: 210,
    width: "100%",
    padding: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  previewMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 8,
  },
  previewMetaText: {
    ...KUPONGO_THEME.typography.footnote,
    flex: 1,
    color: KUPONGO_THEME.colors.textDusk,
  },
  previewDimText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.turquoise,
    fontWeight: "600",
  },
  emptyUploadBox: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: KUPONGO_THEME.colors.borderStrong,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderRadius: KUPONGO_THEME.radii.lg,
    paddingVertical: 26,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 6,
  },
  emptyUploadTitle: {
    ...KUPONGO_THEME.typography.cardTitle,
    color: KUPONGO_THEME.colors.textIvory,
    textAlign: "center",
  },
  emptyUploadSub: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.textMuted,
    textAlign: "center",
  },
  errorText: {
    ...KUPONGO_THEME.typography.footnote,
    color: KUPONGO_THEME.colors.hotPink,
    fontWeight: "600",
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: KUPONGO_THEME.radii.md,
    paddingVertical: 14,
    marginTop: 4,
  },
  saveBtnText: {
    color: "#09090F",
    fontSize: 15,
    fontWeight: "700",
  },
});
