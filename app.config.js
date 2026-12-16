const appJson = require("./app.json");

module.exports = () => {
  const base = appJson.expo;
  const baseUrl = process.env.EXPO_BASE_URL;

  if (!baseUrl) {
    return base;
  }

  return {
    ...base,
    experiments: {
      ...(base.experiments || {}),
      baseUrl,
    },
  };
};
