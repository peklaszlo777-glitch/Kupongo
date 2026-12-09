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
    accentHex: "#FF2E88",
    matchKeywords: ["rossmann"],
    defaultNote: "Pénztárnál vagy önkiszolgáló kasszánál szkennelhető.",
  },
  {
    brandName: "SuperShop",
    brandShort: "SS",
    accentHex: "#FFB84D",
    matchKeywords: ["spar", "supershop", "omv"],
    defaultNote: "SPAR / Interspar / OMV pontgyűjtéshez és kuponokhoz.",
  },
  {
    brandName: "dm Active Beauty",
    brandShort: "dm",
    accentHex: "#14F1D9",
    matchKeywords: ["dm", "drogéria"],
    defaultNote: "Pontszorzó kuponok beváltásához mutasd fel!",
  },
  {
    brandName: "Tesco Clubcard",
    brandShort: "TC",
    accentHex: "#FF7A59",
    matchKeywords: ["tesco", "clubcard"],
    defaultNote: "Azonnali Clubcard árakhoz a kasszánál.",
  },
  {
    brandName: "Lidl Plus",
    brandShort: "LP",
    accentHex: "#FFB84D",
    matchKeywords: ["lidl"],
    defaultNote: "Digitális Lidl Plus aktivált kuponok mellé.",
  },
  {
    brandName: "Decathlon",
    brandShort: "DC",
    accentHex: "#14F1D9",
    matchKeywords: ["decathlon"],
    defaultNote: "Sportpontokhoz és blokk nélküli garanciához.",
  },
  {
    brandName: "IKEA Family",
    brandShort: "IK",
    accentHex: "#FF7A59",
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
    accentHex: "#FF2E88",
    matchKeywords: ["rossmann"],
    note: "Rossmann+ VIP kártya — automatikusan felugrik a Rossmann boltokban.",
    createdAtIso: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "lc-supershop-demo",
    brandName: "SuperShop",
    brandShort: "SS",
    cardNumber: "9821004407812",
    accentHex: "#FFB84D",
    matchKeywords: ["spar", "supershop", "omv"],
    note: "SuperShop törzsvásárlói vonalkód",
    createdAtIso: "2026-12-01T10:05:00.000Z",
  },
];
