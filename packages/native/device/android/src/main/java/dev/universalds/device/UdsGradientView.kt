package dev.universalds.device

import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.roundToInt

/** Linear gradient backed by GradientDrawable (angles snap to 45° steps). */
class UdsGradientView(
  context: Context,
  appContext: AppContext,
) : ExpoView(context, appContext) {
  private val drawable = GradientDrawable()

  init {
    background = drawable
    clipToOutline = true
  }

  fun setColors(hexColors: List<String>) {
    val parsed = hexColors.mapNotNull { parse(it) }
    drawable.colors =
      when (parsed.size) {
        0 -> intArrayOf(Color.TRANSPARENT, Color.TRANSPARENT)
        1 -> intArrayOf(parsed[0], parsed[0])
        else -> parsed.toIntArray()
      }
  }

  /** 0° = left → right, 90° = top → bottom. */
  fun setAngle(degrees: Double) {
    val step = (((degrees % 360) + 360) % 360 / 45.0).roundToInt() % 8
    drawable.orientation =
      when (step) {
        0 -> GradientDrawable.Orientation.LEFT_RIGHT
        1 -> GradientDrawable.Orientation.TL_BR
        2 -> GradientDrawable.Orientation.TOP_BOTTOM
        3 -> GradientDrawable.Orientation.TR_BL
        4 -> GradientDrawable.Orientation.RIGHT_LEFT
        5 -> GradientDrawable.Orientation.BR_TL
        6 -> GradientDrawable.Orientation.BOTTOM_TOP
        else -> GradientDrawable.Orientation.BL_TR
      }
  }

  /** Corner radius in dp (React Native points); the outline clips children to it too. */
  fun setCornerRadius(radius: Double) {
    drawable.cornerRadius = (radius * resources.displayMetrics.density).toFloat()
    invalidateOutline()
  }

  /** Accepts CSS-style #RGB, #RRGGBB and #RRGGBBAA. */
  private fun parse(hex: String): Int? {
    var value = hex.trim().removePrefix("#")
    if (value.length == 3) value = value.map { "$it$it" }.joinToString("")
    return try {
      when (value.length) {
        6 -> Color.parseColor("#$value")
        8 -> Color.parseColor("#${value.substring(6)}${value.substring(0, 6)}")
        else -> null
      }
    } catch (_: IllegalArgumentException) {
      null
    }
  }
}
