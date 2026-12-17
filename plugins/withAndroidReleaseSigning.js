const { withAppBuildGradle } = require("expo/config-plugins");

/**
 * Configures Android release signing from environment variables during `expo prebuild`.
 *
 * When KUPONGO_UPLOAD_STORE_FILE, KUPONGO_UPLOAD_KEY_ALIAS,
 * KUPONGO_UPLOAD_STORE_PASSWORD, and KUPONGO_UPLOAD_KEY_PASSWORD are present
 * (for example in the Google Play AAB GitHub Actions workflow), Gradle signs the
 * release AAB/APK with the dedicated upload keystore instead of the debug keystore.
 *
 * Secrets are read via `System.getenv(...)` at Gradle runtime so no passwords are
 * ever written into `android/app/build.gradle`.
 */
function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (configMod) => {
    const enabled = Boolean(
      process.env.KUPONGO_UPLOAD_STORE_FILE &&
        process.env.KUPONGO_UPLOAD_KEY_ALIAS &&
        process.env.KUPONGO_UPLOAD_STORE_PASSWORD &&
        process.env.KUPONGO_UPLOAD_KEY_PASSWORD
    );
    if (!enabled) {
      return configMod;
    }

    let contents = configMod.modResults.contents;
    if (!contents.includes("KUPONGO_UPLOAD_STORE_FILE")) {
      const releaseSigningBlock = `        release {
            if (System.getenv("KUPONGO_UPLOAD_STORE_FILE")) {
                storeFile file(System.getenv("KUPONGO_UPLOAD_STORE_FILE"))
                storePassword System.getenv("KUPONGO_UPLOAD_STORE_PASSWORD")
                keyAlias System.getenv("KUPONGO_UPLOAD_KEY_ALIAS")
                keyPassword System.getenv("KUPONGO_UPLOAD_KEY_PASSWORD")
            }
        }`;

      const debugBlockRegex =
        /(signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\n\s*\})/;
      if (!debugBlockRegex.test(contents)) {
        throw new Error(
          "withAndroidReleaseSigning: could not find signingConfigs.debug in android/app/build.gradle"
        );
      }
      contents = contents.replace(
        debugBlockRegex,
        `$1\n${releaseSigningBlock}`
      );
    }

    const releaseBuildTypeRegex =
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
    if (!releaseBuildTypeRegex.test(contents)) {
      throw new Error(
        "withAndroidReleaseSigning: could not find release signingConfig in android/app/build.gradle"
      );
    }
    contents = contents.replace(
      releaseBuildTypeRegex,
      "$1signingConfig signingConfigs.release"
    );

    configMod.modResults.contents = contents;
    return configMod;
  });
}

module.exports = withAndroidReleaseSigning;
