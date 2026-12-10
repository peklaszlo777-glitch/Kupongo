const { requireOptionalNativeModule } = require("expo-modules-core");

const NativeLauncher = requireOptionalNativeModule("KupongoAppLauncher");

async function openApplication(packageName) {
  if (!NativeLauncher || typeof NativeLauncher.openApplication !== "function") {
    return false;
  }
  return Boolean(await NativeLauncher.openApplication(packageName));
}

function getDeviceFormFactor() {
  if (!NativeLauncher || typeof NativeLauncher.getDeviceFormFactor !== "function") {
    return { isWatch: false, isRound: false, smallestWidthDp: 0 };
  }
  try {
    const info = NativeLauncher.getDeviceFormFactor();
    return {
      isWatch: Boolean(info && info.isWatch),
      isRound: Boolean(info && info.isRound),
      smallestWidthDp: Number((info && info.smallestWidthDp) || 0),
    };
  } catch {
    return { isWatch: false, isRound: false, smallestWidthDp: 0 };
  }
}

module.exports = { openApplication, getDeviceFormFactor };
