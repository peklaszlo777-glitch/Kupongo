import { LoyaltyCard, MallZone } from "../types/coupon";

export const HUNGARIAN_MALLS: MallZone[] = [
  {
    id: "westend",
    name: "Westend Bevásárlóközpont",
    city: "Budapest",
    lat: 47.5138,
    lng: 19.0598,
    radiusMeters: 320,
  },
  {
    id: "allee",
    name: "Allee Bevásárlóközpont",
    city: "Budapest",
    lat: 47.4751,
    lng: 19.0488,
    radiusMeters: 300,
  },
  {
    id: "arena",
    name: "Aréna Mall",
    city: "Budapest",
    lat: 47.4998,
    lng: 19.0921,
    radiusMeters: 320,
  },
  {
    id: "mammut",
    name: "Mammut Bevásárlóközpont",
    city: "Budapest",
    lat: 47.5087,
    lng: 19.0266,
    radiusMeters: 300,
  },
  {
    id: "etele",
    name: "Etele Plaza",
    city: "Budapest",
    lat: 47.4638,
    lng: 19.0235,
    radiusMeters: 320,
  },
  {
    id: "forum-debrecen",
    name: "Fórum Debrecen",
    city: "Debrecen",
    lat: 47.5316,
    lng: 21.6273,
    radiusMeters: 320,
  },
  {
    id: "arkad-gyor",
    name: "Árkád Győr",
    city: "Győr",
    lat: 47.6844,
    lng: 17.6384,
    radiusMeters: 320,
  },
  {
    id: "arkad-szeged",
    name: "Árkád Szeged",
    city: "Szeged",
    lat: 46.2543,
    lng: 20.1396,
    radiusMeters: 320,
  },
];

export interface LoyaltyBrandPreset {
  brandName: string;
  brandShort: string;
  accentHex: string;
  matchKeywords: string[];
  defaultNote: string;
}

export const LOYALTY_BRAND_PRESETS: LoyaltyBrandPreset[] = [
  {
    brandName: "Rossmann+",
    brandShort: "RO",
    accentHex: "#C94A78",
    matchKeywords: ["rossmann"],
    defaultNote: "Pénztárnál vagy önkiszolgáló kasszánál szkennelhető.",
  },
  {
    brandName: "SuperShop",
    brandShort: "SS",
    accentHex: "#D9B166",
    matchKeywords: ["spar", "supershop", "omv"],
    defaultNote: "SPAR / Interspar / OMV pontgyűjtéshez és kuponokhoz.",
  },
  {
    brandName: "dm Active Beauty",
    brandShort: "dm",
    accentHex: "#46BFA8",
    matchKeywords: ["dm", "drogéria"],
    defaultNote: "Pontszorzó kuponok beváltásához mutasd fel!",
  },
  {
    brandName: "Tesco Clubcard",
    brandShort: "TC",
    accentHex: "#D9786C",
    matchKeywords: ["tesco", "clubcard"],
    defaultNote: "Azonnali Clubcard árakhoz a kasszánál.",
  },
  {
    brandName: "Lidl Plus",
    brandShort: "LP",
    accentHex: "#D9B166",
    matchKeywords: ["lidl"],
    defaultNote: "Digitális Lidl Plus aktivált kuponok mellé.",
  },
  {
    brandName: "MOL Move",
    brandShort: "MM",
    accentHex: "#46BFA8",
    matchKeywords: ["mol", "fresh corner"],
    defaultNote: "Tankolásnál és Fresh Corner kávénál olvasható le.",
  },
  {
    brandName: "Shell ClubSmart",
    brandShort: "SH",
    accentHex: "#D9B166",
    matchKeywords: ["shell", "clubsmart"],
    defaultNote: "Shell kutakon pontgyűjtéshez és VIP kuponokhoz.",
  },
  {
    brandName: "OkosAuchan",
    brandShort: "AU",
    accentHex: "#C94A78",
    matchKeywords: ["auchan", "bizalom", "okauchan"],
    defaultNote: "Auchan Bizalomkártya pontokhoz és kuponokhoz.",
  },
  {
    brandName: "PENNY Kártya",
    brandShort: "PE",
    accentHex: "#D9786C",
    matchKeywords: ["penny"],
    defaultNote: "PENNY Kártya kasszánál leolvasható az extra árakhoz.",
  },
  {
    brandName: "heyOBI",
    brandShort: "OB",
    accentHex: "#D9B166",
    matchKeywords: ["obi", "heyobi"],
    defaultNote: "heyOBI digitális törzsvásárlói kártya.",
  },
  {
    brandName: "BENU Hűség",
    brandShort: "BE",
    accentHex: "#46BFA8",
    matchKeywords: ["benu"],
    defaultNote: "BENU gyógyszertári hűségkártya.",
  },
  {
    brandName: "Decathlon",
    brandShort: "DC",
    accentHex: "#46BFA8",
    matchKeywords: ["decathlon"],
    defaultNote: "Sportpontokhoz és blokk nélküli garanciához.",
  },
  {
    brandName: "IKEA Family",
    brandShort: "IK",
    accentHex: "#D9786C",
    matchKeywords: ["ikea"],
    defaultNote: "IKEA Family kedvezményes árakhoz és kávéhoz.",
  },
];

export const INITIAL_LOYALTY_CARDS: LoyaltyCard[] = [
  {
    id: "lc-rossmann-demo",
    brandName: "Rossmann+",
    brandShort: "RO",
    cardNumber: "5990008412209",
    accentHex: "#C94A78",
    matchKeywords: ["rossmann"],
    note: "Minta kártya — cseréld le a sajátodra a + Új kártya / Szkennelés gombbal!",
    createdAtIso: "2026-12-01T10:00:00.000Z",
    isDemo: true,
  },
  {
    id: "lc-supershop-demo",
    brandName: "SuperShop",
    brandShort: "SS",
    cardNumber: "9821004407812",
    accentHex: "#D9B166",
    matchKeywords: ["spar", "supershop", "omv"],
    note: "Minta kártya — cseréld le a sajátodra a + Új kártya / Szkennelés gombbal!",
    createdAtIso: "2026-12-01T10:05:00.000Z",
    isDemo: true,
  },
];
