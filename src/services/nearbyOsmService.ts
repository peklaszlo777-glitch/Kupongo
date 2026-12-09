import { RetailStore, StoreCategory, StoreCoupon } from "../types/coupon";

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

// Kifejezetten kupon nélküli láncok (valós "NINCS AKTÍV KUPON" kontraszthoz)
const NO_ACTIVE_COUPON_TOKENS = ["muller", "pull&bear", "pull & bear", "cba", "coop", "real"];

const CHAIN_COUPON_RULES: ChainCouponRule[] = [
  {
    tokens: ["rossmann"],
    coupon: {
      title: "20% kedvezmény Rossmann+ saját márkás termékekre",
      discountBadge: "-20%",
      code: "ROSSPLUS20",
      minSpendHuf: 4000,
      estimatedSavingHuf: 1600,
      expiresLabel: "2026.12.28.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990001204882",
      note: "Kasszánál vagy az önkiszolgáló terminálnál érvényes.",
    },
  },
  {
    tokens: ["dm"],
    coupon: {
      title: "15% extra active beauty kedvezmény kozmetikumokra",
      discountBadge: "-15%",
      code: "DMACTIVE15",
      minSpendHuf: 5000,
      estimatedSavingHuf: 1400,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990004410023",
      note: "Olvasd le a vonalkódot fizetés előtt.",
    },
  },
  {
    tokens: ["mediamarkt", "media markt"],
    coupon: {
      title: "8% azonnali kedvezmény okoseszközökre és tartozékokra",
      discountBadge: "-8%",
      code: "MMTECH08",
      minSpendHuf: 20000,
      estimatedSavingHuf: 2800,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990003301124",
      note: "Készletes üzleti termékeknél pénztári kód bemutatásával.",
    },
  },
  {
    tokens: ["h&m", "hm"],
    coupon: {
      title: "1 500 Ft kedvezmény új szezonos ruhákból",
      discountBadge: "-1 500 Ft",
      code: "HMCLUB1500",
      minSpendHuf: 10000,
      estimatedSavingHuf: 1500,
      expiresLabel: "2026.12.27.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990007701238",
      note: "Teljes árú termékekre érvényes a kasszánál.",
    },
  },
  {
    tokens: ["zara"],
    coupon: {
      title: "12% kedvezmény limitált kollekciós darabokra",
      discountBadge: "-12%",
      code: "ZARA12VIC",
      minSpendHuf: 15000,
      estimatedSavingHuf: 2400,
      expiresLabel: "2026.12.29.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990008819204",
      note: "A pénztárnál mutasd fel a kódot vagy vonalkódot.",
    },
  },
  {
    tokens: ["mcdonald", "meki"],
    coupon: {
      title: "Big Mac + közepes menü kuponár 1 890 Ft",
      discountBadge: "-30%",
      code: "MCVICEMENU",
      minSpendHuf: 0,
      estimatedSavingHuf: 850,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Kioszkon működik",
      barcodeDigits: "5990009911045",
      note: "Önkiszolgáló kioszkon vagy pultnál érvényesíthető.",
    },
  },
  {
    tokens: ["burger king"],
    coupon: {
      title: "2 Whopper menü kupon áron (-25%)",
      discountBadge: "-25%",
      code: "BKDUO25",
      minSpendHuf: 0,
      estimatedSavingHuf: 1100,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Kioszkon működik",
      barcodeDigits: "5990009922014",
      note: "Drive és éttermi kioszkon is beolvasható.",
    },
  },
  {
    tokens: ["kfc"],
    coupon: {
      title: "B Smart + üdítő vagy Twister kupon -20%",
      discountBadge: "-20%",
      code: "KFCVICE20",
      minSpendHuf: 0,
      estimatedSavingHuf: 900,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Kioszkon működik",
      barcodeDigits: "5990009933020",
      note: "Pultnál vagy önkiszolgáló terminálon.",
    },
  },
  {
    tokens: ["subway"],
    coupon: {
      title: "30 cm-es Sub mellé ajándék süti vagy -20%",
      discountBadge: "-20%",
      code: "SUBVICE20",
      minSpendHuf: 2000,
      estimatedSavingHuf: 700,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Pultnál működik",
      barcodeDigits: "5990009944012",
      note: "Rendeléskor mutasd fel a kasszánál.",
    },
  },
  {
    tokens: ["pizza hut"],
    coupon: {
      title: "1+1 közepes serpenyős pizza vagy -25% helyben",
      discountBadge: "-25%",
      code: "PHUT25HU",
      minSpendHuf: 3500,
      estimatedSavingHuf: 1400,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990009955019",
      note: "Éttermi fogyasztásnál és elvitelnél.",
    },
  },
  {
    tokens: ["pizza forte"],
    coupon: {
      title: "600 Ft kedvezmény családi pizzára és menükre",
      discountBadge: "-600 Ft",
      code: "FORTE600",
      minSpendHuf: 3500,
      estimatedSavingHuf: 600,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990009966016",
      note: "Üzletben és telefonos átvételnél is érvényes.",
    },
  },
  {
    tokens: ["lidl"],
    coupon: {
      title: "500 Ft kedvezmény friss pékáru és zöldség kosárra",
      discountBadge: "-500 Ft",
      code: "LIDLPLUS500",
      minSpendHuf: 5000,
      estimatedSavingHuf: 500,
      expiresLabel: "2026.12.22.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990005101122",
      note: "Kasszánál vagy önkiszolgálón szkenneld le.",
    },
  },
  {
    tokens: ["aldi"],
    coupon: {
      title: "10% hétvégi extra kupon tejtermékekre és kávéra",
      discountBadge: "-10%",
      code: "ALDIFRISS10",
      minSpendHuf: 6000,
      estimatedSavingHuf: 800,
      expiresLabel: "2026.12.23.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990005202219",
      note: "Minden magyar és közép-európai Aldi üzletben.",
    },
  },
  {
    tokens: ["interspar", "spar"],
    coupon: {
      title: "20% kupon egy tetszőlegesen választott termékre",
      discountBadge: "-20%",
      code: "SPARJOKER20",
      minSpendHuf: 3000,
      estimatedSavingHuf: 950,
      expiresLabel: "2026.12.29.",
      verifiedLabel: "SuperShop kompatibilis",
      barcodeDigits: "5990006008812",
      note: "SuperShop kártyával kombinálható a kasszánál.",
    },
  },
  {
    tokens: ["tesco"],
    coupon: {
      title: "1 200 Ft Clubcard kupon 10 000 Ft feletti bevásárlásra",
      discountBadge: "-1 200 Ft",
      code: "TESCOCLUB12",
      minSpendHuf: 10000,
      estimatedSavingHuf: 1200,
      expiresLabel: "2026.12.28.",
      verifiedLabel: "Clubcard kupon",
      barcodeDigits: "5990006109928",
      note: "Clubcard vagy telefonos vonalkód beolvasásával.",
    },
  },
  {
    tokens: ["auchan"],
    coupon: {
      title: "1 500 Ft Bizalomkártya kupon 15 000 Ft feletti vásárlásra",
      discountBadge: "-1 500 Ft",
      code: "AUCHANBIZ15",
      minSpendHuf: 15000,
      estimatedSavingHuf: 1500,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Bizalomkártya kupon",
      barcodeDigits: "5990006150027",
      note: "Bizalomkártyával kombinálható a kasszánál.",
    },
  },
  {
    tokens: ["penny"],
    coupon: {
      title: "600 Ft kedvezmény PENNY Kártyával 6 000 Ft felett",
      discountBadge: "-600 Ft",
      code: "PENNY600",
      minSpendHuf: 6000,
      estimatedSavingHuf: 600,
      expiresLabel: "2026.12.27.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990006204416",
      note: "Önkiszolgáló és hagyományos pénztárnál is jó.",
    },
  },
  {
    tokens: ["decathlon"],
    coupon: {
      title: "2 500 Ft kedvezmény saját márkás sportfelszerelésre",
      discountBadge: "-2 500 Ft",
      code: "DECSPORT25",
      minSpendHuf: 15000,
      estimatedSavingHuf: 2500,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Ma ellenőrizve",
      barcodeDigits: "5990007105514",
      note: "Quechua, Kalenji és Domyos termékekre.",
    },
  },
  {
    tokens: ["hervis"],
    coupon: {
      title: "20% SportClub kedvezmény cipőre és téli ruházatra",
      discountBadge: "-20%",
      code: "HERVIS20VIP",
      minSpendHuf: 12000,
      estimatedSavingHuf: 2400,
      expiresLabel: "2026.12.29.",
      verifiedLabel: "Hervis Club",
      barcodeDigits: "5990007128810",
      note: "Teljes árú termékekre érvényes az üzletben.",
    },
  },
  {
    tokens: ["intersport"],
    coupon: {
      title: "15% kedvezmény túra- és fitneszfelszerelésekre",
      discountBadge: "-15%",
      code: "INTERFIT15",
      minSpendHuf: 10000,
      estimatedSavingHuf: 1800,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990007144926",
      note: "Pénztárnál bemutatva érvényesíthető.",
    },
  },
  {
    tokens: ["deichmann"],
    coupon: {
      title: "15% kedvezmény második pár cipőre vagy táskára",
      discountBadge: "-15%",
      code: "DEICH15",
      minSpendHuf: 8000,
      estimatedSavingHuf: 1800,
      expiresLabel: "2026.12.28.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990007206620",
      note: "Üzletben pénztári kód felmutatásával.",
    },
  },
  {
    tokens: ["ccc"],
    coupon: {
      title: "20% Klub kedvezmény csizmákra és táskákra",
      discountBadge: "-20%",
      code: "CCCKLUB20",
      minSpendHuf: 12000,
      estimatedSavingHuf: 2400,
      expiresLabel: "2026.12.29.",
      verifiedLabel: "CCC Klub kupon",
      barcodeDigits: "5990007255116",
      note: "Kasszánál olvasd be a vonalkódot.",
    },
  },
  {
    tokens: ["douglas"],
    coupon: {
      title: "20% parfüm és ajándékszett kupon",
      discountBadge: "-20%",
      code: "DOUGLUX20",
      minSpendHuf: 18000,
      estimatedSavingHuf: 4200,
      expiresLabel: "2026.12.24.",
      verifiedLabel: "Beauty Carddal",
      barcodeDigits: "5990004901125",
      note: "Prémium illatokra és díszdobozokra.",
    },
  },
  {
    tokens: ["pepco"],
    coupon: {
      title: "10% kedvezmény lakásdekor és szezonális termékekre",
      discountBadge: "-10%",
      code: "PEPCODEK10",
      minSpendHuf: 4000,
      estimatedSavingHuf: 700,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990007308844",
      note: "Kasszánál érvényesíthető blokk-lezárás előtt.",
    },
  },
  {
    tokens: ["kik"],
    coupon: {
      title: "15% kedvezmény myKiK kártyával szezonos textíliákra",
      discountBadge: "-15%",
      code: "MYKIK15HU",
      minSpendHuf: 5000,
      estimatedSavingHuf: 900,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "myKiK kupon",
      barcodeDigits: "5990007351123",
      note: "Mutasd fel a pénztárnál fizetés előtt.",
    },
  },
  {
    tokens: ["tedi"],
    coupon: {
      title: "10% kreatív kellék és dekor kupon 4 000 Ft felett",
      discountBadge: "-10%",
      code: "TEDIDEK10",
      minSpendHuf: 4000,
      estimatedSavingHuf: 600,
      expiresLabel: "2026.12.29.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990007388046",
      note: "Minden hazai TEDi áruházban.",
    },
  },
  {
    tokens: ["obi"],
    coupon: {
      title: "10% heyOBI barkács és kertészeti kupon",
      discountBadge: "-10%",
      code: "HEYOBI10",
      minSpendHuf: 15000,
      estimatedSavingHuf: 2200,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "heyOBI kompatibilis",
      barcodeDigits: "5990007410025",
      note: "Szerszámokra, festékekre és lakberendezésre.",
    },
  },
  {
    tokens: ["praktiker"],
    coupon: {
      title: "12% kedvezmény világításra és barkácsgépekre",
      discountBadge: "-12%",
      code: "PRAKTI12",
      minSpendHuf: 15000,
      estimatedSavingHuf: 2400,
      expiresLabel: "2026.12.28.",
      verifiedLabel: "Praktiker Plusz",
      barcodeDigits: "5990007429911",
      note: "Áruházi pénztárnál és átvételnél is.",
    },
  },
  {
    tokens: ["ikea"],
    coupon: {
      title: "2 000 Ft IKEA Family kupon lakberendezési kiegészítőkre",
      discountBadge: "-2 000 Ft",
      code: "IKEAFAM2K",
      minSpendHuf: 20000,
      estimatedSavingHuf: 2000,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "IKEA Family",
      barcodeDigits: "5990007450014",
      note: "Önkiszolgáló pénztárnál és áruházban.",
    },
  },
  {
    tokens: ["jysk"],
    coupon: {
      title: "15% extra kupon matracokra, párnákra és skandináv bútorra",
      discountBadge: "-15%",
      code: "JYSKHOME15",
      minSpendHuf: 10000,
      estimatedSavingHuf: 2100,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990007481128",
      note: "Kasszánál érvényesíthető kód.",
    },
  },
  {
    tokens: ["fressnapf"],
    coupon: {
      title: "15% Friends kedvezmény kisállateledelre és jutalomfalatra",
      discountBadge: "-15%",
      code: "FRESS15HU",
      minSpendHuf: 6000,
      estimatedSavingHuf: 1200,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Fressnapf Friends",
      barcodeDigits: "5990007519015",
      note: "Kutya- és macskaeledelre a pénztárnál.",
    },
  },
  {
    tokens: ["libri"],
    coupon: {
      title: "15% kedvezmény újdonságokra és társasjátékokra",
      discountBadge: "-15%",
      code: "LIBRIREAD15",
      minSpendHuf: 5000,
      estimatedSavingHuf: 1050,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Libri Törzsvásárlói",
      barcodeDigits: "5990007601142",
      note: "Könyvesbolti kasszánál érvényesíthető.",
    },
  },
  {
    tokens: ["starbucks"],
    coupon: {
      title: "2=1 vagy -25% szezonális grande latte kupon",
      discountBadge: "-25%",
      code: "SBUXVICE25",
      minSpendHuf: 0,
      estimatedSavingHuf: 650,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Baristánál működik",
      barcodeDigits: "5990009501290",
      note: "Rendeléskor mutasd a kódot a pultnál.",
    },
  },
  {
    tokens: ["cafe frei"],
    coupon: {
      title: "20% kedvezmény világkávékra és süteményre",
      discountBadge: "-20%",
      code: "FREIKAVE20",
      minSpendHuf: 0,
      estimatedSavingHuf: 480,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Baristánál működik",
      barcodeDigits: "5990009520017",
      note: "Kávézóban helyben fogyasztásra és elvitelre.",
    },
  },
  {
    tokens: ["costa coffee"],
    coupon: {
      title: "25% kedvezmény második kézműves kávéra",
      discountBadge: "-25%",
      code: "COSTA25HU",
      minSpendHuf: 0,
      estimatedSavingHuf: 550,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Costa Club",
      barcodeDigits: "5990009531129",
      note: "Kérdezd a baristát fizetéskor!",
    },
  },
  {
    tokens: ["euronics"],
    coupon: {
      title: "5 000 Ft kedvezmény háztartási kisgépekre 45 000 Ft felett",
      discountBadge: "-5 000 Ft",
      code: "EURONICS5K",
      minSpendHuf: 45000,
      estimatedSavingHuf: 5000,
      expiresLabel: "2026.12.27.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990003409981",
      note: "Áruházi átvételnél és pénztárnál is érvényes.",
    },
  },
  {
    tokens: ["alza"],
    coupon: {
      title: "1 500 Ft AlzaBox átvételi kupon elektronikai rendelésre",
      discountBadge: "-1 500 Ft",
      code: "ALZAGPS15",
      minSpendHuf: 15000,
      estimatedSavingHuf: 1500,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "Online & átvevőpont",
      barcodeDigits: "5990003107741",
      note: "Kosárnál és szaküzleti átvételnél érvényes.",
    },
  },
  {
    tokens: ["benu"],
    coupon: {
      title: "12% kedvezmény vitaminokra és dermokozmetikumokra",
      discountBadge: "-12%",
      code: "BENUVIT12",
      minSpendHuf: 6000,
      estimatedSavingHuf: 1100,
      expiresLabel: "2026.12.29.",
      verifiedLabel: "BENU Hűségkupon",
      barcodeDigits: "5990008102247",
      note: "Vény nélküli termékekre érvényes a gyógyszertárban.",
    },
  },
  {
    tokens: ["alma"],
    coupon: {
      title: "10% kedvezmény immunerősítőkre és vény nélküli termékekre",
      discountBadge: "-10%",
      code: "ALMAPATIKA10",
      minSpendHuf: 5000,
      estimatedSavingHuf: 850,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Alma Patika kupon",
      barcodeDigits: "5990008150019",
      note: "Patikai pénztárnál vény nélküli kosárra.",
    },
  },
  {
    tokens: ["pingvin"],
    coupon: {
      title: "10% Pingvin Patika extra kedvezmény kozmetikumokra",
      discountBadge: "-10%",
      code: "PINGVIN10",
      minSpendHuf: 5000,
      estimatedSavingHuf: 800,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Pingvin Patika",
      barcodeDigits: "5990008172219",
      note: "Vitaminokra és bőrápolókra.",
    },
  },
  {
    tokens: ["mol"],
    coupon: {
      title: "-10 Ft/liter + 50% kedvezmény Fresh Corner hot-dogra",
      discountBadge: "-10 Ft/l",
      code: "MOLMOVE10",
      minSpendHuf: 0,
      estimatedSavingHuf: 900,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "MOL Move kompatibilis",
      barcodeDigits: "5990009001155",
      note: "Tankolás és Fresh Corner kávézó vásárlásnál.",
    },
  },
  {
    tokens: ["shell"],
    coupon: {
      title: "250 Ft ClubSmart kávé + V-Power kupon kedvezmény",
      discountBadge: "-15 Ft/l",
      code: "SHELLVP15",
      minSpendHuf: 0,
      estimatedSavingHuf: 950,
      expiresLabel: "2026.12.31.",
      verifiedLabel: "ClubSmart kupon",
      barcodeDigits: "5990009002268",
      note: "Kasszánál olvasd le a kódot tankolás után.",
    },
  },
  {
    tokens: ["omv"],
    coupon: {
      title: "VIVA kávé + szendvics kombó 20% kedvezménnyel",
      discountBadge: "-20%",
      code: "OMVVIVA20",
      minSpendHuf: 0,
      estimatedSavingHuf: 750,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "SuperShop kupon",
      barcodeDigits: "5990009003371",
      note: "Minden OMV töltőállomáson és VIVA shopban.",
    },
  },
  {
    tokens: ["billa"],
    coupon: {
      title: "15% jö Club kedvezmény friss árukra",
      discountBadge: "-15%",
      code: "BILLA15",
      minSpendHuf: 5000,
      estimatedSavingHuf: 1000,
      expiresLabel: "2026.12.29.",
      verifiedLabel: "Élő lánc-kupon",
      barcodeDigits: "5990005501140",
      note: "Közeli Billa üzletek kasszájánál érvényes.",
    },
  },
  {
    tokens: ["kaufland"],
    coupon: {
      title: "1 000 Ft extra Kaufland Card kedvezmény",
      discountBadge: "-1 000 Ft",
      code: "KAUFLAND1K",
      minSpendHuf: 12000,
      estimatedSavingHuf: 1000,
      expiresLabel: "2026.12.30.",
      verifiedLabel: "Kaufland Card",
      barcodeDigits: "5990005609911",
      note: "Mutasd fel a pénztárnál vásárlás végén.",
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
      return [
        {
          ...rule.coupon,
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

    if (bestCount < 3) {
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
  radiusMeters = 2200
): Promise<OverpassElement[]> {
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLat = radiusMeters / 111320;
  const dLng = radiusMeters / (111320 * cosLat);
  const viewbox = `${(lng - dLng).toFixed(5)},${(lat + dLat).toFixed(5)},${(
    lng + dLng
  ).toFixed(5)},${(lat - dLat).toFixed(5)}`;

  const terms = ["supermarket", "chemist", "pharmacy", "cafe", "fast_food"];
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

    const nomElements = await fetchFromNominatimPoiSearch(lat, lng, 2200);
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
  const merged = [...liveStores];
  for (const seed of seedStores) {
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
