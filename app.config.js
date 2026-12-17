const appJson = require("./app.json");

module.exports = () => {
  const base = appJson.expo;
  const baseUrl = process.env.EXPO_BASE_URL;
  const isWearOs = process.env.KUPONGO_WEAR_OS === "1";

  let resolved = base;

  if (baseUrl) {
    resolved = {
      ...resolved,
      experiments: {
        ...(resolved.experiments || {}),
        baseUrl,
      },
    };
  }

  if (isWearOs) {
    const phoneVersionCode = Number(resolved.android?.versionCode || 1);
    resolved = {
      ...resolved,
      android: {
        ...(resolved.android || {}),
        versionCode: 100000 + phoneVersionCode,
      },
    };
  }

  return resolved;
};
