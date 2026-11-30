package com.sahisuno.accessibility

import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SahiSunoAccessibilityModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SahiSunoAccessibility")

    Function("isEnabled") {
      SahiSunoAccessibilityService.instance != null
    }

    AsyncFunction("openSettings") {
      val activity = appContext.currentActivity
        ?: throw IllegalStateException("Open SahiSuno on screen before changing accessibility settings.")
      activity.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
    }

    AsyncFunction("getSnapshot") { promise: Promise ->
      val service = SahiSunoAccessibilityService.instance
      if (service == null) {
        promise.reject("ACCESSIBILITY_OFF", "Enable SahiSuno in Android Accessibility settings first.", null)
      } else {
        service.captureCurrentScreen(promise)
      }
    }

    AsyncFunction("consumeHandoff") {
      SahiSunoAccessibilityService.consumeHandoff(appContext.reactContext ?: appContext.currentActivity)
    }

    Function("isBubbleEnabled") {
      val context = appContext.reactContext ?: appContext.currentActivity
      context?.getSharedPreferences(SahiSunoAccessibilityService.PREFS, 0)
        ?.getBoolean(SahiSunoAccessibilityService.BUBBLE_ENABLED, false) ?: false
    }

    Function("setBubbleEnabled") { enabled: Boolean ->
      val context = appContext.reactContext ?: appContext.currentActivity
      if (context != null) {
        context.getSharedPreferences(SahiSunoAccessibilityService.PREFS, 0)
          .edit().putBoolean(SahiSunoAccessibilityService.BUBBLE_ENABLED, enabled).apply()
      }
      SahiSunoAccessibilityService.instance?.refreshBubble()
    }
  }
}
