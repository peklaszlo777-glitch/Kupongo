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

process.stdout.write(
  "Targeted checks passed: 45 m re-arm, GPS jitter latch, strict card matching, OSM-empty local fallback.\n"
);
