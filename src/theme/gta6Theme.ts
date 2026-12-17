import { Platform } from "react-native";

export const KUPONGO_THEME = {
  colors: {
    // Calm Apple dark obsidian surfaces (neutral midnight slate)
    bgMidnight: "#09090F",
    bgTwilight: "#111119",
    bgSurface: "#14141D",
    bgElevated: "#1C1C28",
    bgGlass: "rgba(22, 22, 32, 0.78)",
    bgGlassControl: "rgba(28, 28, 40, 0.80)",
    bgGlassOpaque: "rgba(20, 20, 29, 0.96)",
    bgInset: "#0E0E16",

    // Refined Kupongo brand accents (restrained magenta-rose + luminous turquoise + warm gold)
    coral: "#E56E6E",
    hotPink: "#DC4E87",
    magenta: "#E56396",
    neonViolet: "#8568D9",
    purpleDeep: "#221D36",
    gold: "#E0B866",
    turquoise: "#36D5BE",
    mint: "#6AEAD6",

    // Apple-style label vibrancy hierarchy
    textIvory: "#F5F5F9",
    textDusk: "#A4A3B5",
    textMuted: "#6E6D82",

    // Hairline separators & subtle material rims
    borderSubtle: "rgba(255, 255, 255, 0.08)",
    borderStrong: "rgba(255, 255, 255, 0.14)",
    glassHighlight: "rgba(255, 255, 255, 0.16)",
    borderPink: "rgba(220, 78, 135, 0.30)",
    borderTurquoise: "rgba(54, 213, 190, 0.28)",
    borderGold: "rgba(224, 184, 102, 0.30)",

    // Tinted semantic fills (soft, never harsh neon)
    successBg: "rgba(54, 213, 190, 0.12)",
    warningBg: "rgba(224, 184, 102, 0.13)",
    dangerBg: "rgba(220, 78, 135, 0.13)",
    neutralFill: "rgba(255, 255, 255, 0.06)",
    neutralFillStrong: "rgba(255, 255, 255, 0.11)",
  },

  gradients: {
    sunsetHeader: ["#191624", "#12121C", "#09090F"] as const,
    brandAccent: ["#DC4E87", "#B84075"] as const,
    hotDeal: ["#DC4E87", "#C8437A"] as const,
    viceTurquoise: ["#36D5BE", "#27A89A"] as const,
    tabActive: ["#DC4E87", "#C04277"] as const,
    radarGlass: ["#151520", "#11121B", "#0E131B"] as const,
    storeAvatarHot: ["#321B2A", "#221728"] as const,
    storeAvatarEmpty: ["#1D1E2A", "#151621"] as const,
    noCoupon: ["#181822", "#12121B"] as const,
    scrollEdgeTop: ["rgba(9, 9, 15, 0.94)", "rgba(9, 9, 15, 0)"] as const,
    scrollEdgeBottom: ["rgba(9, 9, 15, 0)", "rgba(9, 9, 15, 0.92)"] as const,
  },

  shadows: {
    subtleCard: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.22,
      shadowRadius: 12,
      elevation: 3,
    },
    floatingGlass: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.42,
      shadowRadius: 24,
      elevation: 10,
    },
    sheetShadow: {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: -8 },
      shadowOpacity: 0.45,
      shadowRadius: 24,
      elevation: 16,
    },
    glowPink: {
      shadowColor: "#DC4E87",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.16,
      shadowRadius: 8,
      elevation: 3,
    },
    glowTurquoise: {
      shadowColor: "#36D5BE",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.14,
      shadowRadius: 8,
      elevation: 3,
    },
    glowGold: {
      shadowColor: "#E0B866",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.14,
      shadowRadius: 8,
      elevation: 3,
    },
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },

  radii: {
    sm: 10,
    md: 14,
    lg: 18,
    xl: 24,
    dock: 28,
    pill: 999,
  },

  // Optical typography scale: negative tracking on large titles, positive on captions
  typography: {
    largeTitle: {
      fontSize: 28,
      fontWeight: "700" as const,
      lineHeight: 33,
      letterSpacing: -0.55,
    },
    title2: {
      fontSize: 21,
      fontWeight: "700" as const,
      lineHeight: 26,
      letterSpacing: -0.35,
    },
    pageTitle: {
      fontSize: 20,
      fontWeight: "700" as const,
      lineHeight: 25,
      letterSpacing: -0.3,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: "700" as const,
      lineHeight: 22,
      letterSpacing: -0.25,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: "600" as const,
      lineHeight: 20,
      letterSpacing: -0.15,
    },
    body: {
      fontSize: 15,
      fontWeight: "400" as const,
      lineHeight: 21,
      letterSpacing: -0.08,
    },
    subhead: {
      fontSize: 13,
      fontWeight: "500" as const,
      lineHeight: 18,
      letterSpacing: 0,
    },
    footnote: {
      fontSize: 12,
      fontWeight: "500" as const,
      lineHeight: 16,
      letterSpacing: 0.08,
    },
    caption: {
      fontSize: 11,
      fontWeight: "600" as const,
      lineHeight: 15,
      letterSpacing: 0.16,
    },
    eyebrow: {
      fontSize: 11,
      fontWeight: "600" as const,
      lineHeight: 14,
      letterSpacing: 0.55,
    },
    tabular: {
      fontVariant: ["tabular-nums"] as ("tabular-nums")[],
    },
  },

  // Apple fluid physics constants (WWDC18 Designing Fluid Interfaces)
  motion: {
    // Critically damped defaults: smooth settle, zero distracting overshoot
    springDefault: {
      damping: 28,
      stiffness: 340,
      mass: 1,
      useNativeDriver: Platform.OS !== "web",
    },
    // Instant tactile press-down response
    springPress: {
      damping: 24,
      stiffness: 440,
      mass: 0.85,
      useNativeDriver: Platform.OS !== "web",
    },
    // Gentle momentum-carrying spring for gesture-released sheets
    springSheet: {
      damping: 22,
      stiffness: 280,
      mass: 1,
      useNativeDriver: Platform.OS !== "web",
    },
    // Sliding pill / segmented thumb
    springSegment: {
      damping: 26,
      stiffness: 360,
      mass: 0.9,
      useNativeDriver: Platform.OS !== "web",
    },
    reducedFadeMs: 160,
  },
};

/**
 * Apple's exponential-decay momentum projection (Designing Fluid Interfaces, WWDC18).
 * Predicts resting offset from release velocity (px/s).
 */
export function projectMomentum(
  initialVelocityPxPerSec: number,
  decelerationRate = 0.996
): number {
  return (
    ((initialVelocityPxPerSec / 1000) * decelerationRate) /
    (1 - decelerationRate)
  );
}

/**
 * Progressive boundary resistance (rubber-banding) when dragging past an edge.
 */
export function rubberbandDistance(
  overshoot: number,
  dimension: number,
  constant = 0.55
): number {
  if (dimension <= 0) return 0;
  return (
    (overshoot * dimension * constant) /
    (dimension + constant * Math.abs(overshoot))
  );
}

export const GTA6_THEME = KUPONGO_THEME;
