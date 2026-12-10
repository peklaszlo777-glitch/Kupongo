const {
  AndroidConfig,
  withAndroidManifest,
} = require("expo/config-plugins");

/**
 * Android 11+ (API 30+) csomagláthatósági lista + Wear OS (Android okosóra) kompatibilitás:
 * 1) Lehetővé teszi, hogy az APK közvetlenül ellenőrizze és elindítsa a telepített magyar bolti appokat.
 * 2) Telefonos APK-nál opcionálissá teszi a telefonos hardvereket, hogy órára sideloadolva is fusson.
 * 3) `KUPONGO_WEAR_OS=1` módban natív Wear OS standalone manifest flag-eket is beállít.
 */
const ANDROID_RETAIL_PACKAGES = [
  // Üzemanyag & közlekedés
  "hu.mol.move",
  "com.shell.sitibv.retail",
  "com.comarch.clm.mobileapp.omvhu",
  "pl.orlen.prometheus",

  // Drogéria, parfüméria & gyógyszertár
  "bitnet.hu.rossmann",
  "de.dm.meindm.android",
  "at.helloagain.muellerde",
  "com.douglas.main",
  "hu.marionnaud.customer",
  "com.yvesrocher",
  "hu.benu.plus.mobilapp.benu_mobil",
  "hu.almapatika.alma_patikak",
  "hu.loginet.android.loginetwebshop.penguin.pharmacy",

  // Élelmiszer & hipermarket
  "com.lidl.eci.lidlplus",
  "hu.spar.mobile",
  "hu.tesco.clubcard",
  "com.auchan.okauchan",
  "hu.penny.app",
  "de.apptiv.business.android.aldi_hu",
  "hu.coop.app",
  "com.dataedge.pontmaster2",

  // Étterem & kávézó
  "com.mcdonalds.mobileapp",
  "com.expremio.burgerking",
  "com.kfc_hu",
  "com.starbucks.hu",
  "com.pizzahuthu",
  "hu.bellozzo",

  // Divat, sport & cipő
  "com.hm.goe",
  "com.decathlon.app",
  "com.hervis.sports",
  "com.intersport.app.at",
  "com.kik.hun.loyaltyapplication",
  "com.point4more.ios.tak.user.prod",
  "de.pilot.newyorker.android",
  "com.canda.mobileapp",
  "eu.ccc.mobile",
  "com.deichmann.deichmannapp",
  "pl.modivo.modivoapp",
  "com.lppsa.app.sinsay",
  "com.lppsa.app.reserved",
  "com.lppsa.app.cropp",
  "com.lppsa.app.mohito",

  // Otthon, barkács, kisállat, könyv, elektronika & kuponnapok
  "com.ingka.ikea.app",
  "de.obi.app",
  "hu.praktiker",
  "com.moemax.app",
  "com.xxxlutz.app",
  "com.appsy.fressnapf",
  "hu.com.media.markt",
  "hu.libri.app",
  "hu.ringier.glamour.android",
  "hu.telekom.telekomapp",
  "cz.alza.eshop",
  "ro.emag.android",

  // Pláza appok
  "hu.nepi.spot",
  "hu.allee",
  "com.futureal.eteleplaza",
  "it.emplate.westend",
];

function ensureUsesFeature(manifestRoot, name, required) {
  if (!Array.isArray(manifestRoot["uses-feature"])) {
    manifestRoot["uses-feature"] = [];
  }
  const existing = manifestRoot["uses-feature"].find(
    (entry) => entry?.$?.["android:name"] === name
  );
  if (existing) {
    if (required === "false") {
      existing.$["android:required"] = "false";
    } else if (existing.$ && "android:required" in existing.$) {
      delete existing.$["android:required"];
    }
    return;
  }
  const attrs = { "android:name": name };
  if (required !== undefined) {
    attrs["android:required"] = required;
  }
  manifestRoot["uses-feature"].push({ $: attrs });
}

function withAndroidAppQueries(config) {
  return withAndroidManifest(config, (configMod) => {
    const manifestRoot = configMod.modResults.manifest;
    if (!Array.isArray(manifestRoot.queries)) {
      manifestRoot.queries = [];
    }

    const existing = new Set();
    let packageQueryBlock = null;

    for (const q of manifestRoot.queries) {
      if (q && Array.isArray(q.package)) {
        if (!packageQueryBlock) {
          packageQueryBlock = q;
        }
        for (const entry of q.package) {
          const pkgName = entry?.$?.["android:name"];
          if (pkgName) {
            existing.add(pkgName);
          }
        }
      }
    }

    if (!packageQueryBlock) {
      packageQueryBlock = { package: [] };
      manifestRoot.queries.push(packageQueryBlock);
    }

    for (const pkg of ANDROID_RETAIL_PACKAGES) {
      if (!existing.has(pkg)) {
        packageQueryBlock.package.push({
          $: { "android:name": pkg },
        });
        existing.add(pkg);
      }
    }

    // Ne blokkolja a Wear OS órára való telepítést az esetleges telefonos hardverigény
    ensureUsesFeature(manifestRoot, "android.hardware.telephony", "false");
    ensureUsesFeature(manifestRoot, "android.hardware.camera", "false");

    const mainApp = AndroidConfig.Manifest.getMainApplicationOrThrow(
      configMod.modResults
    );
    mainApp.$ = mainApp.$ || {};
    mainApp.$["android:allowBackup"] = "false";
    mainApp.$["android:usesCleartextTraffic"] = "false";

    // Dedikált Wear OS build profil esetén jelöljük önálló óraappként és engedjük az óra orientációt
    if (process.env.KUPONGO_WEAR_OS === "1") {
      ensureUsesFeature(manifestRoot, "android.hardware.type.watch");
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(
        mainApp,
        "com.google.android.wearable.standalone",
        "true"
      );
      if (Array.isArray(mainApp.activity)) {
        for (const act of mainApp.activity) {
          if (act?.$?.["android:name"] === ".MainActivity") {
            act.$["android:screenOrientation"] = "unspecified";
          }
        }
      }
    }

    return configMod;
  });
}

module.exports = withAndroidAppQueries;
module.exports.ANDROID_RETAIL_PACKAGES = ANDROID_RETAIL_PACKAGES;
