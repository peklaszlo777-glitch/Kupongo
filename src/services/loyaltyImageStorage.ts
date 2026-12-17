import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const CARD_DIR_NAME = "kupongo-loyalty-cards";
const WEB_IDB_NAME = "kupongo_loyalty_media_v1";
const WEB_IDB_STORE = "card_images";
const WEB_IDB_PREFIX = "kupongo-idb://";

const webUriMemoryCache = new Map<string, string>();

function inferExtension(uri: string, mimeType?: string): string {
  const mime = (mimeType || "").toLowerCase();
  if (mime.includes("png")) return ".png";
  if (mime.includes("webp")) return ".webp";
  if (mime.includes("heic")) return ".heic";
  if (mime.includes("jpeg") || mime.includes("jpg")) return ".jpg";

  const cleanUri = uri.split("?")[0].split("#")[0];
  const match = cleanUri.match(/\.([a-zA-Z0-9]{2,5})$/);
  if (match) {
    return `.${match[1].toLowerCase()}`;
  }
  return ".png";
}

function openWebImageDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(WEB_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(WEB_IDB_STORE)) {
          db.createObjectStore(WEB_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putWebImageDataUrl(key: string, dataUrl: string): Promise<boolean> {
  const db = await openWebImageDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WEB_IDB_STORE, "readwrite");
      tx.objectStore(WEB_IDB_STORE).put(dataUrl, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function getWebImageDataUrl(key: string): Promise<string | null> {
  if (webUriMemoryCache.has(key)) {
    return webUriMemoryCache.get(key) ?? null;
  }
  const db = await openWebImageDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WEB_IDB_STORE, "readonly");
      const req = tx.objectStore(WEB_IDB_STORE).get(key);
      req.onsuccess = () => {
        const val = typeof req.result === "string" ? req.result : null;
        if (val) webUriMemoryCache.set(key, val);
        resolve(val);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function deleteWebImageDataUrl(key: string): Promise<void> {
  webUriMemoryCache.delete(key);
  const db = await openWebImageDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(WEB_IDB_STORE, "readwrite");
      tx.objectStore(WEB_IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function sourceUriToDataUrl(sourceUri: string): Promise<string> {
  if (sourceUri.startsWith("data:")) {
    return sourceUri;
  }
  const res = await fetch(sourceUri);
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Nem sikerült beolvasni a kiválasztott képfájlt."));
      }
    };
    reader.onerror = () => reject(new Error("Nem sikerült beolvasni a képfájlt."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Stores the original image/screenshot verbatim without resizing, compressing,
 * redrawing, or regenerating any barcode.
 */
export async function persistOriginalLoyaltyImage(
  sourceUri: string,
  cardId: string,
  mimeType?: string
): Promise<string> {
  if (!sourceUri) {
    throw new Error("Hiányzó képforrás.");
  }

  if (Platform.OS === "web") {
    if (sourceUri.startsWith(WEB_IDB_PREFIX)) {
      return sourceUri;
    }
    const dataUrl = await sourceUriToDataUrl(sourceUri);
    const idbKey = `${cardId}-${Date.now()}`;
    const stored = await putWebImageDataUrl(idbKey, dataUrl);
    if (stored) {
      webUriMemoryCache.set(idbKey, dataUrl);
      return `${WEB_IDB_PREFIX}${idbKey}`;
    }
    return dataUrl;
  }

  const cardsDir = new Directory(Paths.document, CARD_DIR_NAME);
  cardsDir.create({ intermediates: true, idempotent: true });

  const ext = inferExtension(sourceUri, mimeType);
  const destName = `${cardId}-${Date.now()}${ext}`;
  const destFile = new File(cardsDir, destName);
  const srcFile = new File(sourceUri);

  // If the picked asset already lives inside our owned persistent directory, keep it
  if (sourceUri === destFile.uri) {
    return destFile.uri;
  }

  await srcFile.copy(destFile, { overwrite: true });
  return destFile.uri;
}

/**
 * Resolves a stored loyalty image URI for <Image source={{ uri }} /> rendering.
 * On web, translates internal IndexedDB keys back to the exact original data URL.
 */
export async function resolveLoyaltyImageUri(
  storedUri?: string | null
): Promise<string | null> {
  if (!storedUri) return null;
  if (Platform.OS === "web" && storedUri.startsWith(WEB_IDB_PREFIX)) {
    const key = storedUri.slice(WEB_IDB_PREFIX.length);
    return await getWebImageDataUrl(key);
  }
  return storedUri;
}

function inferMimeFromUri(uri: string, mimeType?: string): string {
  if (mimeType && mimeType.startsWith("image/")) {
    return mimeType;
  }
  const clean = uri.split("?")[0].split("#")[0].toLowerCase();
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".heic")) return "image/heic";
  return "image/png";
}

/**
 * Exports a stored loyalty card image as a self-contained data URL for backup files.
 */
export async function exportStoredLoyaltyImageAsDataUrl(
  storedUri?: string | null,
  mimeType?: string
): Promise<string | null> {
  if (!storedUri) return null;

  try {
    if (storedUri.startsWith("data:image/")) {
      return storedUri;
    }

    if (Platform.OS === "web") {
      if (storedUri.startsWith(WEB_IDB_PREFIX)) {
        const key = storedUri.slice(WEB_IDB_PREFIX.length);
        return await getWebImageDataUrl(key);
      }
      return await sourceUriToDataUrl(storedUri);
    }

    const file = new File(storedUri);
    if (!file.exists) {
      return null;
    }
    const base64 = await file.base64();
    if (!base64) {
      return null;
    }
    const mime = inferMimeFromUri(storedUri, mimeType);
    return `data:${mime};base64,${base64}`;
  } catch {
    return null;
  }
}

/**
 * Restores a loyalty card image from a backup data URL into Kupongo's persistent storage.
 */
export async function restoreLoyaltyImageFromDataUrl(
  dataUrl: string,
  cardId: string,
  mimeType?: string
): Promise<string> {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Érvénytelen mentett kártyakép formátum.");
  }
  const detectedMime = mimeType && mimeType.startsWith("image/") ? mimeType : match[1];
  const base64Payload = match[2];

  if (Platform.OS === "web") {
    return await persistOriginalLoyaltyImage(dataUrl, cardId, detectedMime);
  }

  const cardsDir = new Directory(Paths.document, CARD_DIR_NAME);
  cardsDir.create({ intermediates: true, idempotent: true });

  const ext = inferExtension("", detectedMime);
  const destName = `${cardId}-${Date.now()}${ext}`;
  const destFile = new File(cardsDir, destName);
  destFile.create({ intermediates: true, overwrite: true });
  await destFile.write(base64Payload, { encoding: "base64" });
  return destFile.uri;
}

/**
 * Deletes only images owned by Kupongo's persistent loyalty storage.
 */
export async function deleteStoredLoyaltyImage(storedUri?: string | null): Promise<void> {
  if (!storedUri) return;

  if (Platform.OS === "web") {
    if (storedUri.startsWith(WEB_IDB_PREFIX)) {
      const key = storedUri.slice(WEB_IDB_PREFIX.length);
      await deleteWebImageDataUrl(key);
    }
    return;
  }

  try {
    const cardsDir = new Directory(Paths.document, CARD_DIR_NAME);
    if (!storedUri.startsWith(cardsDir.uri)) {
      return;
    }
    const file = new File(storedUri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore cleanup errors for missing files
  }
}
