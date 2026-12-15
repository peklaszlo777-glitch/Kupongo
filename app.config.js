const appJson = require("./app.json");

module.exports = () => {
  const base = appJson.expo;
  const baseUrl = process.env.EXPO_BASE_URL;

  const androidGoogleMapsApiKey = (
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY ||
    process.env.GOOGLE_MAPS_ANDROID_API_KEY ||
    ""
  ).trim();
  const iosGoogleMapsApiKey = (
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY ||
    process.env.GOOGLE_MAPS_IOS_API_KEY ||
    ""
  ).trim();
  const googleMapsWebApiKey = (
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ""
  ).trim();

  const mapsPluginConfig = {};
  if (androidGoogleMapsApiKey) {
    mapsPluginConfig.androidGoogleMapsApiKey = androidGoogleMapsApiKey;
  }
  if (iosGoogleMapsApiKey) {
    mapsPluginConfig.iosGoogleMapsApiKey = iosGoogleMapsApiKey;
  }

  const basePlugins = Array.isArray(base.plugins) ? base.plugins : [];
  const hasMapsPlugin = basePlugins.some(
    (entry) =>
      entry === "react-native-maps" ||
      (Array.isArray(entry) && entry[0] === "react-native-maps")
  );
  const plugins = hasMapsPlugin
    ? basePlugins
    : [...basePlugins, ["react-native-maps", mapsPluginConfig]];

  const nextConfig = {
    ...base,
    plugins,
    extra: {
      ...(base.extra || {}),
      hasAndroidGoogleMapsKey: Boolean(androidGoogleMapsApiKey),
      hasIosGoogleMapsKey: Boolean(iosGoogleMapsApiKey),
      googleMapsWebApiKey,
    },
  };

  if (!baseUrl) {
    return nextConfig;
  }

  return {
    ...nextConfig,
    experiments: {
      ...(base.experiments || {}),
      baseUrl,
    },
  };
};
