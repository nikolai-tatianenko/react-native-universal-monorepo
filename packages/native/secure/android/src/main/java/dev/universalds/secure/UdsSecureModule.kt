package dev.universalds.secure

import android.content.Context
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Expo Module (Kotlin) `UdsSecure`: device-bound ECDSA P-256 signing keys in
 * the Android Keystore and a biometric-protected vault.
 *
 * Implements the native wire protocol of CONTRACT.md §6: public keys are
 * standard base64 of the 65-byte point, signatures standard base64 of DER,
 * and failures reject with `ERR_SECURE_<CODE>`. The TS facade in src/index.ts
 * converts to the contract formats.
 */
class UdsSecureModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw SecureException(SecureCode.UNSUPPORTED, "React context is not available.")

  private val signingKeys by lazy { SigningKeys(context) }
  private val vault by lazy { SecureVault(context) }

  override fun definition() =
    ModuleDefinition {
      Name("UdsSecure")

      AsyncFunction("getCapabilities") {
        mapped {
          mapOf(
            "platform" to "android",
            "hardwareBacked" to signingKeys.wouldBeHardwareBacked(),
            "biometry" to biometryKind(context),
          )
        }
      }

      AsyncFunction("createSigningKey") { alias: String, requireBiometry: Boolean ->
        mapped { signingKeys.create(alias, requireBiometry) }
      }

      AsyncFunction("getPublicKey") { alias: String ->
        mapped { signingKeys.getPublicKey(alias) }
      }

      AsyncFunction("sign") { alias: String, payload: String, prompt: String?, promise: Promise ->
        promise.guard { signingKeys.sign(alias, payload, prompt, appContext.currentActivity, promise) }
      }

      AsyncFunction("deleteKey") { alias: String ->
        mapped { signingKeys.delete(alias) }
      }

      AsyncFunction("vaultSet") { key: String, value: String, requireBiometry: Boolean, promise: Promise ->
        promise.guard {
          val canUseBiometry = requireBiometry && canUseStrongBiometry(context)
          vault.set(key, value, requireBiometry, canUseBiometry, appContext.currentActivity, promise)
        }
      }

      AsyncFunction("vaultGet") { key: String, prompt: String?, promise: Promise ->
        promise.guard { vault.get(key, prompt, appContext.currentActivity, promise) }
      }

      AsyncFunction("vaultDelete") { key: String ->
        mapped { vault.delete(key) }
      }
    }

  /** Runs [block], rethrowing platform exceptions as contract [SecureException]s. */
  private inline fun <T> mapped(block: () -> T): T =
    try {
      block()
    } catch (error: Throwable) {
      throw error.toSecureException()
    }
}
