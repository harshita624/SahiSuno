package com.sahisuno.accessibility

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.hardware.HardwareBuffer
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.TextView
import expo.modules.kotlin.Promise
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors
import android.util.Base64

class SahiSunoAccessibilityService : AccessibilityService() {
  companion object {
    const val PREFS = "sahisuno_accessibility"
    const val BUBBLE_ENABLED = "bubble_enabled"
    private const val HANDOFF = "screen_handoff"
    @Volatile var instance: SahiSunoAccessibilityService? = null

    fun consumeHandoff(context: Context?): Map<String, Any?>? {
      if (context == null) return null
      val prefs = context.getSharedPreferences(PREFS, 0)
      val raw = prefs.getString(HANDOFF, null) ?: return null
      prefs.edit().remove(HANDOFF).apply()
      return try {
        val json = JSONObject(raw)
        mapOf("text" to json.optString("text"), "image" to json.optString("image").ifBlank { null }, "app" to json.optString("app").ifBlank { null })
      } catch (_: Exception) { null }
    }
  }

  private val main = Handler(Looper.getMainLooper())
  private val screenshotExecutor = Executors.newSingleThreadExecutor()
  private var windowManager: WindowManager? = null
  private var bubble: TextView? = null
  private var addingBubble = false

  override fun onServiceConnected() {
    super.onServiceConnected()
    instance = this
    serviceInfo = serviceInfo.apply {
      flags = flags or AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS
      eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED or AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED or AccessibilityEvent.TYPE_VIEW_SCROLLED
    }
    refreshBubble()
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) { /* Read on demand only; no background collection. */ }
  override fun onInterrupt() {}

  override fun onDestroy() {
    instance = null
    removeBubble()
    screenshotExecutor.shutdown()
    super.onDestroy()
  }

  fun refreshBubble() {
    main.post {
      val enabled = getSharedPreferences(PREFS, 0).getBoolean(BUBBLE_ENABLED, false)
      if (enabled) addBubble() else removeBubble()
    }
  }

  private fun addBubble() {
    if (bubble != null || addingBubble) return
    addingBubble = true
    val wm = getSystemService(WINDOW_SERVICE) as WindowManager
    windowManager = wm
    val chip = TextView(this).apply {
      text = "✦  Ask SahiSuno"
      setTextColor(Color.rgb(255, 255, 255))
      textSize = 14f
      typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
      setPadding(22, 15, 22, 15)
      setBackgroundResource(R.drawable.sahisuno_bubble)
      elevation = 12f
      contentDescription = "Ask SahiSuno about this screen"
      setOnClickListener { handoffCurrentScreen() }
    }
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.END or Gravity.CENTER_VERTICAL
      x = 0
      y = 100
    }
    try { wm.addView(chip, params); bubble = chip } catch (_: Exception) {} finally { addingBubble = false }
  }

  private fun removeBubble() {
    val current = bubble ?: return
    try { windowManager?.removeView(current) } catch (_: Exception) {}
    bubble = null
  }

  private fun handoffCurrentScreen() {
    bubble?.isEnabled = false
    captureCurrentScreenInternal { result ->
      bubble?.isEnabled = true
      try {
        getSharedPreferences(PREFS, 0).edit().putString(HANDOFF, JSONObject(result).toString()).apply()
        val launch = packageManager.getLaunchIntentForPackage(packageName) ?: return@captureCurrentScreenInternal
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        startActivity(launch)
      } catch (_: Exception) {}
    }
  }

  fun captureCurrentScreen(promise: Promise) {
    captureCurrentScreenInternal { result -> promise.resolve(result) }
  }

  private fun captureCurrentScreenInternal(done: (Map<String, Any?>) -> Unit) {
    val root = rootInActiveWindow
    val app = root?.packageName?.toString()
    val visibleText = readVisibleText(root)
    if (Build.VERSION.SDK_INT < 30) {
      done(mapOf("text" to visibleText, "image" to null, "app" to app))
      return
    }
    main.post {
      try {
        takeScreenshot(android.view.Display.DEFAULT_DISPLAY, screenshotExecutor, object : TakeScreenshotCallback() {
          override fun onSuccess(screenshot: ScreenshotResult) {
            var bitmap: Bitmap? = null
            var softwareBitmap: Bitmap? = null
            try {
              val buffer: HardwareBuffer = screenshot.hardwareBuffer
              bitmap = Bitmap.wrapHardwareBuffer(buffer, screenshot.colorSpace)
              softwareBitmap = bitmap?.copy(Bitmap.Config.ARGB_8888, false)
              val jpeg = softwareBitmap?.let { shrinkAndEncode(it) }
              main.post { done(mapOf("text" to visibleText, "image" to jpeg, "app" to app)) }
            } catch (_: Exception) {
              main.post { done(mapOf("text" to visibleText, "image" to null, "app" to app)) }
            } finally {
              softwareBitmap?.recycle()
              screenshot.hardwareBuffer.close()
            }
          }

          override fun onFailure(errorCode: Int) {
            main.post { done(mapOf("text" to visibleText, "image" to null, "app" to app)) }
          }
        })
      } catch (_: Exception) { done(mapOf("text" to visibleText, "image" to null, "app" to app)) }
    }
  }

  private fun readVisibleText(root: AccessibilityNodeInfo?): String {
    if (root == null) return ""
    val output = LinkedHashSet<String>()
    val stack = ArrayDeque<AccessibilityNodeInfo>()
    stack.add(root)
    var visited = 0
    while (stack.isNotEmpty() && visited < 500 && output.size < 100) {
      val node = stack.removeLast()
      visited++
      if (node.isVisibleToUser && !isSensitiveInput(node)) {
        val value = (node.contentDescription ?: node.text)?.toString()?.trim().orEmpty()
        if (value.length in 2..240) output.add(value)
      }
      for (i in 0 until node.childCount) node.getChild(i)?.let(stack::add)
    }
    return output.joinToString(" · ").take(6000)
  }

  private fun isSensitiveInput(node: AccessibilityNodeInfo): Boolean {
    val className = node.className?.toString().orEmpty()
    if (className.contains("EditText", ignoreCase = true)) return true
    if (node.isPassword) return true
    return false
  }

  private fun shrinkAndEncode(source: Bitmap): String? {
    val maxWidth = 720
    val scaled = if (source.width > maxWidth) {
      val height = (source.height * maxWidth.toFloat() / source.width).toInt().coerceAtLeast(1)
      Bitmap.createScaledBitmap(source, maxWidth, height, true)
    } else source
    val output = ByteArrayOutputStream()
    scaled.compress(Bitmap.CompressFormat.JPEG, 58, output)
    if (scaled !== source) scaled.recycle()
    return "data:image/jpeg;base64," + Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
  }
}
