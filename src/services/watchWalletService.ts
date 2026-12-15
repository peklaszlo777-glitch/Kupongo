import { RetailStore, StoreCoupon } from "../types/coupon";

export interface ApplePkPassManifest {
  formatVersion: 1;
  passTypeIdentifier: string;
  serialNumber: string;
  organizationName: "Kupongo";
  description: string;
  backgroundColor: string;
  foregroundColor: string;
  labelColor: string;
  relevantLocations: Array<{
    latitude: number;
    longitude: number;
    relevantText: string;
  }>;
  barcodes: Array<{
    format: "PKBarcodeFormatCode128";
    message: string;
    messageEncoding: "iso-8859-1";
    altText: string;
  }>;
  storeCard: {
    headerFields: Array<{ key: string; label: string; value: string }>;
    primaryFields: Array<{ key: string; label: string; value: string }>;
    secondaryFields: Array<{ key: string; label: string; value: string }>;
  };
}

export interface GoogleWalletPassObject {
  id: string;
  issuerName: "Kupongo";
  programName: string;
  state: "ACTIVE";
  hexBackgroundColor: string;
  locations: Array<{
    latitude: number;
    longitude: number;
  }>;
  barcode: {
    type: "CODE_128";
    value: string;
    alternateText: string;
  };
}

export function buildAppleWalletPass(
  store: RetailStore,
  coupon?: StoreCoupon | null
): ApplePkPassManifest {
  const top = coupon ?? store.coupons[0] ?? null;
  const hasCoupons = store.coupons.length > 0;
  const relevantText = top
    ? `KUPONGO: ${store.name} · ${top.discountBadge} (${top.code})`
    : `KUPONGO: ${store.name} · Jelenleg nincs aktív kupon`;

  return {
    formatVersion: 1,
    passTypeIdentifier: "pass.hu.kupongo.store",
    serialNumber: `kupongo-${store.id}`,
    organizationName: "Kupongo",
    description: `Kupongo — ${store.name}`,
    backgroundColor: "rgb(14, 16, 28)",
    foregroundColor: "rgb(245, 243, 247)",
    labelColor: "rgb(70, 191, 168)",
    relevantLocations: [
      {
        latitude: store.lat,
        longitude: store.lng,
        relevantText,
      },
    ],
    barcodes:
      top?.barcodeDigits && top.barcodeDigits.trim()
        ? [
            {
              format: "PKBarcodeFormatCode128",
              message: top.barcodeDigits.trim(),
              messageEncoding: "iso-8859-1",
              altText: top.code,
            },
          ]
        : [],
    storeCard: {
      headerFields: [
        {
          key: "status",
          label: "ÁLLAPOT",
          value: hasCoupons ? `${store.coupons.length} KUPON` : "NINCS",
        },
      ],
      primaryFields: [
        {
          key: "headline",
          label: store.mallName,
          value: top ? top.discountBadge : "Nincs akció",
        },
      ],
      secondaryFields: [
        {
          key: "code",
          label:
            top?.redemptionType === "app_redirect" ? "HIVATALOS APP" : "KUPONKÓD",
          value: top ? top.appName || top.code : "-",
        },
        {
          key: "expires",
          label: "ÉRVÉNYES",
          value: top ? top.expiresLabel : "-",
        },
      ],
    },
  };
}

export function buildGoogleWalletPass(
  store: RetailStore,
  coupon?: StoreCoupon | null
): GoogleWalletPassObject {
  const top = coupon ?? store.coupons[0] ?? null;
  const barcodeValue = top?.barcodeDigits?.trim() || top?.officialUrl || store.id.toUpperCase();
  return {
    id: `hu.kupongo.${store.id}`,
    issuerName: "Kupongo",
    programName: store.name,
    state: "ACTIVE",
    hexBackgroundColor: "#0D0B1A",
    locations: [
      {
        latitude: store.lat,
        longitude: store.lng,
      },
    ],
    barcode: {
      type: "CODE_128",
      value: barcodeValue,
      alternateText: top?.appName || top?.code || store.name,
    },
  };
}
