package hu.kupongo.applauncher

import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class KupongoAppLauncherModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KupongoAppLauncher")

    AsyncFunction("openApplication") { packageName: String ->
      val cleanPkg = packageName.trim()
      if (cleanPkg.isEmpty()) {
        return@AsyncFunction false
      }
      val context = appContext.reactContext ?: return@AsyncFunction false
      val pm = context.packageManager ?: return@AsyncFunction false
      val launchIntent = pm.getLaunchIntentForPackage(cleanPkg) ?: return@AsyncFunction false
      launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

      return@AsyncFunction try {
        val activity = appContext.currentActivity
        if (activity != null) {
          activity.startActivity(launchIntent)
        } else {
          context.startActivity(launchIntent)
        }
        true
      } catch (_: Throwable) {
        false
      }
    }

    Function("getDeviceFormFactor") {
      val context = appContext.reactContext
      val pm = context?.packageManager
      val cfg = context?.resources?.configuration
      val hasWatchFeature =
        pm?.hasSystemFeature(PackageManager.FEATURE_WATCH) == true
      val isWatchUi =
        cfg != null &&
          (cfg.uiMode and Configuration.UI_MODE_TYPE_MASK) == Configuration.UI_MODE_TYPE_WATCH
      val isRound = cfg?.isScreenRound == true
      val smallestWidthDp = cfg?.smallestScreenWidthDp ?: 0

      mapOf(
        "isWatch" to (hasWatchFeature || isWatchUi),
        "isRound" to isRound,
        "smallestWidthDp" to smallestWidthDp
      )
    }
  }
}
