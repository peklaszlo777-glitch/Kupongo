import { RetailStore, StoreCategory, StoreCoupon } from "../types/coupon";
import { findChainRedirect } from "./appRedirectService";

export interface OverpassElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  nodes?: number[];
  tags?: Record<string, string>;
}

export type OsmElement = OverpassElement;

const OSM_CORE_MAP_ENDPOINT = "https://api.openstreetmap.org/api/0.6/map.json";
const NOMINATIM_REVERSE_ENDPOINT = "https://nominatim.openstreetmap.org/reverse";
const NOMINATIM_SEARCH_ENDPOINT = "https://nominatim.openstreetmap.org/search";
const BIGDATACLOUD_REVERSE_ENDPOINT =
  "https://api.bigdatacloud.net/data/reverse-geocode-client";
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatDistanceHu(meters: number): string {
  const rounded = Math.round(meters);
  if (rounded < 1000) {
    return `${rounded} m`;
  }
  return `${(rounded / 1000).toFixed(1).replace(".", ",")} km`;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function hasBrandToken(normalized: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(normalized);
}

interface ChainCouponRule {
  tokens: string[];
  coupon: Omit<StoreCoupon, "id">;
}

// Kifejezetten kupon nélküli / kihagyott láncok
const NO_ACTIVE_COUPON_TOKENS = ["muller", "pull&bear", "pull & bear", "zara", "cba", "coop", "real"];

export const CHAIN_COUPON_RULES: ChainCouponRule[] = [
  {
    tokens: ["rossmann"],
    coupon: {
      title: "Rossmann+ VIP kedvezmények + GLAMOUR X-mas Week (dec. 10–13.)",
      discountBadge: "-20%",
      code: "Rossmann+ App",
      redemptionType: "app_redirect",
      appName: "Rossmann+ App",
      minSpendHuf: 4000,
      estimatedSavingHuf: 1600,
      expiresLabel: "2026.12.28.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Aktiváld a hivatalos Rossmann+ alkalmazásban és mutasd fel a pénztárnál.",
    },
  },
  {
    tokens: ["dm"],
    coupon: {
      title: "dm Active Beauty pontszorzó e-kuponok kozmetikumokra",
      discountBadge: "10x PONT",
      code: "Mein dm App",
      redemptionType: "app_redirect",
      appName: "Mein dm App (Active Beauty)",
      minSpendHuf: 3500,
      estimatedSavingHuf: 1200,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Aktiváld a Mein dm appban és szkenneld le az Active Beauty kártyád.",
    },
  },
  {
    tokens: ["mediamarkt", "media markt"],
    coupon: {
      title: "1 000 Ft kupon Tefal termékekre + ingyen szállítás / myMediaMarkt akció",
      discountBadge: "-1 000 Ft",
      code: "MMTEFAL1000ONL",
      redemptionType: "code",
      minSpendHuf: 10000,
      estimatedSavingHuf: 1500,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Online rendelésnél és áruházi átvételnél is beváltható.",
    },
  },
  {
    tokens: ["douglas"],
    coupon: {
      title: "20% karácsonyi kedvezmény parfümökre és ajándékszettekre",
      discountBadge: "-20%",
      code: "XMAS20",
      redemptionType: "code",
      minSpendHuf: 18000,
      estimatedSavingHuf: 4200,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Online kosárban vagy click&collect rendelésnél érvényes.",
    },
  },
  {
    tokens: ["libri"],
    coupon: {
      title: "10% ünnepi online kupon könyvekre és ajándékcsomagokra",
      discountBadge: "-10%",
      code: "XMASTV10",
      redemptionType: "code",
      minSpendHuf: 5000,
      estimatedSavingHuf: 900,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Online rendeléshez bolti átvétellel is beváltható.",
    },
  },
  {
    tokens: ["alza"],
    coupon: {
      title: "10% Alza Napok kedvezmény kijelölt műszaki cikkekre",
      discountBadge: "-10%",
      code: "ALZANAPOK",
      redemptionType: "code",
      minSpendHuf: 20000,
      estimatedSavingHuf: 3500,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Alza.hu kosárban vagy szaküzleti átvételnél használható.",
    },
  },
  {
    tokens: ["sinsay"],
    coupon: {
      title: "27% kedvezmény a második termékre és ünnepi ruházatra",
      discountBadge: "-27%",
      code: "SECOND27",
      redemptionType: "code",
      minSpendHuf: 8000,
      estimatedSavingHuf: 2100,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Sinsay online és appos rendelésnél vagy click&collectnél.",
    },
  },
  {
    tokens: ["reserved"],
    coupon: {
      title: "22% kedvezmény kijelölt téli ruházatra és kiegészítőkre",
      discountBadge: "-22%",
      code: "SINGLE22",
      redemptionType: "code",
      minSpendHuf: 12000,
      estimatedSavingHuf: 2800,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Reserved webshopban és appban bolti átvétellel.",
    },
  },
  {
    tokens: ["cropp"],
    coupon: {
      title: "30% szezonális kedvezmény teljes utcai kollekcióra",
      discountBadge: "-30%",
      code: "MAGICALCODE30",
      redemptionType: "code",
      minSpendHuf: 9000,
      estimatedSavingHuf: 2900,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Cropp online kosárban bolti átvétellel is működik.",
    },
  },
  {
    tokens: ["mohito"],
    coupon: {
      title: "25% extra kupon alkalmi ruhákra és kabátokra",
      discountBadge: "-25%",
      code: "EXTRA25",
      redemptionType: "code",
      minSpendHuf: 10000,
      estimatedSavingHuf: 2800,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Mohito alkalmazásban és online is beváltható.",
    },
  },
  {
    tokens: ["ccc"],
    coupon: {
      title: "50% kedvezmény a 2. termékre bakancsokra és táskákra",
      discountBadge: "-50%",
      code: "ALL50",
      redemptionType: "code",
      minSpendHuf: 14000,
      estimatedSavingHuf: 4500,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Online rendeléskor vagy CCC Klub kuponként az üzletben.",
    },
  },
  {
    tokens: ["deichmann"],
    coupon: {
      title: "20% kedvezmény kijelölt téli lábbelikre",
      discountBadge: "-20%",
      code: "0124",
      redemptionType: "code",
      minSpendHuf: 10000,
      estimatedSavingHuf: 2600,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Kosárban vagy áruházi átvételnél érvényesíthető.",
    },
  },
  {
    tokens: ["moemax", "momax", "mömax"],
    coupon: {
      title: "30% karácsonyi kedvezmény dekorációra, textíliára és világításra",
      discountBadge: "-30%",
      code: "KARI2630",
      redemptionType: "code",
      minSpendHuf: 10000,
      estimatedSavingHuf: 3900,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Hivatalos kampány",
      barcodeDigits: "",
      note: "Áruházban a pénztárnál és a moemax.hu-n is érvényes.",
    },
  },
  {
    tokens: ["mountex"],
    coupon: {
      title: "15% kedvezmény túra-, sí- és téli outdoor felszerelésre",
      discountBadge: "-15%",
      code: "XMAS15",
      redemptionType: "code",
      minSpendHuf: 15000,
      estimatedSavingHuf: 3400,
      expiresLabel: "2026.12.26.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "Online rendeléskor személyes átvétellel is érvényes.",
    },
  },
  {
    tokens: ["diego"],
    coupon: {
      title: "Adventi naptár napi kedvezmény szőnyegre és laminált padlóra",
      discountBadge: "ADVENT",
      code: "AJANDEK9",
      redemptionType: "code",
      minSpendHuf: 10000,
      estimatedSavingHuf: 2200,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Hivatalos adventi",
      barcodeDigits: "",
      note: "DIEGO adventi naptár ajánlat az üzletekben és online.",
    },
  },
  {
    tokens: ["ecipo", "modivo"],
    coupon: {
      title: "3 500 Ft kedvezmény az applikációban márkás cipőkre és ruhákra",
      discountBadge: "-3 500 Ft",
      code: "MYAPP",
      redemptionType: "code",
      minSpendHuf: 22000,
      estimatedSavingHuf: 3500,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "ecipo / MODIVO alkalmazásban bolti átvételnél is működik.",
    },
  },
  {
    tokens: ["emag"],
    coupon: {
      title: "20% szezonális kedvezmény kijelölt eMAG termékekre",
      discountBadge: "-20%",
      code: "szezon20",
      redemptionType: "code",
      minSpendHuf: 15000,
      estimatedSavingHuf: 3200,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Ellenőrzött kód",
      barcodeDigits: "",
      note: "eMAG bemutatótermi vagy easyboxos rendelésnél.",
    },
  },
  {
    tokens: ["mcdonald", "meki"],
    coupon: {
      title: "MyMeki® App Ebédmenü kupon 2 990 Ft + pontgyűjtő ajánlatok",
      discountBadge: "2 990 Ft",
      code: "MyMeki App",
      redemptionType: "app_redirect",
      appName: "MyMeki® (McDonald's App)",
      minSpendHuf: 0,
      estimatedSavingHuf: 850,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "MyMeki alkalmazásból QR-kóddal olvasható be a kioszkon.",
    },
  },
  {
    tokens: ["burger king"],
    coupon: {
      title: "Burger King App menü- és szendvicskuponok (-15–30%)",
      discountBadge: "-25%",
      code: "BK App",
      redemptionType: "app_redirect",
      appName: "BURGER KING Magyarország",
      minSpendHuf: 0,
      estimatedSavingHuf: 1100,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Aktiváld a hivatalos Burger King appban a kioszknál vagy a Drive-nál.",
    },
  },
  {
    tokens: ["kfc"],
    coupon: {
      title: "KFC App kosár- és menükuponok (-20%)",
      discountBadge: "-20%",
      code: "KFC App",
      redemptionType: "app_redirect",
      appName: "KFC Magyarország",
      minSpendHuf: 0,
      estimatedSavingHuf: 900,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Használd a hivatalos KFC Magyarország app kuponjait a pénztárnál.",
    },
  },
  {
    tokens: ["lidl"],
    coupon: {
      title: "Lidl Plus heti kuponok + 200+ tartósan alacsony ár (dec. 8–31.)",
      discountBadge: "LIDL PLUS",
      code: "Lidl Plus App",
      redemptionType: "app_redirect",
      appName: "Lidl Plus",
      minSpendHuf: 4000,
      estimatedSavingHuf: 800,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Aktiváld a heti Lidl Plus kuponokat a hivatalos appban kassza előtt.",
    },
  },
  {
    tokens: ["aldi"],
    coupon: {
      title: "ALDI ünnepi kosár tartós árcsökkentések (dec. 3–31.)",
      discountBadge: "AKCIÓ",
      code: "ALDI Akciós",
      redemptionType: "app_redirect",
      appName: "ALDI Magyarország",
      minSpendHuf: 5000,
      estimatedSavingHuf: 800,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos akció",
      barcodeDigits: "",
      note: "Minden magyarországi ALDI üzletben az aktuális akciókkal érhető el.",
    },
  },
  {
    tokens: ["interspar", "spar"],
    coupon: {
      title: "MySPAR 20% JOKER kupon & Szülinapi kuponnapok (-41%)",
      discountBadge: "-20%",
      code: "MySPAR App",
      redemptionType: "app_redirect",
      appName: "MySPAR",
      minSpendHuf: 3000,
      estimatedSavingHuf: 1200,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "MySPAR appból a JOKER kupon a kasszánál aktiválva azonnal levonódik.",
    },
  },
  {
    tokens: ["tesco"],
    coupon: {
      title: "Akár -50% Clubcard app kuponokkal kijelölt termékekre",
      discountBadge: "-50%",
      code: "Clubcard App",
      redemptionType: "app_redirect",
      appName: "Tesco Clubcard",
      minSpendHuf: 5000,
      estimatedSavingHuf: 1400,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Nyisd meg a saját Tesco Clubcard kártyádat vagy a Tesco appot fizetésnél.",
    },
  },
  {
    tokens: ["auchan"],
    coupon: {
      title: "Auchan Bizalomkártya hétvégi kedvezmények és kuponok",
      discountBadge: "BIZALOM",
      code: "OkosAuchan App",
      redemptionType: "app_redirect",
      appName: "OkosAuchan",
      minSpendHuf: 10000,
      estimatedSavingHuf: 1500,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Bizalomkártya",
      barcodeDigits: "",
      note: "Mutasd fel a saját Bizalomkártyád vagy az OkosAuchan appot.",
    },
  },
  {
    tokens: ["penny"],
    coupon: {
      title: "PENNY Kártya digitális kuponárak és pontgyűjtő kedvezmények",
      discountBadge: "PENNY+",
      code: "PENNY Kártya",
      redemptionType: "app_redirect",
      appName: "PENNY Magyarország",
      minSpendHuf: 4000,
      estimatedSavingHuf: 600,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "PENNY Kártya",
      barcodeDigits: "",
      note: "Használd a saját PENNY Kártyádat vagy a PENNY appot a kasszánál.",
    },
  },
  {
    tokens: ["decathlon"],
    coupon: {
      title: "Decathlon Membership pontbeváltás (1 000–3 000 Ft utalvány)",
      discountBadge: "-3 000 Ft",
      code: "Decathlon App",
      redemptionType: "app_redirect",
      appName: "Decathlon App",
      minSpendHuf: 15000,
      estimatedSavingHuf: 2500,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos klub",
      barcodeDigits: "",
      note: "Gyűjts sportpontokat a Decathlon appban és váltsd be utalványra.",
    },
  },
  {
    tokens: ["hervis"],
    coupon: {
      title: "Hervis SportsClub exkluzív klubajánlatok és téli akciók",
      discountBadge: "KLUB",
      code: "Hervis App",
      redemptionType: "app_redirect",
      appName: "Hervis Sports",
      minSpendHuf: 12000,
      estimatedSavingHuf: 2200,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hervis Club",
      barcodeDigits: "",
      note: "Hervis Sports alkalmazásban és SportsClub tagsággal érhető el.",
    },
  },
  {
    tokens: ["h&m", "hm"],
    coupon: {
      title: "H&M Member tagoknak szezonális -10–15% digitális kupon",
      discountBadge: "-15%",
      code: "H&M App",
      redemptionType: "app_redirect",
      appName: "H&M App",
      minSpendHuf: 8000,
      estimatedSavingHuf: 1500,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Aktiváld a hivatalos H&M alkalmazás Jutalmaim menüjében.",
    },
  },
  {
    tokens: ["obi"],
    coupon: {
      title: "heyOBI app barkács- és karácsonyi klubkedvezmények",
      discountBadge: "heyOBI",
      code: "heyOBI App",
      redemptionType: "app_redirect",
      appName: "heyOBI",
      minSpendHuf: 10000,
      estimatedSavingHuf: 1800,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Olvasd le a heyOBI digitális kártyád fizetésnél.",
    },
  },
  {
    tokens: ["praktiker"],
    coupon: {
      title: "GLAMOUR X-mas Week (dec. 10–13.) & Praktiker Plusz kedvezmények",
      discountBadge: "-20%",
      code: "Praktiker App",
      redemptionType: "app_redirect",
      appName: "Praktiker Magyarország",
      minSpendHuf: 10000,
      estimatedSavingHuf: 2400,
      expiresLabel: "2026.12.13.",
      verifiedLabel: "Hivatalos akció",
      barcodeDigits: "",
      note: "Praktiker Magyarország appban vagy Praktiker Plusz / GLAMOUR kuponnal.",
    },
  },
  {
    tokens: ["ikea"],
    coupon: {
      title: "IKEA Family klubárak téli bútorokra és svéd bisztróra",
      discountBadge: "FAMILY",
      code: "IKEA App",
      redemptionType: "app_redirect",
      appName: "IKEA App (Family)",
      minSpendHuf: 5000,
      estimatedSavingHuf: 2000,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "IKEA Family",
      barcodeDigits: "",
      note: "Használd a saját IKEA Family digitális kártyádat kasszánál.",
    },
  },
  {
    tokens: ["jysk"],
    coupon: {
      title: "JYSK téli skandináv akciók és áruházi ajánlatok",
      discountBadge: "AKCIÓ",
      code: "JYSK.hu",
      redemptionType: "app_redirect",
      appName: "JYSK.hu",
      minSpendHuf: 10000,
      estimatedSavingHuf: 2100,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Hivatalos akció",
      barcodeDigits: "",
      note: "Készletes áruházi termékekre és Click&Collect rendelésnél a jysk.hu-n.",
    },
  },
  {
    tokens: ["pepco"],
    coupon: {
      title: "Pepco ünnepi szezonális ajánlatok lakásdekorra",
      discountBadge: "AKCIÓ",
      code: "Pepco.hu",
      redemptionType: "app_redirect",
      appName: "Pepco.hu",
      minSpendHuf: 3000,
      estimatedSavingHuf: 600,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos akció",
      barcodeDigits: "",
      note: "Aktuális szórólapos ünnepi árak az üzletben és a pepco.hu-n.",
    },
  },
  {
    tokens: ["fressnapf"],
    coupon: {
      title: "Fressnapf Friends app kuponok kisállateledelre",
      discountBadge: "FRIENDS",
      code: "Fressnapf HU",
      redemptionType: "app_redirect",
      appName: "Fressnapf HU",
      minSpendHuf: 6000,
      estimatedSavingHuf: 1200,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Aktiváld a Fressnapf HU alkalmazásban és mutasd fel fizetésnél.",
    },
  },
  {
    tokens: ["starbucks"],
    coupon: {
      title: "Starbucks Rewards hűségpontok és szezonális italkuponok",
      discountBadge: "REWARDS",
      code: "Starbucks App",
      redemptionType: "app_redirect",
      appName: "Starbucks Hungary",
      minSpendHuf: 0,
      estimatedSavingHuf: 650,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Szkenneld be a hivatalos Starbucks Hungary alkalmazást rendeléskor.",
    },
  },
  {
    tokens: ["euronics"],
    coupon: {
      title: "Euronics decemberi akciós kuponnapok műszaki cikkekre",
      discountBadge: "AKCIÓ",
      code: "Euronics.hu",
      redemptionType: "app_redirect",
      appName: "Euronics.hu",
      minSpendHuf: 20000,
      estimatedSavingHuf: 4000,
      expiresLabel: "2026.12.27.",
      verifiedLabel: "Hivatalos akció",
      barcodeDigits: "",
      note: "Az aktuális akciók az euronics.hu-n és áruházi átvétellel érhetők el.",
    },
  },
  {
    tokens: ["benu"],
    coupon: {
      title: "BENU Hűségkártya kedvezmények vitaminokra és dermokozmetikumra",
      discountBadge: "HŰSÉG",
      code: "BENU App",
      redemptionType: "app_redirect",
      appName: "BENU Gyógyszertár",
      minSpendHuf: 6000,
      estimatedSavingHuf: 1100,
      expiresLabel: "2026.12.29.",
      verifiedLabel: "BENU Hűség",
      barcodeDigits: "",
      note: "BENU Gyógyszertár appban vagy saját BENU kártyával érvényes.",
    },
  },
  {
    tokens: ["mol"],
    coupon: {
      title: "MOL Move üzemanyag- és Fresh Corner appos kuponok",
      discountBadge: "MOL MOVE",
      code: "MOL Move App",
      redemptionType: "app_redirect",
      appName: "MOL Move",
      minSpendHuf: 0,
      estimatedSavingHuf: 900,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Tankoláskor és Fresh Corner kávézónál a hivatalos MOL Move appot mutasd fel.",
    },
  },
  {
    tokens: ["shell"],
    coupon: {
      title: "Shell ClubSmart V-Power & kávé kuponajánlatok",
      discountBadge: "CLUBSMART",
      code: "Shell App",
      redemptionType: "app_redirect",
      appName: "Shell App (ClubSmart)",
      minSpendHuf: 0,
      estimatedSavingHuf: 950,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Olvasd le a Shell App digitális ClubSmart kártyád fizetésnél.",
    },
  },
  {
    tokens: ["omv"],
    coupon: {
      title: "OMV MyStation & SuperShop VIVA kuponajánlatok",
      discountBadge: "MYSTATION",
      code: "OMV MyStation",
      redemptionType: "app_redirect",
      appName: "OMV MyStation",
      minSpendHuf: 0,
      estimatedSavingHuf: 750,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Hivatalos app-kupon",
      barcodeDigits: "",
      note: "Minden OMV töltőállomáson aktiválható a MyStation appban vagy SuperShop kártyával.",
    },
  },
];

export function matchChainCoupons(storeName: string): StoreCoupon[] {
  const norm = normalizeText(storeName);
  if (!norm) return [];

  if (NO_ACTIVE_COUPON_TOKENS.some((tok) => hasBrandToken(norm, tok))) {
    return [];
  }

  for (const rule of CHAIN_COUPON_RULES) {
    if (rule.tokens.some((tok) => hasBrandToken(norm, tok))) {
      const redirect =
        findChainRedirect(storeName) ?? findChainRedirect(rule.tokens[0]);
      return [
        {
          ...rule.coupon,
          appName: rule.coupon.appName ?? redirect?.appName,
          officialUrl: rule.coupon.officialUrl ?? redirect?.officialUrl,
          playStoreUrl: rule.coupon.playStoreUrl ?? redirect?.playStoreUrl,
          appStoreUrl: rule.coupon.appStoreUrl ?? redirect?.appStoreUrl,
          id: `osm-cp-${rule.tokens[0].replace(/[^a-z0-9]/g, "")}`,
        },
      ];
    }
  }

  return [];
}

function mapOsmCategory(tags: Record<string, string>): StoreCategory {
  const shop = (tags.shop || "").toLowerCase();
  const amenity = (tags.amenity || "").toLowerCase();

  if (shop === "chemist" || shop === "cosmetics" || shop === "perfumery") {
    return "Drogéria & Szépség";
  }
  if (
    shop === "supermarket" ||
    shop === "convenience" ||
    shop === "mall" ||
    shop === "department_store"
  ) {
    return "Szupermarket";
  }
  if (shop === "electronics" || shop === "mobile_phone" || shop === "computer") {
    return "Elektronika";
  }
  if (shop === "clothes" || shop === "shoes" || shop === "fashion" || shop === "boutique") {
    return "Divat";
  }
  if (
    amenity === "fast_food" ||
    amenity === "cafe" ||
    amenity === "restaurant" ||
    shop === "bakery"
  ) {
    return "Étterem & Kávé";
  }
  if (amenity === "pharmacy") {
    return "Gyógyszertár";
  }
  if (amenity === "fuel") {
    return "Üzemanyag";
  }
  if (
    shop === "sports" ||
    shop === "outdoor" ||
    shop === "furniture" ||
    shop === "doityourself" ||
    shop === "variety_store" ||
    shop === "books" ||
    shop === "pet"
  ) {
    return "Sport & Otthon";
  }
  return "Üzlet";
}

function makeBrandShort(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9ÁÉÍÓÖŐÚÜŰáéíóöőúüű ]/g, " ").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (cleaned.slice(0, 2) || "KP").toUpperCase();
}

function isRelevantShopOrAmenity(tags: Record<string, string>): boolean {
  const shop = (tags.shop || "").trim().toLowerCase();
  const amenity = (tags.amenity || "").trim().toLowerCase();
  if (shop && !["vacant", "empty", "no"].includes(shop)) {
    return true;
  }
  return /^(fast_food|cafe|pharmacy|fuel|restaurant)$/.test(amenity);
}

async function fetchBigDataCloudAreaLabel(
  lat: number,
  lng: number
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `${BIGDATACLOUD_REVERSE_ENDPOINT}?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(lng)}&localityLanguage=hu`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
    };
    const city = (json.city || json.principalSubdivision || "").trim();
    const district = (json.locality || "").trim();
    if (city && district && normalizeText(city) !== normalizeText(district)) {
      return `${city}, ${district}`;
    }
    return city || district || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchReverseAreaLabel(
  lat: number,
  lng: number
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `${NOMINATIM_REVERSE_ENDPOINT}?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=16&accept-language=hu`;
    const res = await fetch(url, { signal: controller.signal });
    if (res.ok) {
      const json = (await res.json()) as {
        address?: Record<string, string>;
      };
      const addr = json.address;
      if (addr) {
        const city = (addr.city || addr.town || addr.village || "").trim();
        const district = (
          addr.suburb ||
          addr.city_district ||
          addr.neighbourhood ||
          ""
        ).trim();

        if (city && district && normalizeText(city) !== normalizeText(district)) {
          return `${city}, ${district}`;
        }
        const nomLabel = city || district || null;
        if (nomLabel) return nomLabel;
      }
    }
  } catch {
    // Fallback below
  } finally {
    clearTimeout(timer);
  }

  return fetchBigDataCloudAreaLabel(lat, lng);
}

export function parseOsmMapElements(
  elements: OverpassElement[],
  userLat: number,
  userLng: number,
  fallbackAreaLabel?: string | null
): RetailStore[] {
  const nodeMap = new Map<number, { lat: number; lon: number }>();
  for (const el of elements) {
    if (
      el.type === "node" &&
      typeof el.id === "number" &&
      typeof el.lat === "number" &&
      typeof el.lon === "number" &&
      Number.isFinite(el.lat) &&
      Number.isFinite(el.lon)
    ) {
      nodeMap.set(el.id, { lat: el.lat, lon: el.lon });
    }
  }

  const parsed: Array<{ store: RetailStore; dist: number }> = [];

  for (const el of elements) {
    const tags = el.tags ?? {};
    if (!isRelevantShopOrAmenity(tags)) continue;

    const name = (tags.name || tags.brand || "").trim();
    if (!name) continue;

    let lat: number | undefined =
      typeof el.lat === "number" && Number.isFinite(el.lat) ? el.lat : el.center?.lat;
    let lng: number | undefined =
      typeof el.lon === "number" && Number.isFinite(el.lon) ? el.lon : el.center?.lon;

    if ((typeof lat !== "number" || typeof lng !== "number") && Array.isArray(el.nodes)) {
      let sumLat = 0;
      let sumLon = 0;
      let count = 0;
      for (const nodeId of el.nodes) {
        const pt = nodeMap.get(nodeId);
        if (pt) {
          sumLat += pt.lat;
          sumLon += pt.lon;
          count += 1;
        }
      }
      if (count > 0) {
        lat = sumLat / count;
        lng = sumLon / count;
      }
    }

    if (
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      continue;
    }

    const dist = haversineMeters(userLat, userLng, lat, lng);
    const city = (
      tags["addr:city"] ||
      tags["addr:town"] ||
      tags["addr:village"] ||
      tags["addr:suburb"] ||
      ""
    ).trim();
    const street = (tags["addr:street"] || "").trim();
    const house = (tags["addr:housenumber"] || "").trim();
    const addrParts = [
      city || fallbackAreaLabel || "",
      street && house ? `${street} ${house}` : street,
    ].filter(Boolean);
    const address =
      addrParts.length > 0
        ? addrParts.join(", ")
        : fallbackAreaLabel || "Valós üzlet (Élő GPS)";

    const normName = normalizeText(name);
    const isDup = parsed.some(
      (existing) =>
        normalizeText(existing.store.name) === normName &&
        haversineMeters(existing.store.lat, existing.store.lng, lat!, lng!) <= 60
    );
    if (isDup) continue;

    const id = `osm-${el.type || "n"}-${el.id ?? parsed.length}`;
    const coupons = matchChainCoupons(tags.brand ? `${name} ${tags.brand}` : name);
    if (coupons.length === 0) continue;

    parsed.push({
      dist,
      store: {
        id,
        name,
        brandShort: makeBrandShort(name),
        category: mapOsmCategory(tags),
        mallName: city || fallbackAreaLabel || "Valós közeli üzlet",
        address,
        lat,
        lng,
        radiusMeters: 150,
        coupons,
      },
    });
  }

  parsed.sort((a, b) => a.dist - b.dist);
  return parsed.slice(0, 35).map((entry) => entry.store);
}

export function parseOverpassElements(
  elements: OverpassElement[],
  userLat: number,
  userLng: number,
  fallbackAreaLabel?: string | null
): RetailStore[] {
  return parseOsmMapElements(elements, userLat, userLng, fallbackAreaLabel);
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function bboxForRadius(lat: number, lng: number, radiusMeters: number): string {
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLat = radiusMeters / 111320;
  const dLng = radiusMeters / (111320 * cosLat);
  const minLng = (lng - dLng).toFixed(6);
  const minLat = (lat - dLat).toFixed(6);
  const maxLng = (lng + dLng).toFixed(6);
  const maxLat = (lat + dLat).toFixed(6);
  return `${minLng},${minLat},${maxLng},${maxLat}`;
}

async function fetchOsmCoreBbox(
  lat: number,
  lng: number,
  radiusMeters: number
): Promise<{ elements: OverpassElement[]; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11000);
  try {
    const bbox = bboxForRadius(lat, lng, radiusMeters);
    const res = await fetch(`${OSM_CORE_MAP_ENDPOINT}?bbox=${bbox}`, {
      signal: controller.signal,
    });
    if (!res.ok) {
      return { elements: [], status: res.status };
    }
    const json = (await res.json()) as { elements?: OverpassElement[] };
    if (Array.isArray(json.elements)) {
      return { elements: json.elements, status: res.status };
    }
    return { elements: [], status: res.status };
  } catch {
    return { elements: [], status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchFromOsmCoreMap(
  lat: number,
  lng: number
): Promise<{ elements: OverpassElement[]; ok: boolean }> {
  let first = await fetchOsmCoreBbox(lat, lng, 500);

  if (first.status === 429 || first.status >= 500 || first.status === 0) {
    await sleepMs(1100);
    first = await fetchOsmCoreBbox(lat, lng, 500);
  }

  if (first.status === 400) {
    const denseFallback = await fetchOsmCoreBbox(lat, lng, 280);
    return {
      elements: denseFallback.elements,
      ok: denseFallback.elements.length > 0,
    };
  }

  let bestElements = first.elements;
  let bestCount = parseOsmMapElements(bestElements, lat, lng).length;

  if (first.status === 200 && bestCount < 6) {
    const mid = await fetchOsmCoreBbox(lat, lng, 1200);
    if (mid.status === 400) {
      const midDense = await fetchOsmCoreBbox(lat, lng, 850);
      if (midDense.elements.length > 0) {
        const count850 = parseOsmMapElements(midDense.elements, lat, lng).length;
        if (count850 > bestCount) {
          bestElements = midDense.elements;
          bestCount = count850;
        }
      }
      return {
        elements: bestElements,
        ok: bestElements.length > 0,
      };
    }

    if (mid.elements.length > 0) {
      const midCount = parseOsmMapElements(mid.elements, lat, lng).length;
      if (midCount > bestCount) {
        bestElements = mid.elements;
        bestCount = midCount;
      }
    }

    if (bestCount < 5) {
      const wide = await fetchOsmCoreBbox(lat, lng, 2200);
      if (wide.elements.length > 0) {
        const wideCount = parseOsmMapElements(wide.elements, lat, lng).length;
        if (wideCount > bestCount) {
          bestElements = wide.elements;
          bestCount = wideCount;
        }
      }
    }
  }

  return {
    elements: bestElements,
    ok: bestElements.length > 0,
  };
}

interface NominatimSearchHit {
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  category?: string;
  type?: string;
  name?: string;
  address?: Record<string, string>;
}

async function fetchFromNominatimPoiSearch(
  lat: number,
  lng: number,
  radiusMeters = 3200
): Promise<OverpassElement[]> {
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLat = radiusMeters / 111320;
  const dLng = radiusMeters / (111320 * cosLat);
  const viewbox = `${(lng - dLng).toFixed(5)},${(lat + dLat).toFixed(5)},${(
    lng + dLng
  ).toFixed(5)},${(lat - dLat).toFixed(5)}`;

  const terms = ["supermarket", "chemist", "pharmacy", "fast_food", "electronics"];
  const allElements: OverpassElement[] = [];

  await Promise.all(
    terms.map(async (term) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const url = `${NOMINATIM_SEARCH_ENDPOINT}?format=jsonv2&bounded=1&viewbox=${viewbox}&limit=15&addressdetails=1&accept-language=hu&q=${encodeURIComponent(
          term
        )}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const hits = (await res.json()) as NominatimSearchHit[];
        if (!Array.isArray(hits)) return;
        for (const hit of hits) {
          const hitLat = Number(hit.lat);
          const hitLon = Number(hit.lon);
          const name = (hit.name || "").trim();
          if (!name || !Number.isFinite(hitLat) || !Number.isFinite(hitLon)) {
            continue;
          }
          const addr = hit.address ?? {};
          const categoryKey = hit.category === "amenity" ? "amenity" : "shop";
          const subType = hit.type || (categoryKey === "amenity" ? term : "supermarket");
          allElements.push({
            type: hit.osm_type || "node",
            id: hit.osm_id,
            lat: hitLat,
            lon: hitLon,
            tags: {
              name,
              [categoryKey]: subType,
              "addr:city": addr.city || addr.town || addr.village || "",
              "addr:suburb": addr.suburb || addr.city_district || "",
              "addr:street": addr.road || "",
              "addr:housenumber": addr.house_number || "",
            },
          });
        }
      } catch {
        // ignore individual query error
      } finally {
        clearTimeout(timer);
      }
    })
  );

  return allElements;
}

function buildOverpassQuery(lat: number, lng: number, radiusMeters: number): string {
  return `[out:json][timeout:8];
(
  node["shop"]["name"](around:${radiusMeters},${lat},${lng});
  way["shop"]["name"](around:${radiusMeters},${lat},${lng});
  node["amenity"~"fast_food|cafe|pharmacy|fuel|restaurant"]["name"](around:${radiusMeters},${lat},${lng});
  way["amenity"~"fast_food|cafe|pharmacy|fuel|restaurant"]["name"](around:${radiusMeters},${lat},${lng});
);
out center tags 40;`;
}

async function querySingleOverpass(query: string): Promise<OverpassElement[]> {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      if (contentType.includes("text/html") || contentType.includes("xml")) {
        continue;
      }
      const json = (await res.json()) as { elements?: OverpassElement[] };
      if (Array.isArray(json.elements) && json.elements.length > 0) {
        return json.elements;
      }
    } catch {
      // Try next mirror cleanly (also skips non-JSON responses)
    } finally {
      clearTimeout(timer);
    }
  }
  return [];
}

function extractTopAreaLabel(elements: OverpassElement[]): string | null {
  const counts = new Map<string, number>();
  for (const el of elements) {
    const tags = el.tags ?? {};
    const label = (
      tags["addr:city"] ||
      tags["addr:town"] ||
      tags["addr:village"] ||
      tags["addr:suburb"] ||
      ""
    ).trim();
    if (!label) continue;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [label, cnt] of counts.entries()) {
    if (cnt > bestCount) {
      best = label;
      bestCount = cnt;
    }
  }
  return best;
}

let cachedNearbyResult: {
  lat: number;
  lng: number;
  timestampMs: number;
  result: {
    stores: RetailStore[];
    source: "osm-core" | "overpass" | "fallback";
    areaLabel: string | null;
  };
} | null = null;

export async function fetchRealNearbyStores(
  lat: number,
  lng: number,
  radiusMeters = 500,
  forceRefresh = false
): Promise<{
  stores: RetailStore[];
  source: "osm-core" | "overpass" | "fallback";
  areaLabel: string | null;
}> {
  if (
    !forceRefresh &&
    cachedNearbyResult &&
    Date.now() - cachedNearbyResult.timestampMs < 600_000 &&
    haversineMeters(cachedNearbyResult.lat, cachedNearbyResult.lng, lat, lng) < 180
  ) {
    return cachedNearbyResult.result;
  }

  try {
    const [reverseLabel, coreRes] = await Promise.all([
      fetchReverseAreaLabel(lat, lng),
      fetchFromOsmCoreMap(lat, lng),
    ]);

    if (coreRes.elements.length > 0) {
      const areaLabel = reverseLabel || extractTopAreaLabel(coreRes.elements);
      const stores = parseOsmMapElements(coreRes.elements, lat, lng, areaLabel);
      if (stores.length > 0) {
        const result = {
          stores,
          source: "osm-core" as const,
          areaLabel,
        };
        cachedNearbyResult = { lat, lng, timestampMs: Date.now(), result };
        return result;
      }
    }

    const firstRadius = Math.max(2500, radiusMeters);
    let elements = await querySingleOverpass(buildOverpassQuery(lat, lng, firstRadius));
    if (elements.length === 0) {
      elements = await querySingleOverpass(buildOverpassQuery(lat, lng, 5000));
    }
    if (elements.length > 0) {
      const areaLabel = reverseLabel || extractTopAreaLabel(elements);
      const stores = parseOsmMapElements(elements, lat, lng, areaLabel);
      if (stores.length > 0) {
        const result = {
          stores,
          source: "overpass" as const,
          areaLabel,
        };
        cachedNearbyResult = { lat, lng, timestampMs: Date.now(), result };
        return result;
      }
    }

    const nomElements = await fetchFromNominatimPoiSearch(lat, lng, 3200);
    if (nomElements.length > 0) {
      const areaLabel = reverseLabel || extractTopAreaLabel(nomElements);
      const stores = parseOsmMapElements(nomElements, lat, lng, areaLabel);
      if (stores.length > 0) {
        const result = {
          stores,
          source: "overpass" as const,
          areaLabel,
        };
        cachedNearbyResult = { lat, lng, timestampMs: Date.now(), result };
        return result;
      }
    }

    return { stores: [], source: "fallback", areaLabel: reverseLabel };
  } catch {
    return { stores: [], source: "fallback", areaLabel: null };
  }
}

export function mergeLiveAndSeedStores(
  liveStores: RetailStore[],
  seedStores: RetailStore[]
): RetailStore[] {
  const merged = liveStores.filter((s) => s.coupons.length > 0);
  for (const seed of seedStores) {
    if (seed.coupons.length === 0) continue;
    const seedNorm = normalizeText(seed.name);
    const seedFirst = seedNorm.split(/\s+/)[0] || seedNorm;
    const isDuplicate = liveStores.some((live) => {
      const dist = haversineMeters(live.lat, live.lng, seed.lat, seed.lng);
      if (dist > 80) return false;
      const liveNorm = normalizeText(live.name);
      const liveFirst = liveNorm.split(/\s+/)[0] || liveNorm;
      return liveNorm.includes(seedFirst) || seedNorm.includes(liveFirst);
    });
    if (!isDuplicate) {
      merged.push(seed);
    }
  }
  return merged;
}
