package dev.universalds.device

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Expo Module (Kotlin): synchronous device info over JSI, async haptics, and a
 * native gradient view rendered as a Fabric component.
 */
class UdsDeviceModule : Module() {
  override fun definition() =
    ModuleDefinition {
      Name("UdsDevice")

      Function("getDeviceInfo") {
        mapOf(
          "os" to "Android",
          "osVersion" to "${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})",
          "model" to "${Build.MANUFACTURER} ${Build.MODEL}",
        )
      }

      AsyncFunction("impactAsync") { style: String ->
        val vibrator = vibrator() ?: return@AsyncFunction false
        if (!vibrator.hasVibrator()) return@AsyncFunction false
        val effect =
          when (style) {
            "light" -> VibrationEffect.EFFECT_TICK
            "heavy" -> VibrationEffect.EFFECT_HEAVY_CLICK
            else -> VibrationEffect.EFFECT_CLICK
          }
        vibrator.vibrate(VibrationEffect.createPredefined(effect))
        true
      }

      View(UdsGradientView::class) {
        Prop("colors") { view: UdsGradientView, colors: List<String> ->
          view.setColors(colors)
        }
        Prop("angle") { view: UdsGradientView, angle: Double? ->
          view.setAngle(angle ?: 0.0)
        }
        Prop("cornerRadius") { view: UdsGradientView, radius: Double? ->
          view.setCornerRadius(radius ?: 0.0)
        }
      }
    }

  private fun vibrator(): Vibrator? {
    val context = appContext.reactContext ?: return null
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }
  }
}
