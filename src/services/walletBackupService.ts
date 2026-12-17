import { Directory, File } from "expo-file-system";
import { Platform } from "react-native";

import type { LoyaltyCard } from "../types/coupon";
import {
  exportStoredLoyaltyImageAsDataUrl,
  restoreLoyaltyImageFromDataUrl,
} from "./loyaltyImageStorage";
import {
  KupongoWalletBackupCard,
  mergeRestoredCards,
  parseWalletBackup,
  serializeWalletBackup,
} from "./walletBackupCodec";

export type WalletBackupExportResult =
  | {
      status: "exported";
      fileName: string;
      cardCount: number;
      imageCount: number;
    }
  | { status: "canceled" }
  | { status: "error"; message: string };

export type WalletBackupImportResult =
  | {
      status: "imported";
      cards: LoyaltyCard[];
      savedCouponIds: string[];
      addedCount: number;
      updatedCount: number;
      restoredImageCount: number;
    }
  | { status: "canceled" }
  | { status: "error"; message: string };

function buildBackupFileName(): string {
  const datePart = new Date().toISOString().slice(0, 10);
  return `kupongo-kartyatarca-${datePart}.json`;
}

function isUserCanceledError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes("cancel") || msg.includes("abort") || msg.includes("dismiss");
}

function downloadJsonOnWeb(fileName: string, content: string): void {
  if (typeof document === "undefined" || typeof Blob === "undefined") {
    throw new Error("A böngésző nem támogatja a fájlletöltést.");
  }
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function pickJsonTextOnWeb(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") {
      reject(new Error("A böngésző nem támogatja a fájlválasztást."));
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.style.display = "none";

    let settled = false;
    const cleanup = () => {
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
    };
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };

    input.addEventListener("cancel", () => finish(null));
    input.addEventListener("change", async () => {
      const selected = input.files?.[0];
      if (!selected) {
        finish(null);
        return;
      }
      try {
        const text = await selected.text();
        finish(text);
      } catch {
        if (!settled) {
          settled = true;
          cleanup();
          reject(new Error("Nem sikerült beolvasni a kiválasztott mentésfájlt."));
        }
      }
    });

    document.body.appendChild(input);
    input.click();
  });
}

export async function exportWalletBackupToFile(
  cards: LoyaltyCard[],
  savedCouponIds: string[]
): Promise<WalletBackupExportResult> {
  const realCards = cards.filter((card) => card.isDemo !== true);
  if (realCards.length === 0 && savedCouponIds.length === 0) {
    return {
      status: "error",
      message: "Nincs még saját hűségkártya vagy mentett kupon, amit ki lehetne menteni.",
    };
  }

  try {
    let imageCount = 0;
    const serializedCards: KupongoWalletBackupCard[] = [];
    for (const card of realCards) {
      const imageDataUrl = await exportStoredLoyaltyImageAsDataUrl(
        card.imageUri,
        card.imageMimeType
      );
      if (imageDataUrl) {
        imageCount += 1;
      }
      serializedCards.push({
        id: card.id,
        brandName: card.brandName,
        brandShort: card.brandShort,
        cardNumber: card.cardNumber,
        imageDataUrl,
        imageMimeType: card.imageMimeType,
        imageFileName: card.imageFileName,
        accentHex: card.accentHex,
        matchKeywords: card.matchKeywords,
        note: card.note,
        createdAtIso: card.createdAtIso,
        updatedAtIso: card.updatedAtIso,
      });
    }

    const fileName = buildBackupFileName();
    const jsonText = serializeWalletBackup(serializedCards, savedCouponIds);

    if (Platform.OS === "web") {
      downloadJsonOnWeb(fileName, jsonText);
      return {
        status: "exported",
        fileName,
        cardCount: serializedCards.length,
        imageCount,
      };
    }

    const targetDir = await Directory.pickDirectoryAsync();
    const destFile = targetDir.createFile(fileName, "application/json");
    await destFile.write(jsonText, { encoding: "utf8" });
    return {
      status: "exported",
      fileName,
      cardCount: serializedCards.length,
      imageCount,
    };
  } catch (err) {
    if (isUserCanceledError(err)) {
      return { status: "canceled" };
    }
    return {
      status: "error",
      message:
        err instanceof Error
          ? err.message
          : "Nem sikerült elmenteni a kártyatárca biztonsági mentését.",
    };
  }
}

export async function importWalletBackupFromFile(
  existingCards: LoyaltyCard[],
  existingSavedCouponIds: string[]
): Promise<WalletBackupImportResult> {
  try {
    let rawText: string | null = null;
    if (Platform.OS === "web") {
      rawText = await pickJsonTextOnWeb();
      if (rawText === null) {
        return { status: "canceled" };
      }
    } else {
      const picked = await File.pickFileAsync({
        multipleFiles: false,
        mimeTypes: ["application/json", "text/plain", "*/*"],
      });
      if (picked.canceled || !picked.result) {
        return { status: "canceled" };
      }
      rawText = await picked.result.text();
    }

    const parsed = parseWalletBackup(rawText);
    if (!parsed.ok) {
      return { status: "error", message: parsed.error };
    }

    let restoredImageCount = 0;
    const restoredCards: LoyaltyCard[] = [];
    for (const item of parsed.backup.cards) {
      let imageUri: string | undefined;
      if (item.imageDataUrl) {
        imageUri = await restoreLoyaltyImageFromDataUrl(
          item.imageDataUrl,
          item.id,
          item.imageMimeType
        );
        restoredImageCount += 1;
      }
      restoredCards.push({
        id: item.id,
        brandName: item.brandName,
        brandShort: item.brandShort,
        cardNumber: item.cardNumber,
        imageUri,
        imageMimeType: item.imageMimeType,
        imageFileName: item.imageFileName,
        accentHex: item.accentHex,
        matchKeywords: item.matchKeywords,
        note: item.note,
        createdAtIso: item.createdAtIso,
        updatedAtIso: item.updatedAtIso ?? new Date().toISOString(),
        isDemo: false,
      });
    }

    const { merged, addedCount, updatedCount } = mergeRestoredCards(
      existingCards,
      restoredCards
    );
    const mergedSavedCouponIds = Array.from(
      new Set([...existingSavedCouponIds, ...parsed.backup.savedCouponIds])
    );

    return {
      status: "imported",
      cards: merged,
      savedCouponIds: mergedSavedCouponIds,
      addedCount,
      updatedCount,
      restoredImageCount,
    };
  } catch (err) {
    if (isUserCanceledError(err)) {
      return { status: "canceled" };
    }
    return {
      status: "error",
      message:
        err instanceof Error
          ? err.message
          : "Nem sikerült visszaállítani a kártyatárca mentését.",
    };
  }
}
