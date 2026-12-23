import { RetailStore, StoreCategory, StoreCoupon } from "../types/coupon";
import { LOYALTY_BRAND_PRESETS } from "../data/malls";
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

export interface ChainCouponRule {
  tokens: string[];
  coupon: Omit<StoreCoupon, "id">;
}

// Kifejezetten bolti kupon / hűségkártya nélküli láncok (pl. csak online webshop kód van vagy pusztán akciós újság)
const NO_ACTIVE_COUPON_TOKENS = [
  "pull&bear",
  "pull & bear",
  "zara",
  "bershka",
  "stradivarius",
  "oysho",
  "real",
  "deichmann",
  "pepco",
  "jysk",
  "euronics",
];

export const CHAIN_COUPON_RULES: ChainCouponRule[] = [
  {
    "tokens": [
      "rossmann"
    ],
    "coupon": {
      "title": "Rossmann+ VIP (-10% kártyával) & heti drogériás app-kuponok",
      "discountBadge": "-20%",
      "code": "Rossmann+ App",
      "redemptionType": "app_redirect",
      "appName": "Rossmann+ App",
      "minSpendHuf": 4000,
      "estimatedSavingHuf": 1600,
      "expiresLabel": "2026.12.28.",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "Pénztárnál 100% beváltás: aktiváld a Rossmann+ appban és szkenneld le fizetéskor.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "dm"
    ],
    "coupon": {
      "title": "dm Active Beauty pontszorzó e-kuponok (10x–20x pont)",
      "discountBadge": "10x PONT",
      "code": "Mein dm App",
      "redemptionType": "app_redirect",
      "appName": "Mein dm App (Active Beauty)",
      "minSpendHuf": 3500,
      "estimatedSavingHuf": 1200,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "Aktiváld a Mein dm appban a kuponokat, és csipogtasd le az Active Beauty kártyád a kasszánál.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "muller",
      "müller"
    ],
    "coupon": {
      "title": "Müller App digitális kuponok és Müller-virág pontbeváltás",
      "discountBadge": "MÜLLER APP",
      "code": "Müller App",
      "redemptionType": "app_redirect",
      "appName": "Müller App",
      "minSpendHuf": 3000,
      "estimatedSavingHuf": 1100,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Aktiváld az aktuális kuponokat a magyar Müller Appban, és olvasd le a vevőkártyádat a kasszánál.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "douglas"
    ],
    "coupon": {
      "title": "Douglas Beauty Card pontgyűjtés + appos áruházi kedvezmények",
      "discountBadge": "BEAUTY CARD",
      "code": "Douglas App",
      "redemptionType": "app_redirect",
      "appName": "Douglas App (Beauty Card)",
      "minSpendHuf": 10000,
      "estimatedSavingHuf": 2500,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "A pénztárnál a Douglas Beauty Card QR-kódod szükséges (a webshopos XMAS20 kódot az Online fülön találod).",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "yves rocher",
      "yvesrocher"
    ],
    "coupon": {
      "title": "Yves Rocher Törzsvásárlói program pont- és szintes kedvezmény",
      "discountBadge": "KLUB",
      "code": "Yves Rocher",
      "redemptionType": "app_redirect",
      "appName": "Yves Rocher Törzsvásárló",
      "minSpendHuf": 5000,
      "estimatedSavingHuf": 1200,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "Add meg a törzsvásárlói kártyaszámod vagy telefonszámod a kasszánál.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "benu"
    ],
    "coupon": {
      "title": "BENU Hűségkártya kuponok vitaminokra és dermokozmetikumra",
      "discountBadge": "HŰSÉG",
      "code": "BENU App",
      "redemptionType": "app_redirect",
      "appName": "BENU Gyógyszertár",
      "minSpendHuf": 6000,
      "estimatedSavingHuf": 1100,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "BENU Hűség",
      "barcodeDigits": "",
      "note": "BENU Gyógyszertár appban vagy saját BENU törzsvásárlói kártyával érvényes a kijelölt patikákban.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "almapatika",
      "alma patika",
      "alma gyogyszertar",
      "gyogyszertar alma",
      "alma+"
    ],
    "coupon": {
      "title": "Alma+ kétheti gyógyszertári app-kuponok & hűségkártya",
      "discountBadge": "ALMA+ APP",
      "code": "Alma+ App",
      "redemptionType": "app_redirect",
      "appName": "Alma+ Gyógyszertár App",
      "minSpendHuf": 4000,
      "estimatedSavingHuf": 950,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "A kijelölt Alma Gyógyszertárakban az Alma+ digitális kártya / kuponok beolvasásával érvényes.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "pingvin patika",
      "pingvin gyogyszertar"
    ],
    "coupon": {
      "title": "Pingvin Patika Törzsvásárlói kártya & havi akciós kuponfüzet",
      "discountBadge": "PINGVIN",
      "code": "Pingvin App",
      "redemptionType": "app_redirect",
      "appName": "Pingvin Patika App",
      "minSpendHuf": 4000,
      "estimatedSavingHuf": 900,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "Pingvin Patika appos törzsvásárlói kártyával a kasszánál érvényesíthető.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "lidl"
    ],
    "coupon": {
      "title": "Lidl Plus heti aktivált app-kuponok & Partner ajánlatok",
      "discountBadge": "LIDL PLUS",
      "code": "Lidl Plus App",
      "redemptionType": "app_redirect",
      "appName": "Lidl Plus",
      "minSpendHuf": 4000,
      "estimatedSavingHuf": 1200,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Aktiváld a kuponokat a Lidl Plus appban fizetés előtt, majd csipogtasd le a digitális kártyád.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "aldi"
    ],
    "coupon": {
      "title": "ALDI App digitális kuponok és heti tartós árcsökkentések",
      "discountBadge": "ALDI APP",
      "code": "ALDI App",
      "redemptionType": "app_redirect",
      "appName": "ALDI Magyarország",
      "minSpendHuf": 5000,
      "estimatedSavingHuf": 900,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "A frissített ALDI Magyarország alkalmazásban elérhető kuponok a kasszánál közvetlenül beválthatók.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "interspar",
      "spar"
    ],
    "coupon": {
      "title": "MySPAR 20% JOKER kupon & SuperShop appos kedvezmények",
      "discountBadge": "-20%",
      "code": "MySPAR App",
      "redemptionType": "app_redirect",
      "appName": "MySPAR",
      "minSpendHuf": 3000,
      "estimatedSavingHuf": 1200,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "Aktiváld a MySPAR appban a 20%-os JOKER kupont és olvasd le a pénztárnál.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "tesco"
    ],
    "coupon": {
      "title": "Akár -50% Tesco Clubcard árak & személyre szabott kuponok",
      "discountBadge": "-50%",
      "code": "Clubcard App",
      "redemptionType": "app_redirect",
      "appName": "Tesco Clubcard",
      "minSpendHuf": 5000,
      "estimatedSavingHuf": 1400,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "Szkenneld be a saját Tesco Clubcard vonalkódod vagy a Clubcard appot fizetéskor.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "auchan"
    ],
    "coupon": {
      "title": "Auchan Bizalomkártya hétvégi kuponok & pontbeváltás",
      "discountBadge": "BIZALOM",
      "code": "OkosAuchan App",
      "redemptionType": "app_redirect",
      "appName": "OkosAuchan",
      "minSpendHuf": 10000,
      "estimatedSavingHuf": 1500,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Bizalomkártya",
      "barcodeDigits": "",
      "note": "Mutasd fel a saját Bizalomkártyád vagy az OkosAuchan alkalmazást a kasszánál.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "penny"
    ],
    "coupon": {
      "title": "PENNY Kártya extra kedvezmények & pontgyűjtő árak",
      "discountBadge": "PENNY+",
      "code": "PENNY App",
      "redemptionType": "app_redirect",
      "appName": "PENNY Magyarország",
      "minSpendHuf": 4000,
      "estimatedSavingHuf": 700,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "PENNY Kártya",
      "barcodeDigits": "",
      "note": "Csipogtasd le a saját PENNY Kártyádat vagy a PENNY appot fizetés előtt.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "prima",
      "príma"
    ],
    "coupon": {
      "title": "PontMaster (Príma) appos kuponok + 1 pont = 1 Ft beváltás",
      "discountBadge": "PONTMASTER",
      "code": "PontMaster App",
      "redemptionType": "app_redirect",
      "appName": "PontMaster (Príma)",
      "minSpendHuf": 4000,
      "estimatedSavingHuf": 850,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Válaszd ki a kuponokat a PontMaster appban és olvasd le a virtuális kártyát a Príma kasszánál.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "mol"
    ],
    "coupon": {
      "title": "MOL Move üzemanyag-kedvezmény & Fresh Corner appos kuponok",
      "discountBadge": "MOL MOVE",
      "code": "MOL Move App",
      "redemptionType": "app_redirect",
      "appName": "MOL Move",
      "minSpendHuf": 0,
      "estimatedSavingHuf": 900,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Mutasd fel a MOL Move app QR-kódját tankolás és Fresh Corner kávé fizetésekor.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "shell"
    ],
    "coupon": {
      "title": "Shell App (ClubSmart) üzemanyag-, shop- és kávékuponok",
      "discountBadge": "CLUBSMART",
      "code": "Shell App",
      "redemptionType": "app_redirect",
      "appName": "Shell App (ClubSmart)",
      "minSpendHuf": 0,
      "estimatedSavingHuf": 950,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Olvasd le a Shell App digitális ClubSmart kártyádat fizetésnél.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "omv"
    ],
    "coupon": {
      "title": "OMV MyStation app kedvezmények & SuperShop pontbeváltás",
      "discountBadge": "MYSTATION",
      "code": "OMV MyStation",
      "redemptionType": "app_redirect",
      "appName": "OMV MyStation",
      "minSpendHuf": 0,
      "estimatedSavingHuf": 750,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Aktiváld a kupont a MyStation appban, vagy olvasd le a SuperShop kártyádat.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "orlen"
    ],
    "coupon": {
      "title": "ORLEN App -10 Ft/l kedvezmény (4x/hó, 20 l felett) + üdvözlő kávé",
      "discountBadge": "-10 Ft/l",
      "code": "ORLEN App",
      "redemptionType": "app_redirect",
      "appName": "ORLEN App",
      "minSpendHuf": 0,
      "estimatedSavingHuf": 900,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "Szkenneld le a személyes ORLEN QR-kódodat a kasszánál (első tankolás után üdvözlő kávé).",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "mcdonald",
      "meki"
    ],
    "coupon": {
      "title": "MyMeki® App Ebédmenü 2 990 Ft + pontgyűjtő ajánlatok",
      "discountBadge": "2 990 Ft",
      "code": "MyMeki App",
      "redemptionType": "app_redirect",
      "appName": "MyMeki® (McDonald's App)",
      "minSpendHuf": 0,
      "estimatedSavingHuf": 850,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "A hivatalos McDonald's appból kapott QR-kód a kioszkon és a kasszánál is leolvasható.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "burger king"
    ],
    "coupon": {
      "title": "Burger King App menü- és szendvicskuponok (-15–30%)",
      "discountBadge": "-25%",
      "code": "BK App",
      "redemptionType": "app_redirect",
      "appName": "BURGER KING Magyarország",
      "minSpendHuf": 0,
      "estimatedSavingHuf": 1100,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "Aktiváld a hivatalos Burger King appban a kioszkon vagy a Drive-nál.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "kfc"
    ],
    "coupon": {
      "title": "KFC App kosár- és menükuponok (-20%)",
      "discountBadge": "-20%",
      "code": "KFC App",
      "redemptionType": "app_redirect",
      "appName": "KFC Magyarország",
      "minSpendHuf": 0,
      "estimatedSavingHuf": 900,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "Használd a KFC Magyarország alkalmazás pénztárnál / kioszknál érvényes kuponjait.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "starbucks"
    ],
    "coupon": {
      "title": "Starbucks Rewards pontgyűjtés & ingyen ital kuponok",
      "discountBadge": "REWARDS",
      "code": "Starbucks App",
      "redemptionType": "app_redirect",
      "appName": "Starbucks Hungary",
      "minSpendHuf": 0,
      "estimatedSavingHuf": 650,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Szkenneld le a Starbucks Hungary app kódját a pultnál fizetés előtt.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "pizza hut",
      "pizzahut"
    ],
    "coupon": {
      "title": "Pizza Hut HU appos hűség- és menüajánlatok",
      "discountBadge": "PIZZA APP",
      "code": "Pizza Hut App",
      "redemptionType": "app_redirect",
      "appName": "Pizza Hut HU App",
      "minSpendHuf": 3000,
      "estimatedSavingHuf": 1000,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Éttermi elvitelhez és appos akciókhoz a Pizza Hut HU appból váltható be.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "bellozzo"
    ],
    "coupon": {
      "title": "Bellozzo App heti ajánlatok (Bellozzo Kedd & Happy Hour)",
      "discountBadge": "BELLOZZO",
      "code": "Bellozzo App",
      "redemptionType": "app_redirect",
      "appName": "Bellozzo App",
      "minSpendHuf": 2500,
      "estimatedSavingHuf": 800,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Szkenneld be a Bellozzo alkalmazás kuponját rendeléskor a pultnál.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "h&m",
      "hm"
    ],
    "coupon": {
      "title": "H&M Member digitális jutalomkuponok (-10–15% & születésnapi)",
      "discountBadge": "-15%",
      "code": "H&M App",
      "redemptionType": "app_redirect",
      "appName": "H&M App",
      "minSpendHuf": 8000,
      "estimatedSavingHuf": 1500,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "Aktiváld fizetés közben a H&M alkalmazás Jutalmaim menüjéből (15 percig él a kód).",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "decathlon"
    ],
    "coupon": {
      "title": "Decathlon Membership pontbeváltás (1 000–3 000 Ft utalvány)",
      "discountBadge": "-3 000 Ft",
      "code": "Decathlon App",
      "redemptionType": "app_redirect",
      "appName": "Decathlon App",
      "minSpendHuf": 15000,
      "estimatedSavingHuf": 2500,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "Csipogtasd le a Decathlon kártyádat fizetéskor, a pontutalvány azonnal levonható.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "hervis"
    ],
    "coupon": {
      "title": "Hervis SportsClub appos akciók & klubkedvezmények",
      "discountBadge": "KLUB",
      "code": "Hervis App",
      "redemptionType": "app_redirect",
      "appName": "Hervis Sports",
      "minSpendHuf": 12000,
      "estimatedSavingHuf": 2200,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hervis Club",
      "barcodeDigits": "",
      "note": "Hervis Sports alkalmazás és SportsClub vonalkód beolvasásával a kasszánál.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "kik",
      "mykik"
    ],
    "coupon": {
      "title": "myKiK kártya: havi -20% kedvezmény 1 termékre + vásárlási előnyök",
      "discountBadge": "-20%",
      "code": "myKiK App",
      "redemptionType": "app_redirect",
      "appName": "myKiK - Magyarország",
      "minSpendHuf": 3000,
      "estimatedSavingHuf": 1000,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos app-kupon",
      "barcodeDigits": "",
      "note": "Mutasd fel a myKiK alkalmazás digitális kártyáját fizetésnél minden KiK üzletben.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "takko"
    ],
    "coupon": {
      "title": "Takko Friends pontgyűjtés & aktiválható kasszás kedvezménykuponok",
      "discountBadge": "FRIENDS",
      "code": "Takko Friends",
      "redemptionType": "app_redirect",
      "appName": "Takko Friends",
      "minSpendHuf": 5000,
      "estimatedSavingHuf": 1400,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Aktiváld a kedvezményt a Takko Friends appban és olvasd le a digitális kártyád a pénztárnál.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "new yorker",
      "newyorker"
    ],
    "coupon": {
      "title": "NEW YORKER GET MORE digitális klubkuponok az üzletben",
      "discountBadge": "GET MORE",
      "code": "GET MORE App",
      "redemptionType": "app_redirect",
      "appName": "NEW YORKER (GET MORE)",
      "minSpendHuf": 6000,
      "estimatedSavingHuf": 1500,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Mutasd fel a NEW YORKER alkalmazásban elérhető GET MORE klubkártyát és kuponokat a kasszánál.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "c&a",
      "c & a",
      "canda"
    ],
    "coupon": {
      "title": "C&A for you: -10% üdvözlő kedvezmény & tagi pénztári kuponok",
      "discountBadge": "-10%",
      "code": "C&A App",
      "redemptionType": "app_redirect",
      "appName": "C&A App (C&A for you)",
      "minSpendHuf": 8000,
      "estimatedSavingHuf": 1500,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "Szkenneld be a C&A appos tagsági QR-kódod a kasszánál az azonnali kedvezményért.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "ccc"
    ],
    "coupon": {
      "title": "CCC Klub / MODIVOclub (-20% 16 995 Ft felett + táska akciók)",
      "discountBadge": "-20%",
      "code": "CCC Klub App",
      "redemptionType": "app_redirect",
      "appName": "CCC Klub App (MODIVOclub)",
      "minSpendHuf": 16995,
      "estimatedSavingHuf": 3400,
      "expiresLabel": "2026.12.24.",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "Kasszánál csak a CCC Klub app / telefonszámos MODIVOclub azonosítás él.",
      "offerKind": "coupon"
    }
  },
  {
    "tokens": [
      "sinsay"
    ],
    "coupon": {
      "title": "Sinsay Club pontgyűjtés & beváltható utalványok a kasszánál",
      "discountBadge": "SINSAY CLUB",
      "code": "Sinsay App",
      "redemptionType": "app_redirect",
      "appName": "Sinsay App (Sinsay Club)",
      "minSpendHuf": 5000,
      "estimatedSavingHuf": 1500,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "A kasszánál a Sinsay Club kártya/utalvány érvényes (online webshop kód: SECOND27 az Online fülön).",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "reserved"
    ],
    "coupon": {
      "title": "Reserved App tagi ajánlatok & áruházi Click&Collect kedvezmények",
      "discountBadge": "APP KLUB",
      "code": "Reserved App",
      "redemptionType": "app_redirect",
      "appName": "Reserved App",
      "minSpendHuf": 10000,
      "estimatedSavingHuf": 2200,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos app",
      "barcodeDigits": "",
      "note": "Használd a Reserved App akcióit, webshop rendeléshez pedig az Online fül kódját.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "cropp"
    ],
    "coupon": {
      "title": "Cropp App áruházi ajánlatok & Click&Collect rendelés",
      "discountBadge": "APP AKCIÓ",
      "code": "Cropp App",
      "redemptionType": "app_redirect",
      "appName": "Cropp App",
      "minSpendHuf": 9000,
      "estimatedSavingHuf": 2000,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos app",
      "barcodeDigits": "",
      "note": "Pénztárnál a Cropp appos ajánlatok érvényesek; a MAGICALCODE30 online webshop kód.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "mohito"
    ],
    "coupon": {
      "title": "MOHITO App áruházi ajánlatok & Click&Collect kedvezmény",
      "discountBadge": "APP AKCIÓ",
      "code": "MOHITO App",
      "redemptionType": "app_redirect",
      "appName": "MOHITO App",
      "minSpendHuf": 10000,
      "estimatedSavingHuf": 2200,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos app",
      "barcodeDigits": "",
      "note": "Üzletben a MOHITO App ajánlatai érvényesek; online rendeléshez az EXTRA25 az Online fülön.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "ecipo",
      "modivo"
    ],
    "coupon": {
      "title": "MODIVOclub / ecipo App pontbeváltás & Click&Collect próbapont",
      "discountBadge": "MODIVOCLUB",
      "code": "MODIVO App",
      "redemptionType": "app_redirect",
      "appName": "MODIVO / ecipo App",
      "minSpendHuf": 15000,
      "estimatedSavingHuf": 3000,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "Üzleti átvételnél a MODIVOclub tagság él (online MYAPP kód az Online fülön érhető el).",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "obi"
    ],
    "coupon": {
      "title": "heyOBI app barkács- és szezonális klubkedvezmények",
      "discountBadge": "heyOBI",
      "code": "heyOBI App",
      "redemptionType": "app_redirect",
      "appName": "heyOBI",
      "minSpendHuf": 10000,
      "estimatedSavingHuf": 1800,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Olvasd le a heyOBI digitális kártyádat fizetés előtt az OBI pénztárnál.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "ikea"
    ],
    "coupon": {
      "title": "IKEA Family klubárak téli bútorokra & svéd bisztróra",
      "discountBadge": "FAMILY",
      "code": "IKEA App",
      "redemptionType": "app_redirect",
      "appName": "IKEA App (Family)",
      "minSpendHuf": 5000,
      "estimatedSavingHuf": 2000,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "IKEA Family",
      "barcodeDigits": "",
      "note": "Használd a saját IKEA Family kártyádat vagy az IKEA appot az azonnali klubárakért.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "fressnapf"
    ],
    "coupon": {
      "title": "Fressnapf Friends app kuponok kisállateledelre és felszerelésre",
      "discountBadge": "FRIENDS",
      "code": "Fressnapf HU",
      "redemptionType": "app_redirect",
      "appName": "Fressnapf HU",
      "minSpendHuf": 6000,
      "estimatedSavingHuf": 1200,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos hűségapp",
      "barcodeDigits": "",
      "note": "Aktiváld a Fressnapf HU alkalmazásban és olvasd le a Friends kódot fizetésnél.",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "mediamarkt",
      "media markt"
    ],
    "coupon": {
      "title": "myMediaMarkt pontgyűjtés & áruházi klubajánlatok (app QR)",
      "discountBadge": "MYMEDIAMARKT",
      "code": "myMediaMarkt App",
      "redemptionType": "app_redirect",
      "appName": "myMediaMarkt App",
      "minSpendHuf": 10000,
      "estimatedSavingHuf": 2000,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "Kasszánál csak a myMediaMarkt app digitális kártya él (az online Tefal kód az Online fülön van).",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "alza"
    ],
    "coupon": {
      "title": "Alza App & AlzaPlus+ szaküzleti átvételi kedvezmények",
      "discountBadge": "ALZAPLUS+",
      "code": "Alza App",
      "redemptionType": "app_redirect",
      "appName": "Alza App (AlzaPlus+)",
      "minSpendHuf": 10000,
      "estimatedSavingHuf": 2000,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos app",
      "barcodeDigits": "",
      "note": "Szaküzletben az appban előre rögzített rendelés/AlzaPlus+ QR érvényes (ALZANAPOK webkód az Online fülön).",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "emag"
    ],
    "coupon": {
      "title": "eMAG Genius & App áruházi átvételi kedvezmények",
      "discountBadge": "GENIUS",
      "code": "eMAG App",
      "redemptionType": "app_redirect",
      "appName": "eMAG App (Genius)",
      "minSpendHuf": 10000,
      "estimatedSavingHuf": 2200,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos app",
      "barcodeDigits": "",
      "note": "A showroomban az appban előre megrendelt kosárra él a kedvezmény (online szezon20 kód az Online fülön).",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "mountex"
    ],
    "coupon": {
      "title": "Mountex Törzsvásárlói Program áruházi kedvezmények",
      "discountBadge": "TÖRZSVÁSÁRLÓ",
      "code": "Mountex Kártya",
      "redemptionType": "app_redirect",
      "appName": "Mountex.hu",
      "minSpendHuf": 15000,
      "estimatedSavingHuf": 3000,
      "expiresLabel": "Folyamatos",
      "verifiedLabel": "Hivatalos klub",
      "barcodeDigits": "",
      "note": "Üzletben törzsvásárlói név/kártya alapján él a kedvezmény (webshop kódok az Online fülön).",
      "offerKind": "loyalty_app"
    }
  },
  {
    "tokens": [
      "cinema city",
      "telekom",
      "magenta"
    ],
    "coupon": {
      "title": "Telekom Magenta Moments -15% mozijegy (hétfő–péntek) a pénztárnál",
      "discountBadge": "-15%",
      "code": "Telekom App",
      "redemptionType": "app_redirect",
      "appName": "Telekom App (Magenta Moments)",
      "minSpendHuf": 2000,
      "estimatedSavingHuf": 600,
      "expiresLabel": "Heti / havi ajánlat",
      "verifiedLabel": "Hivatalos kampány",
      "barcodeDigits": "",
      "note": "Nyisd meg a Telekom App -> Magenta Moments menüt a helyszínen generált kedvezménykódért.",
      "offerKind": "coupon"
    }
  }
];

let activeChainCouponRules: ChainCouponRule[] = CHAIN_COUPON_RULES;

const DEFAULT_CHAIN_RULES_FEED_URL =
  "https://peklaszlo777-glitch.github.io/Kupongo/chain-rules-feed.json";

function getChainRulesCandidateUrls(): string[] {
  const urls: string[] = [];
  if (typeof window !== "undefined" && window.location?.origin) {
    const path = window.location.pathname || "/";
    const base = path.startsWith("/Kupongo") ? "/Kupongo" : "";
    urls.push(`${window.location.origin}${base}/chain-rules-feed.json`);
  }
  if (!urls.includes(DEFAULT_CHAIN_RULES_FEED_URL)) {
    urls.push(DEFAULT_CHAIN_RULES_FEED_URL);
  }
  return urls;
}

function isValidChainCouponRule(raw: unknown): raw is ChainCouponRule {
  if (!raw || typeof raw !== "object") return false;
  const item = raw as Record<string, unknown>;
  if (!Array.isArray(item.tokens) || item.tokens.length === 0) return false;
  if (!item.tokens.every((t) => typeof t === "string" && t.trim().length >= 2)) {
    return false;
  }
  if (!item.coupon || typeof item.coupon !== "object") return false;
  const coupon = item.coupon as Record<string, unknown>;
  return (
    typeof coupon.title === "string" &&
    coupon.title.trim().length > 0 &&
    typeof coupon.discountBadge === "string" &&
    typeof coupon.expiresLabel === "string"
  );
}

export function applyRemoteChainCouponRules(rules: unknown[]): number {
  const valid = rules.filter(isValidChainCouponRule);
  if (valid.length === 0) return 0;
  activeChainCouponRules = valid;
  return valid.length;
}

export function resetChainCouponRulesToBundled(): void {
  activeChainCouponRules = CHAIN_COUPON_RULES;
}

export function getActiveChainCouponRulesCount(): number {
  return activeChainCouponRules.length;
}

export async function refreshChainCouponRules(): Promise<{
  count: number;
  source: "remote" | "bundled";
  updatedAtIso?: string;
}> {
  for (const baseUrl of getChainRulesCandidateUrls()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      const sep = baseUrl.includes("?") ? "&" : "?";
      const res = await fetch(`${baseUrl}${sep}t=${Date.now()}`, {
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        updatedAtIso?: string;
        rules?: unknown[];
      };
      if (!Array.isArray(json.rules) || json.rules.length === 0) continue;
      const applied = applyRemoteChainCouponRules(json.rules);
      if (applied > 0) {
        return {
          count: applied,
          source: "remote",
          updatedAtIso: json.updatedAtIso,
        };
      }
    } catch {
      // fallback to next endpoint or bundled rules
    } finally {
      clearTimeout(timer);
    }
  }
  return { count: activeChainCouponRules.length, source: "bundled" };
}

export function isStoreCouponExpired(
  coupon: Pick<StoreCoupon, "expiresLabel">,
  nowMs: number = Date.now()
): boolean {
  const label = (coupon.expiresLabel || "").trim();
  const match = label.match(/^(\d{4})\.(\d{2})\.(\d{2})\.?$/);
  if (!match) return false;
  const [, year, month, day] = match;
  const endOfDayMs = Date.parse(`${year}-${month}-${day}T23:59:59+01:00`);
  return Number.isFinite(endOfDayMs) && endOfDayMs < nowMs;
}

export function matchChainCoupons(
  storeName: string,
  nowMs: number = Date.now()
): StoreCoupon[] {
  const norm = normalizeText(storeName);
  if (!norm) return [];

  if (NO_ACTIVE_COUPON_TOKENS.some((tok) => hasBrandToken(norm, tok))) {
    return [];
  }

  for (const rule of activeChainCouponRules) {
    if (rule.tokens.some((tok) => hasBrandToken(norm, tok))) {
      if (isStoreCouponExpired(rule.coupon, nowMs)) {
        return [];
      }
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

function matchesKnownLoyaltyProgram(
  storeName: string,
  extraLoyaltyKeywords: string[] = []
): boolean {
  const normalized = normalizeText(storeName);
  if (!normalized) return false;

  const matchesKeyword = (keyword: string): boolean => {
    const token = normalizeText(keyword);
    if (!token || token.length < 2) return false;
    return hasBrandToken(normalized, token);
  };

  if (extraLoyaltyKeywords.some(matchesKeyword)) {
    return true;
  }

  return LOYALTY_BRAND_PRESETS.some((preset) =>
    [preset.brandName, ...preset.matchKeywords].some(matchesKeyword)
  );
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
  return /^(fast_food|cafe|pharmacy|fuel|restaurant|cinema)$/.test(amenity);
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
  fallbackAreaLabel?: string | null,
  extraLoyaltyKeywords: string[] = []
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
        : fallbackAreaLabel || "Közeli üzlet";

    const normName = normalizeText(name);
    const isDup = parsed.some(
      (existing) =>
        normalizeText(existing.store.name) === normName &&
        haversineMeters(existing.store.lat, existing.store.lng, lat!, lng!) <= 60
    );
    if (isDup) continue;

    const id = `osm-${el.type || "n"}-${el.id ?? parsed.length}`;
    const coupons = matchChainCoupons(tags.brand ? `${name} ${tags.brand}` : name);
    // Keep real locations for saved loyalty cards even when this chain has no
    // current Kupongo coupon. UI coupon lists still filter these stores out.
    if (
      coupons.length === 0 &&
      !matchesKnownLoyaltyProgram(
        tags.brand ? `${name} ${tags.brand}` : name,
        extraLoyaltyKeywords
      )
    ) continue;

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
  node["amenity"~"fast_food|cafe|pharmacy|fuel|restaurant|cinema"]["name"](around:${radiusMeters},${lat},${lng});
  way["amenity"~"fast_food|cafe|pharmacy|fuel|restaurant|cinema"]["name"](around:${radiusMeters},${lat},${lng});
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
  keywordsKey: string;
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
  forceRefresh = false,
  extraLoyaltyKeywords: string[] = []
): Promise<{
  stores: RetailStore[];
  source: "osm-core" | "overpass" | "fallback";
  areaLabel: string | null;
}> {
  const keywordsKey = Array.from(
    new Set(extraLoyaltyKeywords.map((k) => normalizeText(k)).filter(Boolean))
  )
    .sort()
    .join("|");

  if (
    !forceRefresh &&
    cachedNearbyResult &&
    cachedNearbyResult.keywordsKey === keywordsKey &&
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
      const stores = parseOsmMapElements(
        coreRes.elements,
        lat,
        lng,
        areaLabel,
        extraLoyaltyKeywords
      );
      if (stores.length > 0) {
        const result = {
          stores,
          source: "osm-core" as const,
          areaLabel,
        };
        cachedNearbyResult = {
          lat,
          lng,
          keywordsKey,
          timestampMs: Date.now(),
          result,
        };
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
      const stores = parseOsmMapElements(
        elements,
        lat,
        lng,
        areaLabel,
        extraLoyaltyKeywords
      );
      if (stores.length > 0) {
        const result = {
          stores,
          source: "overpass" as const,
          areaLabel,
        };
        cachedNearbyResult = {
          lat,
          lng,
          keywordsKey,
          timestampMs: Date.now(),
          result,
        };
        return result;
      }
    }

    const nomElements = await fetchFromNominatimPoiSearch(lat, lng, 3200);
    if (nomElements.length > 0) {
      const areaLabel = reverseLabel || extractTopAreaLabel(nomElements);
      const stores = parseOsmMapElements(
        nomElements,
        lat,
        lng,
        areaLabel,
        extraLoyaltyKeywords
      );
      if (stores.length > 0) {
        const result = {
          stores,
          source: "overpass" as const,
          areaLabel,
        };
        cachedNearbyResult = {
          lat,
          lng,
          keywordsKey,
          timestampMs: Date.now(),
          result,
        };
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
