package dev.universalds.secure

import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyInfo
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.security.keystore.UserNotAuthenticatedException
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import java.security.KeyStore

/** A contract error; JS sees `code === 'ERR_SECURE_<CODE>'`, mapped by the TS facade. */
class SecureException(
  val secureCode: SecureCode,
  message: String,
  cause: Throwable? = null,
) : CodedException(secureCode.expoCode, message, cause)

internal const val ANDROID_KEYSTORE = "AndroidKeyStore"

/** Loads the Android Keystore. */
internal fun androidKeyStore(): KeyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }

/**
 * Maps any platform exception onto a [SecureException] (CONTRACT.md §3).
 *
 * `KeyPermanentlyInvalidatedException` (biometric enrolment changed since the
 * key was created) maps to `biometry_unavailable`: the key can never be used
 * again, so the app must delete it and create a new one.
 */
internal fun Throwable.toSecureException(): SecureException =
  when (this) {
    is SecureException -> {
      this
    }

    is KeyPermanentlyInvalidatedException -> {
      SecureException(
        SecureCode.BIOMETRY_UNAVAILABLE,
        "The key was invalidated by a biometric enrolment change; delete it and create a new one.",
        this,
      )
    }

    is UserNotAuthenticatedException -> {
      SecureException(SecureCode.AUTH_FAILED, "User not authenticated.", this)
    }

    else -> {
      SecureException(SecureCode.INTERNAL, message ?: javaClass.simpleName, this)
    }
  }

/** Runs [block] and rejects [promise] with a contract error if it throws. */
internal inline fun Promise.guard(block: () -> Unit) {
  try {
    block()
  } catch (error: Throwable) {
    reject(error.toSecureException())
  }
}

/** True only when [KeyInfo] proves the key lives in StrongBox or the TEE (CONTRACT.md §4). */
internal fun KeyInfo.isHardwareBacked(): Boolean =
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
    securityLevel == KeyProperties.SECURITY_LEVEL_STRONGBOX ||
      securityLevel == KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT
  } else {
    @Suppress("DEPRECATION")
    isInsideSecureHardware
  }

/** Strong (class 3) biometrics that can back a Keystore `CryptoObject`. */
internal fun canUseStrongBiometry(context: Context): Boolean =
  BiometricManager.from(context).canAuthenticate(BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS

/** Contract `biometry` value: the enrolled strong sensor usable right now, else `none`. */
internal fun biometryKind(context: Context): String {
  if (!canUseStrongBiometry(context)) return "none"
  val pm = context.packageManager
  return when {
    pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT) -> "fingerprint"
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && pm.hasSystemFeature(PackageManager.FEATURE_FACE) -> "face"
    else -> "none"
  }
}

/**
 * Shows a `BiometricPrompt` bound to [crypto] on [activity] and calls
 * [onSuccess] with the authenticated object on the main thread. Every
 * terminal error rejects [promise] with its contract code; individual
 * unrecognised fingers/faces (`onAuthenticationFailed`) keep the sheet open.
 */
internal fun authenticate(
  activity: Activity?,
  title: String,
  crypto: BiometricPrompt.CryptoObject,
  promise: Promise,
  onSuccess: (BiometricPrompt.CryptoObject) -> Unit,
) {
  val host =
    activity as? FragmentActivity
      ?: throw SecureException(SecureCode.INTERNAL, "A biometric prompt needs a foreground FragmentActivity.")
  val callback =
    object : BiometricPrompt.AuthenticationCallback() {
      override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
        promise.guard {
          val authenticated =
            result.cryptoObject
              ?: throw SecureException(SecureCode.INTERNAL, "BiometricPrompt returned no CryptoObject.")
          onSuccess(authenticated)
        }
      }

      override fun onAuthenticationError(
        errorCode: Int,
        errString: CharSequence,
      ) {
        promise.reject(SecureException(SecureCode.fromBiometricPromptError(errorCode), errString.toString()))
      }
    }
  val info =
    BiometricPrompt.PromptInfo
      .Builder()
      .setTitle(title)
      .setNegativeButtonText(host.getString(android.R.string.cancel))
      .setAllowedAuthenticators(BIOMETRIC_STRONG)
      .build()
  host.runOnUiThread {
    promise.guard {
      BiometricPrompt(host, ContextCompat.getMainExecutor(host), callback).authenticate(info, crypto)
    }
  }
}
