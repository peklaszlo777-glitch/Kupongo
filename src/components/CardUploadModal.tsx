import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { LOYALTY_BRAND_PRESETS } from "../data/malls";
import {
  deleteStoredLoyaltyImage,
  persistOriginalLoyaltyImage,
  resolveLoyaltyImageUri,
} from "../services/loyaltyImageStorage";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { LoyaltyCard } from "../types/coupon";
import { AppIcon } from "./AppIcon";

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
  const [pickedMimeType, setPickedMimeType] = useState<string | undefined>(undefined);
  const [pickedFileName, setPickedFileName] = useState<string | undefined>(undefined);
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
          setErrorMsg("A kártya lefényképezéséhez engedélyezd a kamera használatát.");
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
          ? "Weben használd a Kép / képernyőkép feltöltése gombot."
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
        : await persistOriginalLoyaltyImage(pickedSourceUri, targetCardId, pickedMimeType);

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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.topBar}>
            <View style={styles.titleRow}>
              <AppIcon name="card" size={20} color={KUPONGO_THEME.colors.turquoise} />
              <Text style={styles.title}>
                {editingCard ? "Hűségkártya cseréje / szerkesztése" : "Új hűségkártya feltöltése"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <AppIcon name="close" size={20} color={KUPONGO_THEME.colors.textDusk} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.infoBanner}>
              <AppIcon name="shield" size={16} color={KUPONGO_THEME.colors.turquoise} />
              <Text style={styles.infoText}>
                Az eredeti kártyafotót vagy képernyőképet átalakítás, újrarajzolás és újragenerált vonalkód nélkül, változatlanul tároljuk a készülékeden.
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
                  <TouchableOpacity
                    key={preset.brandName}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                    onPress={() => {
                      setBrandName(preset.brandName);
                      if (!note.trim()) {
                        setNote(preset.defaultNote);
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        active && styles.presetChipTextActive,
                      ]}
                    >
                      {preset.brandName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TextInput
              value={brandName}
              onChangeText={(t) => {
                setBrandName(t);
                setErrorMsg("");
              }}
              placeholder="Márka neve (pl. Rossmann+, SuperShop, dm Active Beauty)"
              placeholderTextColor={KUPONGO_THEME.colors.textMuted}
              style={styles.input}
            />

            <Text style={styles.label}>Eredeti kártyakép vagy képernyőkép</Text>
            <View style={styles.pickerRow}>
              <TouchableOpacity
                style={styles.pickerBtnPrimary}
                activeOpacity={0.86}
                onPress={handlePickFromLibrary}
              >
                <AppIcon name="image" size={18} color="#090714" />
                <Text style={styles.pickerBtnPrimaryText}>
                  {pickedDisplayUri ? "Másik kép / screenshot" : "Kép vagy screenshot"}
                </Text>
              </TouchableOpacity>

              {Platform.OS !== "web" && (
                <TouchableOpacity
                  style={styles.pickerBtnSecondary}
                  activeOpacity={0.86}
                  onPress={handleTakePhoto}
                >
                  <AppIcon name="camera" size={18} color={KUPONGO_THEME.colors.textIvory} />
                  <Text style={styles.pickerBtnSecondaryText}>Fotó kamerával</Text>
                </TouchableOpacity>
              )}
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
                    <Text style={styles.previewDimText}>{pickedDimensions}</Text>
                  ) : null}
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.emptyUploadBox}
                activeOpacity={0.85}
                onPress={handlePickFromLibrary}
              >
                <AppIcon name="image" size={28} color={KUPONGO_THEME.colors.textMuted} />
                <Text style={styles.emptyUploadTitle}>
                  Válaszd ki a kártyád képernyőképét vagy fényképét
                </Text>
                <Text style={styles.emptyUploadSub}>
                  Támogatott formátum: PNG, JPG, HEIC, WebP — eredeti felbontásban mentve
                </Text>
              </TouchableOpacity>
            )}

            <Text style={styles.label}>Megjegyzés (opcionális)</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="pl. Pénztárnál vagy önkiszolgáló kasszánál"
              placeholderTextColor={KUPONGO_THEME.colors.textMuted}
              style={styles.input}
            />

            {Boolean(errorMsg) && <Text style={styles.errorText}>{errorMsg}</Text>}

            <TouchableOpacity
              disabled={busy}
              style={[styles.saveBtn, busy && { opacity: 0.7 }]}
              activeOpacity={0.88}
              onPress={handleSubmit}
            >
              {busy ? (
                <ActivityIndicator color="#090714" size="small" />
              ) : (
                <>
                  <AppIcon name="check" size={18} color="#090714" />
                  <Text style={styles.saveBtnText}>
                    {editingCard ? "Módosítások mentése" : "Kártya mentése a tárcába"}
                  </Text>
                </>
              )}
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
    backgroundColor: "rgba(6, 5, 12, 0.86)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: KUPONGO_THEME.colors.bgMidnight,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    maxHeight: "92%",
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: KUPONGO_THEME.colors.borderSubtle,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  title: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 16,
    fontWeight: "700",
    flexShrink: 1,
  },
  closeBtn: {
    padding: 4,
  },
  body: {
    padding: 18,
    gap: 12,
    paddingBottom: 28,
  },
  infoBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: KUPONGO_THEME.colors.successBg,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
    borderRadius: 12,
    padding: 12,
  },
  infoText: {
    flex: 1,
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    lineHeight: 17,
  },
  label: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  presetRow: {
    gap: 8,
    paddingVertical: 2,
  },
  presetChip: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  presetChipActive: {
    backgroundColor: KUPONGO_THEME.colors.hotPink,
    borderColor: KUPONGO_THEME.colors.hotPink,
  },
  presetChipText: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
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
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
  },
  pickerRow: {
    flexDirection: "row",
    gap: 10,
  },
  pickerBtnPrimary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  pickerBtnPrimaryText: {
    color: "#090714",
    fontSize: 13,
    fontWeight: "800",
  },
  pickerBtnSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderStrong,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  pickerBtnSecondaryText: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 13,
    fontWeight: "700",
  },
  previewBox: {
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderTurquoise,
    borderRadius: 14,
    overflow: "hidden",
  },
  previewCanvas: {
    backgroundColor: "#FFFFFF",
    height: 220,
    width: "100%",
    padding: 10,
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  previewMetaText: {
    flex: 1,
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 11,
  },
  previewDimText: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 11,
    fontWeight: "700",
  },
  emptyUploadBox: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: KUPONGO_THEME.colors.borderStrong,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderRadius: 14,
    paddingVertical: 28,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 8,
  },
  emptyUploadTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyUploadSub: {
    color: KUPONGO_THEME.colors.textMuted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 17,
  },
  errorText: {
    color: KUPONGO_THEME.colors.hotPink,
    fontSize: 12,
    fontWeight: "600",
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 4,
  },
  saveBtnText: {
    color: "#090714",
    fontSize: 14,
    fontWeight: "800",
  },
});
