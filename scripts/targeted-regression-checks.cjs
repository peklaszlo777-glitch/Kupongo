const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function loadPureTypeScript(relativePath) {
  const file = path.resolve(__dirname, "..", relativePath);
  const source = fs.readFileSync(file, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const loaded = { exports: {} };
  new Function("exports", "require", "module", compiled.outputText)(
    loaded.exports,
    require,
    loaded
  );
  return loaded.exports;
}

const {
  advanceInactiveNotifiedVisit,
  advanceSmartArrivalVisit,
} = loadPureTypeScript("src/services/smartArrivalVisit.ts");
const {
  buildRadarMapStoreCandidates,
  findMatchingLoyaltyCardForStore,
} = loadPureTypeScript("src/services/storeCardMatching.ts");

const settings = {
  smartArrivalCoreRadiusMeters: 10,
  smartArrivalMaxAccuracyMeters: 15,
  smartArrivalMinConfirmations: 3,
};
const store = {
  id: "dm-branch-1",
  name: "dm Drogéria Westend",
  brandShort: "DM",
  category: "Drogéria & Szépség",
  mallName: "Westend",
  address: "Budapest",
  lat: 0,
  lng: 0,
  radiusMeters: 150,
  coupons: [],
};
const dmCard = {
  id: "card-dm-real",
  brandName: "dm Active Beauty",
  brandShort: "DM",
  accentHex: "#46BFA8",
  matchKeywords: ["dm", "drogéria"],
  note: "",
  createdAtIso: "2026-01-01T00:00:00.000Z",
  isDemo: false,
  imageUri: "local://dm-original.jpg",
};

function metersNorth(meters) {
  return meters / 111_195;
}

function notifiedVisit() {
  return {
    storeId: store.id,
    storeLat: store.lat,
    storeLng: store.lng,
    status: "notified",
    consecutiveInsideCount: 3,
    consecutiveOutsideCount: 0,
    firstInsideAtMs: 1_000,
    lastEligibleSampleAtMs: 10_000,
    smoothedDistanceMeters: 5,
    lastRawDistanceMeters: 5,
    lastAccuracyMeters: 5,
    lastSeenAtMs: 10_000,
    lastNotifiedAtMs: 10_000,
    lastNotifiedCardId: dmCard.id,
  };
}

// Re-arm requires two spaced, accurate fixes whose uncertainty circles are
// both wholly beyond 45 m. A single fix or a low-confidence fix cannot re-arm.
let state = notifiedVisit();
state = advanceInactiveNotifiedVisit(
  state,
  metersNorth(62),
  0,
  15,
  14_000,
  settings.smartArrivalMaxAccuracyMeters
);
assert.equal(state.status, "notified");
assert.equal(state.consecutiveOutsideCount, 1);
assert.equal(state.lastNotifiedCardId, dmCard.id);

state = advanceInactiveNotifiedVisit(
  state,
  metersNorth(62),
  0,
  16,
  18_000,
  settings.smartArrivalMaxAccuracyMeters
);
assert.equal(state.status, "notified");
assert.equal(state.consecutiveOutsideCount, 0);

state = advanceInactiveNotifiedVisit(
  state,
  metersNorth(61),
  0,
  15,
  22_000,
  settings.smartArrivalMaxAccuracyMeters
);
assert.equal(state.status, "notified");
assert.equal(state.consecutiveOutsideCount, 1);

state = advanceInactiveNotifiedVisit(
  state,
  metersNorth(62),
  0,
  15,
  26_000,
  settings.smartArrivalMaxAccuracyMeters
);
assert.equal(state.status, "outside");
assert.equal(state.consecutiveOutsideCount, 2);
assert.equal(state.lastNotifiedCardId, null);

// Readings around 45 m with ±15 m accuracy do not count as leaving. Repeated
// in-store GPS jitter cannot clear the visit latch or schedule another alert.
let jitterVisit = notifiedVisit();
for (const [index, measuredMeters] of [48, 55, 59, 50, 58, 46].entries()) {
  jitterVisit = advanceInactiveNotifiedVisit(
    jitterVisit,
    metersNorth(measuredMeters),
    0,
    15,
    14_000 + index * 4_000,
    settings.smartArrivalMaxAccuracyMeters
  );
  assert.equal(jitterVisit.status, "notified");
  assert.equal(jitterVisit.consecutiveOutsideCount, 0);
  assert.equal(jitterVisit.lastNotifiedCardId, dmCard.id);
}

let activeVisit = notifiedVisit();
for (const [index, measuredMeters] of [2, 6, 3, 8, 4].entries()) {
  const step = advanceSmartArrivalVisit(
    activeVisit,
    store,
    dmCard,
    metersNorth(measuredMeters),
    0,
    5,
    14_000 + index * 4_000,
    settings
  );
  assert.equal(step.shouldNotify, false);
  activeVisit = step.visit;
}
assert.equal(activeVisit.status, "notified");

let activeExitVisit = notifiedVisit();
let activeExitStep = advanceSmartArrivalVisit(
  activeExitVisit,
  store,
  dmCard,
  metersNorth(62),
  0,
  15,
  14_000,
  settings
);
assert.equal(activeExitStep.shouldNotify, false);
assert.equal(activeExitStep.visit.status, "notified");
assert.equal(activeExitStep.visit.consecutiveOutsideCount, 1);
activeExitVisit = activeExitStep.visit;

activeExitStep = advanceSmartArrivalVisit(
  activeExitVisit,
  store,
  dmCard,
  metersNorth(62),
  0,
  15,
  15_000,
  settings
);
assert.equal(activeExitStep.visit.status, "notified");
assert.equal(activeExitStep.visit.consecutiveOutsideCount, 1);
activeExitVisit = activeExitStep.visit;

activeExitStep = advanceSmartArrivalVisit(
  activeExitVisit,
  store,
  dmCard,
  metersNorth(61),
  0,
  15,
  18_000,
  settings
);
assert.equal(activeExitStep.visit.status, "outside");
assert.equal(activeExitStep.visit.consecutiveOutsideCount, 2);
assert.equal(activeExitStep.visit.lastNotifiedCardId, null);
assert.equal(activeExitStep.shouldNotify, false);

let activeJitterVisit = notifiedVisit();
for (const [index, measuredMeters] of [48, 55, 59, 50, 58, 46].entries()) {
  const step = advanceSmartArrivalVisit(
    activeJitterVisit,
    store,
    dmCard,
    metersNorth(measuredMeters),
    0,
    15,
    14_000 + index * 4_000,
    settings
  );
  assert.equal(step.shouldNotify, false);
  assert.equal(step.visit.status, "notified");
  assert.equal(step.visit.consecutiveOutsideCount, 0);
  assert.equal(step.visit.lastNotifiedCardId, dmCard.id);
  activeJitterVisit = step.visit;
}

const rossmannStore = { ...store, name: "Rossmann Drogéria Westend" };
const rossmannCard = {
  ...dmCard,
  id: "card-rossmann",
  brandName: "Rossmann+",
  matchKeywords: ["rossmann"],
};
assert.equal(
  findMatchingLoyaltyCardForStore(rossmannStore, [dmCard, rossmannCard])?.id,
  rossmannCard.id
);
assert.equal(
  findMatchingLoyaltyCardForStore(
    { ...store, name: "Sparring Sport Shop" },
    [{ ...dmCard, brandName: "SuperShop", matchKeywords: ["spar"] }]
  ),
  null
);
assert.equal(
  findMatchingLoyaltyCardForStore(store, [{ ...dmCard, isDemo: true }]),
  null
);
assert.equal(
  findMatchingLoyaltyCardForStore(store, [
    { ...dmCard, id: "card-dm-demo", isDemo: true },
    dmCard,
  ])?.id,
  dmCard.id
);
assert.equal(
  findMatchingLoyaltyCardForStore(
    { ...store, name: "ALDI Westend" },
    [
      { ...dmCard, id: "aldi-1", brandName: "Aldi Card", matchKeywords: ["aldi"] },
      { ...dmCard, id: "aldi-2", brandName: "Aldi Plus", matchKeywords: ["aldi"] },
    ]
  ),
  null
);

const primaCard = {
  ...dmCard,
  id: "card-prima",
  brandName: "PontMaster (Príma)",
  matchKeywords: ["prima", "príma", "pontmaster"],
};
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "Príma Élelmiszer" }, [primaCard])?.id,
  primaCard.id
);
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "CBA Príma" }, [primaCard])?.id,
  primaCard.id
);
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "CBA" }, [primaCard]),
  null
);
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "CBA ABC" }, [primaCard]),
  null
);

const superShopCard = {
  ...dmCard,
  id: "card-supershop",
  brandName: "SuperShop",
  matchKeywords: ["spar", "interspar", "supershop", "omv", "myspar"],
};
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "INTERSPAR Hipermarket" }, [superShopCard])?.id,
  superShopCard.id
);
assert.equal(
  findMatchingLoyaltyCardForStore(
    { ...store, name: "Rossmann Drogéria" },
    [{ ...dmCard, matchKeywords: ["dm", "active beauty"] }]
  ),
  null
);

// If OSM returns no stores, a real saved card still matches the local branch
// catalog. Demo cards alone never make local stores appear.
assert.deepEqual(
  buildRadarMapStoreCandidates([], [store], [dmCard]).map((item) => item.id),
  [store.id]
);
assert.deepEqual(
  buildRadarMapStoreCandidates([], [store], [{ ...dmCard, isDemo: true }]),
  []
);

const osmBranch = { ...store, id: "osm-dm-branch", name: "DM Westend" };
assert.deepEqual(
  buildRadarMapStoreCandidates([osmBranch], [store], [dmCard]).map((item) => item.id),
  [osmBranch.id]
);

// === 60-second (1 minute) Smart Arrival dwell time ===
const dwellPolicy = {
  smartArrivalCoreRadiusMeters: 25,
  smartArrivalMaxAccuracyMeters: 35,
  smartArrivalMinConfirmations: 2,
  dwellSeconds: 60,
};
// T=0s: enter store (8 m)
let dwellStep = advanceSmartArrivalVisit(
  undefined,
  store,
  dmCard,
  metersNorth(8),
  0,
  12,
  100_000,
  dwellPolicy
);
assert.equal(dwellStep.shouldNotify, false);
assert.equal(dwellStep.visit.firstInsideAtMs, 100_000);

// T=20s: still inside -> only 20s elapsed (< 60s), must NOT notify yet
dwellStep = advanceSmartArrivalVisit(
  dwellStep.visit,
  store,
  dmCard,
  metersNorth(10),
  0,
  14,
  120_000,
  dwellPolicy
);
assert.equal(dwellStep.shouldNotify, false);

// T=35s: brief indoor low-accuracy GPS blip (±42 m while 12 m away) must NOT wipe dwell progress
dwellStep = advanceSmartArrivalVisit(
  dwellStep.visit,
  store,
  dmCard,
  metersNorth(12),
  0,
  42,
  135_000,
  dwellPolicy
);
assert.equal(dwellStep.shouldNotify, false);
assert.equal(dwellStep.visit.firstInsideAtMs, 100_000);

// T=55s: still inside, 55s elapsed (< 60s), still must NOT notify
dwellStep = advanceSmartArrivalVisit(
  dwellStep.visit,
  store,
  dmCard,
  metersNorth(9),
  0,
  15,
  155_000,
  dwellPolicy
);
assert.equal(dwellStep.shouldNotify, false);

// T=60s: full 60s dwell reached -> MUST notify now!
dwellStep = advanceSmartArrivalVisit(
  dwellStep.visit,
  store,
  dmCard,
  metersNorth(9),
  0,
  15,
  160_000,
  dwellPolicy
);
assert.equal(dwellStep.shouldNotify, true);
assert.equal(dwellStep.visit.status, "notified");

// Passing by: enters at T=0s, leaves to 40 m at T=40s -> resets dwell, never notifies
let passBy = advanceSmartArrivalVisit(
  undefined,
  store,
  dmCard,
  metersNorth(8),
  0,
  10,
  200_000,
  dwellPolicy
);
assert.equal(passBy.shouldNotify, false);
passBy = advanceSmartArrivalVisit(
  passBy.visit,
  store,
  dmCard,
  metersNorth(40),
  0,
  10,
  240_000,
  dwellPolicy
);
assert.equal(passBy.shouldNotify, false);
assert.equal(passBy.visit.firstInsideAtMs, null);

// === 60-second Geofence dwell guard (pass-by cancellation vs. stay) ===
const {
  clampDwellSeconds,
  handleGeofenceExitForDwell,
  reconcilePendingDwellsWithPosition,
  registerPendingDwell,
} = loadPureTypeScript("src/services/dwellGuard.ts");
const { distanceMeters } = loadPureTypeScript("src/services/smartArrivalVisit.ts");

assert.equal(clampDwellSeconds(undefined), 60);
assert.equal(clampDwellSeconds(10), 30);
assert.equal(clampDwellSeconds(60), 60);

let pendingMap = registerPendingDwell(
  {},
  {
    storeId: store.id,
    storeName: store.name,
    storeLat: store.lat,
    storeLng: store.lng,
    radiusMeters: 150,
    enteredAtMs: 1_000_000,
    fireAtMs: 1_060_000,
    notificationId: "notif-passby-1",
    previousCooldownMs: null,
  },
  1_000_000
);

// Exit after 35s (< 60s) -> cancels scheduled notification & rolls back cooldown
const earlyExit = handleGeofenceExitForDwell(pendingMap, store.id, 1_035_000);
assert.equal(earlyExit.cancelNotificationId, "notif-passby-1");
assert.equal(earlyExit.restoreCooldownMs, null);
assert.deepEqual(earlyExit.nextMap, {});

// Exit after 75s (>= 60s) -> notification already fired, do not cancel or rollback
const lateExit = handleGeofenceExitForDwell(pendingMap, store.id, 1_075_000);
assert.equal(lateExit.cancelNotificationId, null);
assert.equal(lateExit.restoreCooldownMs, undefined);

// Live GPS reconciliation cancels pending notification if user walked 220 m away at T=25s
const recon = reconcilePendingDwellsWithPosition(
  pendingMap,
  metersNorth(220),
  0,
  1_025_000,
  distanceMeters
);
assert.equal(recon.cancelled.length, 1);
assert.equal(recon.cancelled[0].notificationId, "notif-passby-1");
assert.deepEqual(recon.nextMap, {});

// === Wallet backup & restore round-trip ===
const {
  mergeRestoredCards,
  parseWalletBackup,
  serializeWalletBackup,
} = loadPureTypeScript("src/services/walletBackupCodec.ts");

const tinyPngDataUrl =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const backupJson = serializeWalletBackup(
  [
    {
      id: "card-dm-backup",
      brandName: "dm Active Beauty",
      brandShort: "DM",
      imageDataUrl: tinyPngDataUrl,
      imageMimeType: "image/png",
      accentHex: "#3FD0B8",
      matchKeywords: ["dm"],
      note: "Kasszánál mutatni",
      createdAtIso: "2026-12-10T10:00:00.000Z",
    },
  ],
  ["on-1", "on-2"],
  "2026-12-17T10:00:00.000Z"
);

const parsedOk = parseWalletBackup(backupJson);
assert.equal(parsedOk.ok, true);
assert.equal(parsedOk.backup.cards.length, 1);
assert.equal(parsedOk.backup.cards[0].imageDataUrl, tinyPngDataUrl);
assert.deepEqual(parsedOk.backup.savedCouponIds, ["on-1", "on-2"]);

const restoredCard = {
  ...parsedOk.backup.cards[0],
  imageUri: "file:///restored/dm.png",
  isDemo: false,
};
const mergeIntoEmpty = mergeRestoredCards([], [restoredCard]);
assert.equal(mergeIntoEmpty.addedCount, 1);
assert.equal(mergeIntoEmpty.updatedCount, 0);
assert.equal(mergeIntoEmpty.merged.length, 1);

const mergeIntoExisting = mergeRestoredCards([rossmannCard, restoredCard], [
  { ...restoredCard, note: "Frissítve" },
]);
assert.equal(mergeIntoExisting.addedCount, 0);
assert.equal(mergeIntoExisting.updatedCount, 1);
assert.equal(mergeIntoExisting.merged.length, 2);

assert.equal(parseWalletBackup("{not-json").ok, false);
assert.equal(parseWalletBackup(JSON.stringify({ format: "other", version: 1, cards: [] })).ok, false);
assert.equal(
  parseWalletBackup(
    JSON.stringify({
      format: "kupongo-wallet-backup",
      version: 1,
      cards: [{ id: "bad", brandName: "Test", imageDataUrl: "javascript:alert(1)" }],
    })
  ).ok,
  false
);

// === Pre-Play audit regressions: Alma+, word-boundary inference, expired store coupons ===
const { LOYALTY_BRAND_PRESETS } = loadPureTypeScript("src/data/malls.ts");
const { HUNGARIAN_STORES } = loadPureTypeScript("src/data/stores.ts");

function loadTsWithLocalStubs(relativePath) {
  const file = path.resolve(__dirname, "..", relativePath);
  const source = fs.readFileSync(file, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const loaded = { exports: {} };
  const customRequire = (spec) => {
    if (spec.startsWith(".")) {
      const target = path.resolve(path.dirname(file), `${spec}.ts`);
      if (fs.existsSync(target)) {
        return loadTsWithLocalStubs(path.relative(path.resolve(__dirname, ".."), target));
      }
    }
    if (spec === "expo-modules-core") return { requireOptionalNativeModule: () => null };
    if (spec === "react-native") return { Linking: {}, Platform: { OS: "android" } };
    if (spec === "@react-native-async-storage/async-storage") {
      return { default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } };
    }
    if (spec === "expo-notifications") {
      return { setNotificationHandler: () => {} };
    }
    if (spec === "expo-task-manager") {
      return { defineTask: () => {}, isTaskDefined: () => false };
    }
    if (spec.startsWith("expo-")) return {};
    return require(spec);
  };
  new Function("exports", "require", "module", compiled.outputText)(
    loaded.exports,
    customRequire,
    loaded
  );
  return loaded.exports;
}

const {
  inferLoyaltyPresetForStore,
} = loadTsWithLocalStubs("src/services/appRedirectService.ts");
const nearbyOsmModule = loadTsWithLocalStubs("src/services/nearbyOsmService.ts");
const {
  matchChainCoupons,
  applyRemoteChainCouponRules,
  resetChainCouponRulesToBundled,
  isStoreCouponExpired,
} = nearbyOsmModule;

const presetCards = LOYALTY_BRAND_PRESETS.map((preset, idx) => ({
  id: `preset-${idx}`,
  brandName: preset.brandName,
  brandShort: preset.brandShort,
  accentHex: preset.accentHex,
  matchKeywords: preset.matchKeywords,
  note: preset.defaultNote,
  createdAtIso: "2026-01-01T00:00:00.000Z",
  isDemo: false,
  imageUri: `local://preset-${idx}.png`,
}));

// Alma+ must match Alma Patika / Alma Gyógyszertár / Alma+, NOT generic "Zöldség és Alma"
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "Zöldség és Alma" }, presetCards),
  null
);
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "Alma Patika" }, presetCards)?.brandName,
  "Alma+"
);
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "Alma+" }, presetCards)?.brandName,
  "Alma+"
);
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "Rossmann Westend" }, presetCards)?.brandName,
  "Rossmann+"
);
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "Príma Élelmiszer" }, presetCards)?.brandName,
  "PontMaster (Príma)"
);
assert.equal(
  findMatchingLoyaltyCardForStore({ ...store, name: "CBA ABC" }, presetCards),
  null
);

// inferLoyaltyPresetForStore must use word boundaries (no substring mix-ups)
for (const unrelated of [
  "Mobil Szerviz",
  "T-Mobil",
  "Admirál Kaszinó",
  "Molnár Pékség",
  "Kikötő Étterem",
  "Sparring Sport",
  "Coopérative",
  "PennyLane Kávézó",
  "Tescos Bolt",
  "Benuál",
  "Shellter",
  "Orlenka",
  "BioAlma Patika",
]) {
  assert.equal(
    inferLoyaltyPresetForStore(unrelated),
    null,
    `Expected no loyalty preset for "${unrelated}"`
  );
}
assert.equal(inferLoyaltyPresetForStore("dm Drogéria"), "dm Active Beauty");
assert.equal(inferLoyaltyPresetForStore("OBI Áruház"), "heyOBI");
assert.equal(inferLoyaltyPresetForStore("CBA Príma"), "PontMaster (Príma)");

// Expired chain coupons must be filtered out on 2026-12-20
const auditNowMs = Date.parse("2026-12-20T10:00:00+01:00");
for (const expiredChain of [
  "Marionnaud",
  "Unipatika",
  "COOP",
  "INTERSPORT",
  "Praktiker",
  "Mömax",
  "XXXLutz",
  "Diego",
  "Libri",
]) {
  assert.deepEqual(
    matchChainCoupons(expiredChain, auditNowMs),
    [],
    `Expected expired coupon rule for "${expiredChain}" to be hidden`
  );
}
assert.equal(matchChainCoupons("Rossmann Westend", auditNowMs).length, 1);

// Seeded HUNGARIAN_STORES must not ship coupons expired before 2026-12-20
for (const s of HUNGARIAN_STORES) {
  for (const c of s.coupons) {
    assert.ok(
      !c.expiresLabel || c.expiresLabel >= "2026.12.20.",
      `Seed store ${s.name} ships expired coupon ${c.id} (${c.expiresLabel})`
    );
  }
}

// === v2.14 regressions: remote chain rules, offerKind, zero fake votes, honest badges ===
const { VERIFIED_ONLINE_COUPONS } = loadPureTypeScript("src/data/onlineCoupons.ts");
const {
  formatCouponTrustBadge,
  getCouponVoteCount,
  computeTrustScore,
} = loadTsWithLocalStubs("src/services/couponService.ts");

// Ongoing loyalty rules never expire, dated past rules expire cleanly
assert.equal(isStoreCouponExpired({ expiresLabel: "Folyamatos" }, auditNowMs), false);
assert.equal(isStoreCouponExpired({ expiresLabel: "Heti / havi ajánlat" }, auditNowMs), false);
assert.equal(isStoreCouponExpired({ expiresLabel: "2026.12.18." }, auditNowMs), true);
assert.equal(isStoreCouponExpired({ expiresLabel: "2026.12.28." }, auditNowMs), false);

// public/chain-rules-feed.json must be valid, non-empty, and free of the old 2026.12.31. cliff
const chainFeedRaw = fs.readFileSync(
  path.resolve(__dirname, "..", "public/chain-rules-feed.json"),
  "utf8"
);
const chainFeed = JSON.parse(chainFeedRaw);
assert.ok(Array.isArray(chainFeed.rules) && chainFeed.rules.length >= 40);
assert.equal(
  chainFeed.rules.some((r) => r.coupon.expiresLabel === "2026.12.31."),
  false,
  "chain-rules-feed.json should not contain artificial 2026.12.31. expiry cliffs"
);
assert.ok(chainFeed.rules.some((r) => r.coupon.offerKind === "coupon"));
assert.ok(chainFeed.rules.some((r) => r.coupon.offerKind === "loyalty_app"));

// Remote rules override bundled matching and reset restores bundled cleanly
const appliedCount = applyRemoteChainCouponRules([
  {
    tokens: ["tesztbolt"],
    coupon: {
      title: "Távoli tesztkedvezmény",
      discountBadge: "-15%",
      code: "REMOTE15",
      minSpendHuf: 0,
      expiresLabel: "Folyamatos",
      verifiedLabel: "Távoli feed",
      barcodeDigits: "",
      note: "Teszt",
      offerKind: "coupon",
    },
  },
]);
assert.equal(appliedCount, 1);
assert.equal(matchChainCoupons("Tesztbolt Budapest", auditNowMs)[0]?.code, "REMOTE15");
resetChainCouponRulesToBundled();
assert.equal(matchChainCoupons("Tesztbolt Budapest", auditNowMs).length, 0);
assert.equal(matchChainCoupons("Rossmann Westend", auditNowMs).length, 1);

// No fabricated vote counts in default online catalog
for (const c of VERIFIED_ONLINE_COUPONS) {
  assert.equal(getCouponVoteCount(c), 0, `Expected 0 fabricated votes for ${c.id}`);
  assert.equal(computeTrustScore(c), 100);
  assert.ok(
    !formatCouponTrustBadge(c).includes("%"),
    `Expected honest non-percentage badge when 0 votes exist for ${c.id}`
  );
}
assert.equal(
  formatCouponTrustBadge({
    ...VERIFIED_ONLINE_COUPONS[0],
    sourceLabel: "notino.hu",
  }),
  "Ellenőrizve · notino.hu"
);
assert.equal(
  formatCouponTrustBadge({
    ...VERIFIED_ONLINE_COUPONS[0],
    worksCount: 3,
    failedCount: 1,
    status: "verified",
  }),
  "Ellenőrzött · 75% (4)"
);

// === v2.16 regressions: 100% official-only Hungarian online coupons (zero 3rd-party spam) ===
const { mergeRemoteCouponWithLocalVotes } = loadTsWithLocalStubs(
  "src/services/couponService.ts"
);

const BANNED_EXPIRED_OR_UNVERIFIED_CODES = new Set([
  "spring",
  "alzanapok",
  "xmastv10",
  "cyber20",
  "xmas20",
  "15spooky",
  "bts10",
  "affwolthun24",
  "7c8v6bc",
  "0124",
  "szezon20",
  "second27",
  "modivoclub",
  "kari2630",
  "fest",
  "magicalcode30",
  "extra25",
  "dyson10shine",
  "mmtefal1000onl",
  "anyasutfoz4000",
  "szerencse",
  "wnight20",
]);

const BANNED_THIRD_PARTY_SOURCES = [
  "kuponeria.hu",
  "kuponmanias.hu",
  "kuponkodok.hu",
  "helyi lista",
];

const updaterSource = fs.readFileSync(
  path.resolve(__dirname, "..", "scripts/update_coupons_feed.py"),
  "utf8"
);
for (const bannedSrc of ["kuponeria.hu", "kuponmanias.hu", "kuponkodok.hu"]) {
  assert.equal(
    updaterSource.toLowerCase().includes(bannedSrc),
    false,
    `scripts/update_coupons_feed.py must NOT reference 3rd-party aggregator ${bannedSrc}`
  );
}

const couponsFeed = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "..", "public/coupons-feed.json"),
    "utf8"
  )
);
assert.equal(couponsFeed.source, "kupongo-official-merchant-feed");
assert.ok(Array.isArray(couponsFeed.coupons) && couponsFeed.coupons.length >= 10);

for (const [label, list] of [
  ["public/coupons-feed.json", couponsFeed.coupons],
  ["src/data/onlineCoupons.ts", VERIFIED_ONLINE_COUPONS],
]) {
  for (const c of list) {
    assert.equal(
      BANNED_EXPIRED_OR_UNVERIFIED_CODES.has(String(c.code || "").trim().toLowerCase()),
      false,
      `${label} must NOT contain banned/expired code "${c.code}" (${c.storeName})`
    );
    assert.ok(
      typeof c.sourceLabel === "string" && c.sourceLabel.includes("."),
      `${label} coupon ${c.id} must specify an official merchant domain sourceLabel`
    );
    assert.equal(
      BANNED_THIRD_PARTY_SOURCES.includes(c.sourceLabel.toLowerCase()),
      false,
      `${label} coupon ${c.id} must NOT use 3rd-party/placeholder sourceLabel "${c.sourceLabel}"`
    );
    assert.ok(
      typeof c.affiliateUrl === "string" && c.affiliateUrl.startsWith("https://"),
      `${label} coupon ${c.id} must link to an https:// official URL`
    );
    assert.equal(c.worksCount, 0);
    assert.equal(c.failedCount, 0);
  }
}

const notinoFeed = couponsFeed.coupons.find((c) => c.storeName === "Notino.hu");
assert.ok(notinoFeed, "Notino.hu official coupon must be present");
assert.equal(notinoFeed.code, "holiday");
assert.equal(notinoFeed.discountLabel, "-15%");
assert.equal(notinoFeed.minSpendHuf, 4000);
assert.equal(notinoFeed.sourceLabel, "notino.hu");

const ecipoFeed = couponsFeed.coupons.find((c) => c.storeName === "ecipo.hu");
assert.ok(ecipoFeed, "ecipo.hu official coupon must be present");
assert.equal(ecipoFeed.code, "MYAPP");
assert.equal(ecipoFeed.minSpendHuf, 33000);
assert.equal(ecipoFeed.sourceLabel, "ecipo.hu");

const foodoraNewFeed = couponsFeed.coupons.find((c) => c.code === "NEW4000");
assert.ok(foodoraNewFeed, "foodora NEW4000 official coupon must be present");
assert.equal(foodoraNewFeed.minSpendHuf, 0);
assert.equal(foodoraNewFeed.sourceLabel, "foodora.hu");

// Rotating an ID to a new code must reset old votes instead of leaking downvotes
const prevDeadCode = {
  ...notinoFeed,
  code: "spring",
  worksCount: 0,
  failedCount: 5,
  status: "warning",
};
const mergedFreshCode = mergeRemoteCouponWithLocalVotes(notinoFeed, prevDeadCode);
assert.equal(mergedFreshCode.worksCount, 0);
assert.equal(mergedFreshCode.failedCount, 0);
assert.equal(mergedFreshCode.status, "verified");

// Keeping the same code preserves local votes
const prevSameCode = {
  ...notinoFeed,
  worksCount: 2,
  failedCount: 0,
};
const mergedSameCode = mergeRemoteCouponWithLocalVotes(notinoFeed, prevSameCode);
assert.equal(mergedSameCode.worksCount, 2);
assert.equal(mergedSameCode.failedCount, 0);

// === v2.15 regressions: tester-gift Tetris feature flags + Kupongo Tetris engine ===
const {
  DEFAULT_FEATURE_FLAGS,
  parseFeatureFlags,
  isTetrisAvailable,
} = loadTsWithLocalStubs("src/services/featureFlagsService.ts");

assert.equal(DEFAULT_FEATURE_FLAGS.tetrisEnabled, true);
assert.equal(parseFeatureFlags(null).tetrisEnabled, true);
assert.equal(parseFeatureFlags({ features: { tetrisEnabled: false } }).tetrisEnabled, false);
assert.equal(parseFeatureFlags({ features: { tetrisEnabled: true } }).tetrisEnabled, true);
assert.equal(isTetrisAvailable({ tetrisEnabled: false }, false), false);
assert.equal(isTetrisAvailable({ tetrisEnabled: false }, true), true);
assert.equal(isTetrisAvailable({ tetrisEnabled: true }, false), true);

const appConfigRaw = fs.readFileSync(
  path.resolve(__dirname, "..", "public/app-config.json"),
  "utf8"
);
const appConfig = JSON.parse(appConfigRaw);
assert.equal(
  parseFeatureFlags(appConfig).tetrisEnabled,
  true,
  "public/app-config.json must ship with tetrisEnabled: true as a gift for testers"
);

const {
  createEmptyGrid,
  createShuffledBag,
  makePiece,
  pieceHasGoldCell,
  collides,
  getGhostY,
  tryRotateWithKicks,
  detectTSpin,
  computeClearReward,
  formatTetrisFt,
  TETRIS_ROWS,
} = loadPureTypeScript("src/services/tetrisEngine.ts");

const bag = createShuffledBag();
assert.equal(bag.length, 7);
assert.equal(new Set(bag).size, 7);

const goldT = makePiece("T", true);
assert.equal(pieceHasGoldCell(goldT), true);
assert.equal(pieceHasGoldCell(makePiece("T", false)), false);

const emptyGrid = createEmptyGrid();
const ghostBottom = getGhostY(emptyGrid, goldT);
assert.equal(ghostBottom, TETRIS_ROWS - 2);
assert.equal(collides(emptyGrid, goldT, 0, ghostBottom + 1), true);

// Wall kick near left wall
const wallI = { ...makePiece("I", false), x: -1, y: 5 };
const rotatedI = tryRotateWithKicks(emptyGrid, wallI, 1);
assert.ok(rotatedI !== null, "I piece should wall-kick cleanly inside board");

// T-Spin detection when 3 of 4 diagonal corners are occupied
const tSpinGrid = createEmptyGrid();
const tPiece = { ...makePiece("T", false), x: 3, y: 15 };
tSpinGrid[15][3] = { color: "#fff", hi: "#fff", lo: "#000", gold: false };
tSpinGrid[15][5] = { color: "#fff", hi: "#fff", lo: "#000", gold: false };
tSpinGrid[17][3] = { color: "#fff", hi: "#fff", lo: "#000", gold: false };
assert.equal(detectTSpin(tSpinGrid, tPiece, true), true);
assert.equal(detectTSpin(tSpinGrid, tPiece, false), false);

// Reward scoring: 4-line B2B KUPONGO! + gold % coupon bonus
const quadGold = computeClearReward({
  linesCleared: 4,
  level: 2,
  combo: 2,
  goldCleared: 1,
  tSpin: false,
  wasB2B: true,
  isPerfectClear: false,
});
assert.equal(quadGold.totalGain, 8000 * 2 * 1.5 + 600 + 2500);
assert.equal(quadGold.b2bApplied, true);
assert.ok(quadGold.label.includes("B2B KUPONGO!"));
assert.equal(formatTetrisFt(12500), "12 500\u00A0Ft");

process.stdout.write(
  "Targeted checks passed: 45 m re-arm, GPS jitter latch, strict card matching, Alma+ & word-boundary checks, expired coupon guard, remote chain rules feed, honest zero-vote badges, 100% official-only online coupons, OSM-empty fallback, 60 s dwell guard, wallet backup round-trip, tester-gift Tetris feature flag & Tetris engine.\n"
);
