import { requireOptionalNativeModule } from "expo-modules-core";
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
  // Üzemanyag & közlekedés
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
    chainId: "orlen",
    appName: "ORLEN App",
    officialUrl: "https://www.orlen.hu/applikacio",
    playStoreUrl: "https://play.google.com/store/apps/details?id=pl.orlen.prometheus",
    appStoreUrl: "https://apps.apple.com/hu/app/orlen-app/id6775451419",
    loyaltyPresetName: "ORLEN",
    keywords: ["orlen"],
  },

  // Drogéria, parfüméria & gyógyszertár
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
    chainId: "muller",
    appName: "Müller App",
    officialUrl: "https://www.mueller.co.hu/szolgaltatasok/app/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=at.helloagain.muellerde",
    appStoreUrl: "https://apps.apple.com/hu/app/m%C3%BCller/id1516484066",
    loyaltyPresetName: "Müller App",
    keywords: ["muller", "müller"],
  },
  {
    chainId: "douglas",
    appName: "Douglas App (Beauty Card)",
    officialUrl: "https://www.douglas.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.douglas.main",
    appStoreUrl: "https://apps.apple.com/hu/app/douglas-parf%C3%BCm-kozmetikum/id394685685",
    loyaltyPresetName: "Douglas Beauty Card",
    keywords: ["douglas"],
  },
  {
    chainId: "marionnaud",
    appName: "Marionnaud Privilege App",
    officialUrl: "https://www.marionnaud.hu/loyaltyaccount",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.marionnaud.customer",
    appStoreUrl: "https://apps.apple.com/hu/app/marionnaud-magyarorsz%C3%A1g/id1645840482",
    loyaltyPresetName: "Marionnaud Privilege",
    keywords: ["marionnaud"],
  },
  {
    chainId: "yvesrocher",
    appName: "Yves Rocher Törzsvásárló",
    officialUrl: "https://www.yves-rocher.hu/torzsvasarloi-szabalyzat",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.yvesrocher",
    loyaltyPresetName: "Yves Rocher",
    keywords: ["yves rocher", "yvesrocher"],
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
    chainId: "almapatika",
    appName: "Alma+ Gyógyszertár App",
    officialUrl: "https://almapatika.hu/kuponok",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.almapatika.alma_patikak",
    appStoreUrl: "https://apps.apple.com/hu/app/alma-maradj-eg%C3%A9szs%C3%A9ges/id6449091902",
    loyaltyPresetName: "Alma+",
    keywords: ["almapatika", "alma patika", "alma gyogyszertar", "gyogyszertar alma", "alma+"],
  },
  {
    chainId: "pingvin",
    appName: "Pingvin Patika App",
    officialUrl: "https://pingvinpatika.hu/",
    playStoreUrl:
      "https://play.google.com/store/apps/details?id=hu.loginet.android.loginetwebshop.penguin.pharmacy",
    appStoreUrl: "https://apps.apple.com/us/app/pingvin-patika/id1470230087",
    keywords: ["pingvin patika", "pingvin gyogyszertar"],
  },
  {
    chainId: "unipatika",
    appName: "Unipatika Hűségkártya",
    officialUrl: "https://unipatika.hu/digitalis-husegkartya",
    loyaltyPresetName: "Unipatika Hűség",
    keywords: ["unipatika"],
  },

  // Élelmiszer & hipermarket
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
    appStoreUrl: "https://apps.apple.com/hu/app/aldi-magyarorsz%C3%A1g/id405257547",
    keywords: ["aldi"],
  },
  {
    chainId: "coop",
    appName: "COOP Klub App",
    officialUrl: "https://www.coop.hu/coop-klub/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.coop.app",
    appStoreUrl: "https://apps.apple.com/hu/app/coop-klub/id1513121553",
    loyaltyPresetName: "COOP Klub",
    keywords: ["coop"],
  },
  {
    chainId: "prima",
    appName: "PontMaster (Príma)",
    officialUrl: "https://pontmaster.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.dataedge.pontmaster2",
    appStoreUrl: "https://apps.apple.com/hu/app/pontmaster/id1615987999",
    loyaltyPresetName: "PontMaster (Príma)",
    keywords: ["prima", "príma", "pontmaster"],
  },

  // Étterem & kávézó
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
    chainId: "pizzahut",
    appName: "Pizza Hut HU App",
    officialUrl: "https://pizzahut.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.pizzahuthu",
    appStoreUrl: "https://apps.apple.com/hu/app/pizza-hut-hu/id1486778011",
    keywords: ["pizza hut", "pizzahut"],
  },
  {
    chainId: "bellozzo",
    appName: "Bellozzo App",
    officialUrl: "https://www.bellozzo.hu/app",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.bellozzo",
    appStoreUrl: "https://apps.apple.com/hu/app/bellozzo/id1607294470",
    keywords: ["bellozzo"],
  },

  // Divat, sport & cipő
  {
    chainId: "hm",
    appName: "H&M App",
    officialUrl: "https://www2.hm.com/hu_hu/index.html",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.hm.goe",
    appStoreUrl: "https://apps.apple.com/hu/app/h-m/id834465911",
    loyaltyPresetName: "H&M Member",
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
    loyaltyPresetName: "Hervis SportsClub",
    keywords: ["hervis"],
  },
  {
    chainId: "intersport",
    appName: "INTERSPORT Magyarország",
    officialUrl: "https://www.intersport.hu/app/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.intersport.app.at",
    appStoreUrl: "https://apps.apple.com/hu/app/intersport-magyarorsz%C3%A1g/id1573171955",
    loyaltyPresetName: "INTERSPORT",
    keywords: ["intersport"],
  },
  {
    chainId: "kik",
    appName: "myKiK - Magyarország",
    officialUrl: "https://vallalat.kik.hu/vallalat/rolunk/mykik",
    playStoreUrl:
      "https://play.google.com/store/apps/details?id=com.kik.hun.loyaltyapplication",
    loyaltyPresetName: "myKiK",
    keywords: ["kik", "mykik"],
  },
  {
    chainId: "takko",
    appName: "Takko Friends",
    officialUrl: "https://www.takko.com/hu-hu/takkofriends.html",
    playStoreUrl:
      "https://play.google.com/store/apps/details?id=com.point4more.ios.tak.user.prod",
    appStoreUrl: "https://apps.apple.com/hu/app/takko-friends/id1570110927",
    loyaltyPresetName: "Takko Friends",
    keywords: ["takko"],
  },
  {
    chainId: "newyorker",
    appName: "NEW YORKER (GET MORE)",
    officialUrl: "https://www.newyorker.de/hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=de.pilot.newyorker.android",
    appStoreUrl: "https://apps.apple.com/hu/app/new-yorker-fashion-style/id391120743",
    keywords: ["new yorker", "newyorker"],
  },
  {
    chainId: "ca",
    appName: "C&A App (C&A for you)",
    officialUrl: "https://www.c-and-a.com/hu/hu/corporate/company/foryou",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.canda.mobileapp",
    appStoreUrl: "https://apps.apple.com/hu/app/c-a-fashion-online-shop/id1462636376",
    keywords: ["c&a", "c & a", "canda"],
  },
  {
    chainId: "sinsay",
    appName: "Sinsay App (Sinsay Club)",
    officialUrl: "https://www.sinsay.com/hu/hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.lppsa.app.sinsay",
    appStoreUrl:
      "https://apps.apple.com/hu/app/sinsay-divat-%C3%A9s-v%C3%A1s%C3%A1rl%C3%A1s/id1576646753",
    loyaltyPresetName: "Sinsay Club",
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
    appName: "CCC Klub App (MODIVOclub)",
    officialUrl: "https://ccc.eu/hu",
    playStoreUrl: "https://play.google.com/store/apps/details?id=eu.ccc.mobile",
    appStoreUrl: "https://apps.apple.com/hu/app/ccc-shoes-bags-fashion/id1361922993",
    loyaltyPresetName: "CCC / MODIVOclub",
    keywords: ["ccc"],
  },
  {
    chainId: "ecipo",
    appName: "MODIVO / ecipo App",
    officialUrl: "https://ecipo.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=pl.modivo.modivoapp",
    appStoreUrl: "https://apps.apple.com/hu/app/modivo-clothing-shoes/id1498122497",
    loyaltyPresetName: "CCC / MODIVOclub",
    keywords: ["ecipo", "modivo"],
  },
  {
    chainId: "deichmann",
    appName: "DEICHMANN App",
    officialUrl: "https://www.deichmann.com/hu-hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.deichmann.deichmannapp",
    appStoreUrl: "https://apps.apple.com/hu/app/deichmann-footwear/id634957574",
    loyaltyPresetName: "Deichmann Plus",
    keywords: ["deichmann"],
  },

  // Otthon, barkács, kisállat, könyv, elektronika & kuponnapok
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
    appStoreUrl:
      "https://apps.apple.com/hu/app/heyobi-%C3%B6tlett%C5%91l-a-megold%C3%A1sig/id1331431911",
    loyaltyPresetName: "heyOBI",
    keywords: ["obi", "heyobi"],
  },
  {
    chainId: "praktiker",
    appName: "Praktiker Magyarország",
    officialUrl: "https://www.praktiker.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.praktiker",
    appStoreUrl: "https://apps.apple.com/hu/app/praktiker-magyarorsz%C3%A1g/id1351274504",
    loyaltyPresetName: "Praktiker Plusz",
    keywords: ["praktiker"],
  },
  {
    chainId: "moemax",
    appName: "Mömax App (GLAMOUR)",
    officialUrl: "https://www.moemax.hu/c/kedvezmeny-feltetelek",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.moemax.app",
    keywords: ["moemax", "momax", "mömax"],
  },
  {
    chainId: "xxxlutz",
    appName: "XXXLutz App (GLAMOUR)",
    officialUrl: "https://www.xxxlutz.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.xxxlutz.app",
    keywords: ["xxxlutz", "xxx lutz"],
  },
  {
    chainId: "diego",
    appName: "GLAMOUR Hungary / DIEGO.hu",
    officialUrl: "https://www.diego.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.ringier.glamour.android",
    appStoreUrl: "https://apps.apple.com/hu/app/glamour-hungary/id1206929195",
    keywords: ["diego"],
  },
  {
    chainId: "fressnapf",
    appName: "Fressnapf HU",
    officialUrl: "https://www.fressnapf.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.appsy.fressnapf",
    appStoreUrl: "https://apps.apple.com/hu/app/fressnapf/id6747644109",
    loyaltyPresetName: "Fressnapf Friends",
    keywords: ["fressnapf"],
  },
  {
    chainId: "mediamarkt",
    appName: "myMediaMarkt App",
    officialUrl: "https://www.mediamarkt.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.com.media.markt",
    appStoreUrl: "https://apps.apple.com/hu/app/mediamarkt/id762288398",
    loyaltyPresetName: "myMediaMarkt",
    keywords: ["mediamarkt", "media markt"],
  },
  {
    chainId: "alza",
    appName: "Alza App (AlzaPlus+)",
    officialUrl: "https://www.alza.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=cz.alza.eshop",
    appStoreUrl: "https://apps.apple.com/hu/app/alza/id582287621",
    keywords: ["alza"],
  },
  {
    chainId: "emag",
    appName: "eMAG App (Genius)",
    officialUrl: "https://www.emag.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=ro.emag.android",
    appStoreUrl: "https://apps.apple.com/hu/app/emag-cump%C4%83r%C4%83turi-online/id935571974",
    keywords: ["emag"],
  },
  {
    chainId: "libri",
    appName: "Libri App",
    officialUrl: "https://www.libri.hu/tvkaracsony10",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.libri.app",
    appStoreUrl: "https://apps.apple.com/hu/app/libri/id6677038618",
    loyaltyPresetName: "Libri Törzsvásárló",
    keywords: ["libri"],
  },
  {
    chainId: "mountex",
    appName: "Mountex.hu",
    officialUrl: "https://www.mountex.hu/",
    keywords: ["mountex"],
  },
  {
    chainId: "telekom",
    appName: "Telekom App (Magenta Moments)",
    officialUrl: "https://www.cinemacity.hu/telekom-discount",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.telekom.telekomapp",
    appStoreUrl: "https://apps.apple.com/hu/app/telekom/id588993858",
    keywords: ["cinema city", "telekom", "magenta"],
  },
  {
    chainId: "glamour",
    appName: "GLAMOUR Hungary App",
    officialUrl: "https://www.glamour.hu/",
    playStoreUrl: "https://play.google.com/store/apps/details?id=hu.ringier.glamour.android",
    appStoreUrl: "https://apps.apple.com/hu/app/glamour-hungary/id1206929195",
    keywords: ["glamour", "optik world", "optic world", "tescoma", "tamaris", "under armour"],
  },
];

function normalizeBrandText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function extractAndroidPackageId(playStoreUrl?: string): string | null {
  if (!playStoreUrl) return null;
  const match = playStoreUrl.match(/[?&]id=([a-zA-Z0-9._]+)/);
  return match ? match[1] : null;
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

function matchesStrictBrandKeyword(normalizedStore: string, keyword: string): boolean {
  const cleanKw = normalizeBrandText(keyword);
  if (!cleanKw) return false;
  const escaped = cleanKw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`).test(normalizedStore);
}

export function inferLoyaltyPresetForStore(storeName: string): string | null {
  const redirect = findChainRedirect(storeName);
  if (redirect?.loyaltyPresetName) {
    return redirect.loyaltyPresetName;
  }
  const norm = normalizeBrandText(storeName);
  if (!norm) return null;

  const matched = LOYALTY_BRAND_PRESETS.find((p) =>
    p.matchKeywords.some((kw) => matchesStrictBrandKeyword(norm, kw))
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
  androidPackage?: string;
}

export function resolveRedirectDestination(
  coupon: StoreCoupon,
  storeName?: string
): RedirectDestination | null {
  const fallback =
    findChainRedirect(storeName || coupon.appName || coupon.code) ?? null;

  const playStoreUrl = coupon.playStoreUrl || fallback?.playStoreUrl;
  const appStoreUrl = coupon.appStoreUrl || fallback?.appStoreUrl;
  const officialUrl = coupon.officialUrl || fallback?.officialUrl;
  const appName = coupon.appName || fallback?.appName || "Hivatalos app";
  const androidPackage = extractAndroidPackageId(playStoreUrl) ?? undefined;
  const platform = detectClientPlatform();
  const isAppMode = coupon.redemptionType === "app_redirect";

  if (platform === "android" && playStoreUrl) {
    return {
      url: playStoreUrl,
      label: isAppMode
        ? `📲 ${appName} megnyitása / letöltése ↗`
        : `📱 ${appName} (Android App) ↗`,
      subLabel:
        Platform.OS === "android"
          ? "Ha már telepítve van a telefonodon, közvetlenül megnyílik — egyébként a Google Play-re ugrik!"
          : "Ha telepítve van az app, közvetlenül vagy a Google Play Megnyitás gombjával indul.",
      targetKind: "play_store",
      androidPackage,
    };
  }

  if (platform === "ios" && appStoreUrl) {
    return {
      url: appStoreUrl,
      label: isAppMode
        ? `📲 ${appName} megnyitása / letöltése ↗`
        : `📱 ${appName} (App Store) ↗`,
      subLabel:
        "Ha telepítve van iPhone-on, az App Store azonnal megnyitja a Megnyitás gombbal!",
      targetKind: "app_store",
    };
  }

  if (officialUrl) {
    return {
      url: officialUrl,
      label: isAppMode
        ? `🌐 ${appName} megnyitása ↗`
        : `🌐 Hivatalos weboldal ↗`,
      subLabel: "Hivatalos oldal megnyitása a kedvezmény beváltásához.",
      targetKind: "web",
      androidPackage,
    };
  }

  const anyUrl = playStoreUrl || appStoreUrl;
  if (!anyUrl) return null;

  return {
    url: anyUrl,
    label: `📲 ${appName} megnyitása ↗`,
    subLabel: "Hivatalos alkalmazás oldal megnyitása.",
    targetKind: playStoreUrl ? "play_store" : "app_store",
    androidPackage,
  };
}

async function tryOpenInstalledAndroidApp(packageName: string): Promise<boolean> {
  if (Platform.OS !== "android" || !packageName) {
    return false;
  }
  try {
    const nativeLauncher = requireOptionalNativeModule<{
      openApplication?: (pkg: string) => Promise<boolean>;
    }>("KupongoAppLauncher");
    if (nativeLauncher && typeof nativeLauncher.openApplication === "function") {
      const launched = await nativeLauncher.openApplication(packageName);
      if (launched) {
        return true;
      }
    }
  } catch {
    // Ha Expo Go-ban fut vagy nincs telepítve, lépjünk tovább a Google Play linkre
  }
  return false;
}

function buildChromeAndroidIntentUrl(packageName: string, fallbackUrl: string): string {
  return (
    `intent://launch#Intent;package=${packageName};` +
    `action=android.intent.action.VIEW;` +
    `category=android.intent.category.BROWSABLE;` +
    `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};end`
  );
}

export async function openExternalTarget(
  target: string | RedirectDestination,
  explicitAndroidPackage?: string
): Promise<boolean> {
  const url = typeof target === "string" ? target : target.url;
  const androidPackage =
    (typeof target === "string" ? explicitAndroidPackage : target.androidPackage) ||
    extractAndroidPackageId(url) ||
    undefined;

  const trimmed = (url || "").trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return false;
  }

  // 1) Natív Android (.apk): indítsuk el közvetlenül a telepített appot!
  if (Platform.OS === "android" && androidPackage) {
    const launchedDirectly = await tryOpenInstalledAndroidApp(androidPackage);
    if (launchedDirectly) {
      return true;
    }
  }

  // 2) Web / Android Chrome PWA: intent:// próbálkozás Play Store fallback-kel
  try {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const isAndroidBrowser =
        typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
      if (isAndroidBrowser && androidPackage && trimmed.includes("play.google.com")) {
        const intentUrl = buildChromeAndroidIntentUrl(androidPackage, trimmed);
        window.location.assign(intentUrl);
        return true;
      }
      const opened = window.open(trimmed, "_blank", "noopener,noreferrer");
      if (opened) return true;
    }
    await Linking.openURL(trimmed);
    return true;
  } catch {
    return false;
  }
}

export interface AndroidWatchFormFactor {
  isWatch: boolean;
  isRound: boolean;
  smallestWidthDp: number;
}

export function getAndroidWatchInfo(): AndroidWatchFormFactor {
  if (Platform.OS !== "android") {
    return { isWatch: false, isRound: false, smallestWidthDp: 0 };
  }
  try {
    const nativeLauncher = requireOptionalNativeModule<{
      getDeviceFormFactor?: () => Partial<AndroidWatchFormFactor>;
    }>("KupongoAppLauncher");
    if (nativeLauncher && typeof nativeLauncher.getDeviceFormFactor === "function") {
      const info = nativeLauncher.getDeviceFormFactor();
      return {
        isWatch: Boolean(info?.isWatch),
        isRound: Boolean(info?.isRound),
        smallestWidthDp: Number(info?.smallestWidthDp || 0),
      };
    }
  } catch {
    // Web / iOS / Expo Go fallback
  }
  return { isWatch: false, isRound: false, smallestWidthDp: 0 };
}
