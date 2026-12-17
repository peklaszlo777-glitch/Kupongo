import type { LoyaltyCard } from "../types/coupon";

export const WALLET_BACKUP_FORMAT = "kupongo-wallet-backup" as const;
export const WALLET_BACKUP_VERSION = 1 as const;
const MAX_BACKUP_CARDS = 200;
const MAX_IMAGE_DATA_URL_LENGTH = 12_000_000;

export interface KupongoWalletBackupCard {
  id: string;
  brandName: string;
  brandShort: string;
  cardNumber?: string;
  imageDataUrl?: string | null;
  imageMimeType?: string;
  imageFileName?: string;
  accentHex: string;
  matchKeywords: string[];
  note: string;
  createdAtIso: string;
  updatedAtIso?: string;
}

export interface KupongoWalletBackupV1 {
  format: typeof WALLET_BACKUP_FORMAT;
  version: typeof WALLET_BACKUP_VERSION;
  exportedAtIso: string;
  cards: KupongoWalletBackupCard[];
  savedCouponIds: string[];
}

export type ParseWalletBackupResult =
  | { ok: true; backup: KupongoWalletBackupV1 }
  | { ok: false; error: string };

function sanitizeShortString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function sanitizeAccentHex(value: unknown): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return "#3FD0B8";
}

export function serializeWalletBackup(
  cards: KupongoWalletBackupCard[],
  savedCouponIds: string[] = [],
  exportedAtIso: string = new Date().toISOString()
): string {
  const cleanSavedIds = Array.from(
    new Set(
      savedCouponIds
        .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
        .map((id) => id.trim().slice(0, 120))
    )
  ).slice(0, 500);

  const payload: KupongoWalletBackupV1 = {
    format: WALLET_BACKUP_FORMAT,
    version: WALLET_BACKUP_VERSION,
    exportedAtIso,
    cards: cards.slice(0, MAX_BACKUP_CARDS),
    savedCouponIds: cleanSavedIds,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseWalletBackup(rawJson: string): ParseWalletBackupResult {
  if (typeof rawJson !== "string" || !rawJson.trim()) {
    return { ok: false, error: "A kiválasztott mentésfájl üres." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: "A fájl nem érvényes JSON formátumú Kupongo-mentés.",
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Érvénytelen mentésfájl-szerkezet." };
  }

  const record = parsed as Record<string, unknown>;
  if (record.format !== WALLET_BACKUP_FORMAT) {
    return {
      ok: false,
      error: "Ez a fájl nem Kupongo kártyatárca-mentés.",
    };
  }
  if (record.version !== WALLET_BACKUP_VERSION) {
    return {
      ok: false,
      error: "Nem támogatott mentésverzió. Frissítsd a Kupongo alkalmazást!",
    };
  }
  if (!Array.isArray(record.cards)) {
    return { ok: false, error: "A mentésből hiányzik a kártyák listája." };
  }
  if (record.cards.length > MAX_BACKUP_CARDS) {
    return {
      ok: false,
      error: `A mentés túl sok kártyát tartalmaz (max. ${MAX_BACKUP_CARDS}).`,
    };
  }

  const cards: KupongoWalletBackupCard[] = [];
  for (const item of record.cards) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: "Sérült kártyabejegyzés található a mentésben." };
    }
    const c = item as Record<string, unknown>;
    const id = sanitizeShortString(c.id, 120);
    const brandName = sanitizeShortString(c.brandName, 120);
    if (!id || !brandName) {
      return {
        ok: false,
        error: "Hiányos kártyaadat (azonosító vagy márkanév) a mentésben.",
      };
    }

    let imageDataUrl: string | null | undefined = null;
    if (typeof c.imageDataUrl === "string" && c.imageDataUrl.trim()) {
      const candidate = c.imageDataUrl.trim();
      if (
        !candidate.startsWith("data:image/") ||
        !candidate.includes(";base64,") ||
        candidate.length > MAX_IMAGE_DATA_URL_LENGTH
      ) {
        return {
          ok: false,
          error: `Érvénytelen kártyakép a(z) ${brandName} kártyánál.`,
        };
      }
      imageDataUrl = candidate;
    }

    const brandShort =
      sanitizeShortString(c.brandShort, 8) ||
      brandName.replace(/[^A-Za-z0-9ÁÉÍÓÖŐÚÜŰ]/g, "").slice(0, 2).toUpperCase() ||
      "KK";

    const rawKeywords = Array.isArray(c.matchKeywords)
      ? c.matchKeywords
          .filter((k): k is string => typeof k === "string" && k.trim().length > 0)
          .map((k) => k.trim().toLowerCase().slice(0, 60))
          .slice(0, 12)
      : [];

    const matchKeywords =
      rawKeywords.length > 0 ? rawKeywords : [brandName.toLowerCase()];

    const cardNumber = sanitizeShortString(c.cardNumber, 120) || undefined;
    const imageMimeType = sanitizeShortString(c.imageMimeType, 60) || undefined;
    const imageFileName = sanitizeShortString(c.imageFileName, 160) || undefined;
    const note = sanitizeShortString(c.note, 300);
    const createdAtIso =
      sanitizeShortString(c.createdAtIso, 60) || new Date().toISOString();
    const updatedAtIso = sanitizeShortString(c.updatedAtIso, 60) || undefined;

    cards.push({
      id,
      brandName,
      brandShort,
      cardNumber,
      imageDataUrl,
      imageMimeType,
      imageFileName,
      accentHex: sanitizeAccentHex(c.accentHex),
      matchKeywords,
      note,
      createdAtIso,
      updatedAtIso,
    });
  }

  const savedCouponIds = Array.isArray(record.savedCouponIds)
    ? Array.from(
        new Set(
          record.savedCouponIds
            .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 120))
        )
      ).slice(0, 500)
    : [];

  const exportedAtIso =
    sanitizeShortString(record.exportedAtIso, 60) || new Date().toISOString();

  return {
    ok: true,
    backup: {
      format: WALLET_BACKUP_FORMAT,
      version: WALLET_BACKUP_VERSION,
      exportedAtIso,
      cards,
      savedCouponIds,
    },
  };
}

export function mergeRestoredCards(
  existingCards: LoyaltyCard[],
  restoredCards: LoyaltyCard[]
): {
  merged: LoyaltyCard[];
  addedCount: number;
  updatedCount: number;
} {
  const realExisting = existingCards.filter((card) => card.isDemo !== true);
  const byId = new Map<string, LoyaltyCard>();
  for (const card of realExisting) {
    byId.set(card.id, card);
  }

  let addedCount = 0;
  let updatedCount = 0;
  for (const incoming of restoredCards) {
    if (incoming.isDemo === true) continue;
    if (byId.has(incoming.id)) {
      updatedCount += 1;
    } else {
      addedCount += 1;
    }
    byId.set(incoming.id, { ...incoming, isDemo: false });
  }

  const merged = Array.from(byId.values()).sort((a, b) =>
    (b.updatedAtIso ?? b.createdAtIso).localeCompare(a.updatedAtIso ?? a.createdAtIso)
  );
  return { merged, addedCount, updatedCount };
}
