import { Linking, Platform } from "react-native";

import { LOYALTY_BRAND_PRESETS } from "../data/malls";
import { LoyaltyCard, StoreCoupon } from "../types/coupon";

export interface ChainRedirectTarget {
  chainId: string;
  appName: string;
  officialUrl: string;
  playStoreUrl?: string;
  appStoreUrl?: string;
  loyaltyPresetName?: string;
  keywords: string[];
}

export const CHAIN_REDIRECT_REGISTRY: ChainRedirectTarget[] = [
  {
    chainId: "mol",
    appName: "MOL Move",
    officialUrl: "https://molmove.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.mol.move",
    appStoreUrl: "https://apps.apple.com/hu/app/mol-move-%C3%BCzemanyag-matrica/id1572612950",
    loyaltyPresetName: "MOL Move",
    keywords: ["mol", "fresh corner"],
  },
  {
    chainId: "shell",
    appName: "Shell App (ClubSmart)",
    officialUrl: "https://www.shell.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.shell.sitibv.retail",
    appStoreUrl: "https://apps.apple.com/hu/app/shell/id1464649113",
    loyaltyPresetName: "Shell ClubSmart",
    keywords: ["shell", "clubsmart"],
  },
  {
    chainId: "omv",
    appName: "OMV MyStation",
    officialUrl: "https://www.omv.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.comarch.clm.mobileapp.omvhu",
    appStoreUrl: "https://apps.apple.com/hu/app/omv-mystation-magyarorsz%C3%A1gon/id6754870809",
    loyaltyPresetName: "SuperShop",
    keywords: ["omv", "mystation", "supershop"],
  },
  {
    chainId: "rossmann",
    appName: "Rossmann+ App",
    officialUrl: "https://shop.rossmann.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=bitnet.hu.rossmann",
    appStoreUrl: "https://apps.apple.com/hu/app/rossmann/id1121545908",
    loyaltyPresetName: "Rossmann+",
    keywords: ["rossmann"],
  },
  {
    chainId: "dm",
    appName: "Mein dm App (Active Beauty)",
    officialUrl: "https://www.dm.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=de.dm.meindm.android",
    appStoreUrl: "https://apps.apple.com/hu/app/mein-dm/id1186271926",
    loyaltyPresetName: "dm Active Beauty",
    keywords: ["dm", "active beauty"],
  },
  {
    chainId: "lidl",
    appName: "Lidl Plus",
    officialUrl: "https://www.lidl.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.lidl.eci.lidlplus",
    appStoreUrl: "https://apps.apple.com/hu/app/lidl-plus/id1238611143",
    loyaltyPresetName: "Lidl Plus",
    keywords: ["lidl"],
  },
  {
    chainId: "spar",
    appName: "MySPAR",
    officialUrl: "https://www.spar.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.spar.mobile",
    appStoreUrl: "https://apps.apple.com/hu/app/myspar/id1438523115",
    loyaltyPresetName: "SuperShop",
    keywords: ["interspar", "spar", "myspar"],
  },
  {
    chainId: "tesco",
    appName: "Tesco Clubcard",
    officialUrl: "https://tesco.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.tesco.clubcard",
    appStoreUrl: "https://apps.apple.com/hu/app/tesco-clubcard-magyarorsz%C3%A1g/id1033587426",
    loyaltyPresetName: "Tesco Clubcard",
    keywords: ["tesco", "clubcard"],
  },
  {
    chainId: "auchan",
    appName: "OkosAuchan",
    officialUrl: "https://www.auchan.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.auchan.okauchan",
    appStoreUrl: "https://apps.apple.com/hu/app/okauchan/id1633448692",
    loyaltyPresetName: "OkosAuchan",
    keywords: ["auchan", "okauchan", "bizalom"],
  },
  {
    chainId: "penny",
    appName: "PENNY Magyarország",
    officialUrl: "https://www.penny.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.penny.app",
    appStoreUrl: "https://apps.apple.com/hu/app/penny-magyarorsz%C3%A1g/id1548691700",
    loyaltyPresetName: "PENNY Kártya",
    keywords: ["penny"],
  },
  {
    chainId: "aldi",
    appName: "ALDI Magyarország",
    officialUrl: "https://www.aldi.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=de.apptiv.business.android.aldi_hu",
    keywords: ["aldi"],
  },
  {
    chainId: "mcdonalds",
    appName: "McDonald's / MyMeki",
    officialUrl: "https://www.mcdonalds.com/hu/hu-hu.html",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.mcdonalds.mobileapp",
    appStoreUrl: "https://apps.apple.com/hu/app/mcdonalds/id1217507712",
    keywords: ["mcdonald", "meki", "mymeki"],
  },
  {
    chainId: "burgerking",
    appName: "BURGER KING Magyarország",
    officialUrl: "https://www.burgerking.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.expremio.burgerking",
    appStoreUrl: "https://apps.apple.com/hu/app/burger-king-magyarorsz%C3%A1g/id1427220042",
    keywords: ["burger king"],
  },
  {
    chainId: "kfc",
    appName: "KFC Magyarország",
    officialUrl: "https://kfc.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.kfc_hu",
    appStoreUrl: "https://apps.apple.com/hu/app/kfc-magyarorsz%C3%A1g/id1358657152",
    keywords: ["kfc"],
  },
  {
    chainId: "starbucks",
    appName: "Starbucks Hungary",
    officialUrl: "https://www.starbucks.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.starbucks.hu",
    appStoreUrl: "https://apps.apple.com/hu/app/starbucks-hungary/id6788126256",
    keywords: ["starbucks"],
  },
  {
    chainId: "hm",
    appName: "H&M App",
    officialUrl: "https://www2.hm.com/hu_hu/index.html",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.hm.goe",
    appStoreUrl: "https://apps.apple.com/hu/app/h-m/id834465911",
    keywords: ["h&m", "hm"],
  },
  {
    chainId: "decathlon",
    appName: "Decathlon App",
    officialUrl: "https://www.decathlon.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.decathlon.app",
    appStoreUrl: "https://apps.apple.com/hu/app/decathlon-shopping/id1168607403",
    loyaltyPresetName: "Decathlon",
    keywords: ["decathlon"],
  },
  {
    chainId: "hervis",
    appName: "Hervis Sports",
    officialUrl: "https://www.hervis.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.hervis.sports",
    appStoreUrl: "https://apps.apple.com/hu/app/hervis-sports/id1634158949",
    keywords: ["hervis"],
  },
  {
    chainId: "ikea",
    appName: "IKEA App (Family)",
    officialUrl: "https://www.ikea.com/hu/hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.ingka.ikea.app",
    appStoreUrl: "https://apps.apple.com/hu/app/ikea/id1452164827",
    loyaltyPresetName: "IKEA Family",
    keywords: ["ikea"],
  },
  {
    chainId: "obi",
    appName: "heyOBI",
    officialUrl: "https://www.obi.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=de.obi.app",
    appStoreUrl: "https://apps.apple.com/hu/app/heyobi-%C3%B6tlett%C5%91l-a-megold%C3%A1sig/id1331431911",
    loyaltyPresetName: "heyOBI",
    keywords: ["obi", "heyobi"],
  },
  {
    chainId: "praktiker",
    appName: "Praktiker Magyarország",
    officialUrl: "https://www.praktiker.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.praktiker",
    appStoreUrl: "https://apps.apple.com/hu/app/praktiker-magyarorsz%C3%A1g/id1351274504",
    keywords: ["praktiker"],
  },
  {
    chainId: "fressnapf",
    appName: "Fressnapf HU",
    officialUrl: "https://www.fressnapf.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.appsy.fressnapf",
    appStoreUrl: "https://apps.apple.com/hu/app/fressnapf/id6747644109",
    keywords: ["fressnapf"],
  },
  {
    chainId: "benu",
    appName: "BENU Gyógyszertár",
    officialUrl: "https://benu.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.benu.plus.mobilapp.benu_mobil",
    loyaltyPresetName: "BENU Hűség",
    keywords: ["benu"],
  },
  {
    chainId: "mediamarkt",
    appName: "MediaMarkt Hungary",
    officialUrl: "https://www.mediamarkt.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.com.media.markt",
    keywords: ["mediamarkt", "media markt"],
  },
  {
    chainId: "alza",
    appName: "Alza App",
    officialUrl: "https://www.alza.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=cz.alza.eshop",
    appStoreUrl: "https://apps.apple.com/hu/app/alza/id582287621",
    keywords: ["alza"],
  },
  {
    chainId: "emag",
    appName: "eMAG App",
    officialUrl: "https://www.emag.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=ro.emag.android",
    appStoreUrl: "https://apps.apple.com/hu/app/emag-cump%C4%83r%C4%83turi-online/id935571974",
    keywords: ["emag"],
  },
  {
    chainId: "sinsay",
    appName: "Sinsay App",
    officialUrl: "https://www.sinsay.com/hu/hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.lppsa.app.sinsay",
    appStoreUrl: "https://apps.apple.com/hu/app/sinsay-divat-%C3%A9s-v%C3%A1s%C3%A1rl%C3%A1s/id1576646753",
    keywords: ["sinsay"],
  },
  {
    chainId: "reserved",
    appName: "Reserved App",
    officialUrl: "https://www.reserved.com/hu/hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.lppsa.app.reserved",
    appStoreUrl: "https://apps.apple.com/hu/app/reserved/id1523036280",
    keywords: ["reserved"],
  },
  {
    chainId: "cropp",
    appName: "Cropp App",
    officialUrl: "https://www.cropp.com/hu/hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.lppsa.app.cropp",
    keywords: ["cropp"],
  },
  {
    chainId: "mohito",
    appName: "MOHITO App",
    officialUrl: "https://www.mohito.com/hu/hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.lppsa.app.mohito",
    keywords: ["mohito"],
  },
  {
    chainId: "ccc",
    appName: "CCC Klub App",
    officialUrl: "https://ccc.eu/hu",
    playStoreUrl: "https://play.google.com/store/apps/details?id=eu.ccc.mobile",
    appStoreUrl: "https://apps.apple.com/hu/app/ccc-shoes-bags-fashion/id1361922993",
    keywords: ["ccc"],
  },
  {
    chainId: "deichmann",
    appName: "DEICHMANN App",
    officialUrl: "https://www.deichmann.com/hu-hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.deichmann.deichmannapp",
    appStoreUrl: "https://apps.apple.com/hu/app/deichmann-footwear/id634957574",
    keywords: ["deichmann"],
  },
  {
    chainId: "ecipo",
    appName: "MODIVO / ecipo App",
    officialUrl: "https://ecipo.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=pl.modivo.modivoapp",
    appStoreUrl: "https://apps.apple.com/hu/app/modivo-clothing-shoes/id1498122497",
    keywords: ["ecipo", "modivo"],
  },
  {
    chainId: "libri",
    appName: "Libri App",
    officialUrl: "https://www.libri.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.libri.app",
    keywords: ["libri"],
  },
  {
    chainId: "douglas",
    appName: "Douglas.hu",
    officialUrl: "https://www.douglas.hu/",
    keywords: ["douglas"],
  },
  {
    chainId: "moemax",
    appName: "Mömax.hu",
    officialUrl: "https://www.moemax.hu/",
    keywords: ["moemax", "momax", "mömax"],
  },
  {
    chainId: "mountex",
    appName: "Mountex.hu",
    officialUrl: "https://www.mountex.hu/",
    keywords: ["mountex"],
  },
  {
    chainId: "diego",
    appName: "DIEGO.hu",
    officialUrl: "https://www.diego.hu/",
    keywords: ["diego"],
  },
  {
    chainId: "euronics",
    appName: "Euronics.hu",
    officialUrl: "https://www.euronics.hu/",
    keywords: ["euronics"],
  },
  {
    chainId: "jysk",
    appName: "JYSK.hu",
    officialUrl: "https://jysk.hu/",
    keywords: ["jysk"],
  },
  {
    chainId: "pepco",
    appName: "Pepco.hu",
    officialUrl: "https://pepco.hu/",
    keywords: ["pepco"],
  },
];

function normalizeBrandText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function findChainRedirect(storeNameOrBrand: string): ChainRedirectTarget | null {
  const norm = normalizeBrandText(storeNameOrBrand);
  if (!norm) return null;

  for (const item of CHAIN_REDIRECT_REGISTRY) {
    if (
      item.keywords.some((kw) => {
        const cleanKw = normalizeBrandText(kw);
        const escaped = cleanKw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(norm);
      })
    ) {
      return item;
    }
  }
  return null;
}

export function inferLoyaltyPresetForStore(storeName: string): string | null {
  const redirect = findChainRedirect(storeName);
  if (redirect?.loyaltyPresetName) {
    return redirect.loyaltyPresetName;
  }
  const norm = normalizeBrandText(storeName);
  if (!norm) return null;

  const matched = LOYALTY_BRAND_PRESETS.find((p) =>
    p.matchKeywords.some((kw) => norm.includes(normalizeBrandText(kw)))
  );
  return matched ? matched.brandName : null;
}

export function isDemoLoyaltyCard(card: LoyaltyCard | null | undefined): boolean {
  if (!card) return false;
  return Boolean(card.isDemo) || card.id.endsWith("-demo");
}

export type PlatformKind = "android" | "ios" | "web";

export function detectClientPlatform(): PlatformKind {
  if (Platform.OS === "android") return "android";
  if (Platform.OS === "ios") return "ios";

  if (typeof navigator !== "undefined" && navigator.userAgent) {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return "android";
    if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  }
  return "web";
}

export interface RedirectDestination {
  url: string;
  label: string;
  subLabel: string;
  targetKind: "play_store" | "app_store" | "web";
}

export function resolveRedirectDestination(
  coupon: Pick<
    StoreCoupon,
    "appName" | "officialUrl" | "playStoreUrl" | "appStoreUrl" | "redemptionType"
  >,
  storeName?: string
): RedirectDestination | null {
  const chainFallback = storeName ? findChainRedirect(storeName) : null;
  const appName = coupon.appName || chainFallback?.appName || storeName || "Hivatalos app";
  const playStoreUrl = coupon.playStoreUrl || chainFallback?.playStoreUrl;
  const appStoreUrl = coupon.appStoreUrl || chainFallback?.appStoreUrl;
  const officialUrl = coupon.officialUrl || chainFallback?.officialUrl;

  const platform = detectClientPlatform();
  const isAppMode = coupon.redemptionType === "app_redirect";

  if (platform === "android" && playStoreUrl) {
    return {
      url: playStoreUrl,
      label: isAppMode
        ? `📲 ${appName} megnyitása / letöltése ↗`
        : `📱 ${appName} (Google Play) ↗`,
      subLabel:
        "Ha telepítve van az app, a Google Play-en azonnal megjelenik a Megnyitás gomb!",
      targetKind: "play_store",
    };
  }

  if (platform === "ios" && appStoreUrl) {
    return {
      url: appStoreUrl,
      label: isAppMode
        ? `📲 ${appName} megnyitása / letöltése ↗`
        : `📱 ${appName} (App Store) ↗`,
      subLabel:
        "Ha telepítve van az app, az App Store-ban azonnal megnyitható!",
      targetKind: "app_store",
    };
  }

  if (officialUrl) {
    return {
      url: officialUrl,
      label: isAppMode
        ? `🌐 ${appName} hivatalos oldal / letöltés ↗`
        : `🌐 Webshop / Ajánlat megnyitása ↗`,
      subLabel: isAppMode
        ? "Hivatalos céges oldalra irányít (telefonos böngészőben Play / App Store áruház nyílik)."
        : "Hivatalos webáruház / ajánlati oldal megnyitása új lapon.",
      targetKind: "web",
    };
  }

  if (playStoreUrl) {
    return {
      url: playStoreUrl,
      label: `📲 ${appName} (Google Play) ↗`,
      subLabel: "Hivatalos Android áruházi oldal megnyitása.",
      targetKind: "play_store",
    };
  }

  if (appStoreUrl) {
    return {
      url: appStoreUrl,
      label: `📲 ${appName} (App Store) ↗`,
      subLabel: "Hivatalos iPhone/iPad áruházi oldal megnyitása.",
      targetKind: "app_store",
    };
  }

  return null;
}

export async function openExternalTarget(url: string): Promise<boolean> {
  const trimmed = (url || "").trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return false;
  }

  try {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const opened = window.open(trimmed, "_blank", "noopener,noreferrer");
      if (opened) return true;
    }
    await Linking.openURL(trimmed);
    return true;
  } catch {
    return false;
  }
}
