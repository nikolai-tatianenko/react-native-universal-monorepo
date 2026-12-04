package dev.universalds.secure

import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.util.Base64
import androidx.annotation.RequiresApi
import androidx.biometric.BiometricPrompt
import expo.modules.kotlin.Promise
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.Signature
import java.security.spec.ECGenParameterSpec

/**
 * ECDSA P-256 signing keys in the Android Keystore (CONTRACT.md §5).
 *
 * Keys are generated in StrongBox when the device has one, otherwise in the
 * TEE (or wherever the Keystore puts them); `hardwareBacked` is read back from
 * [KeyInfo] for every key, never assumed. Keystore aliases are prefixed so
 * contract aliases cannot collide with the vault's own keys.
 */
internal class SigningKeys(
  private val context: Context,
) {
  private fun keystoreAlias(alias: String) = "uds.secure.sign.$alias"

  /** Probed once: whether a key created now would be hardware-backed. */
  @Volatile private var probedHardware: Boolean? = null

  /**
   * Whether [create] would produce a hardware-backed key right now, measured
   * by generating (and deleting) a throwaway key once per process.
   */
  fun wouldBeHardwareBacked(): Boolean {
    probedHardware?.let { return it }
    val probe = "uds.secure.probe"
    val keyStore = androidKeyStore()
    val backed =
      try {
        generate(probe, requireBiometry = false)
        (keyStore.getKey(probe, null) as PrivateKey).keyInfo().isHardwareBacked()
      } finally {
        keyStore.deleteEntry(probe)
      }
    probedHardware = backed
    return backed
  }

  /**
   * Generates a new key under [alias]. Rejects `biometry_unavailable` when
   * [requireBiometry] is set but no strong biometric is enrolled (checked
   * first), then `key_exists` if one exists.
   *
   * @return standard base64 of the 65-byte point, and the measured hardware backing.
   */
  fun create(
    alias: String,
    requireBiometry: Boolean,
  ): Map<String, Any> {
    val keyStore = androidKeyStore()
    val name = keystoreAlias(alias)
    // Biometry first, as on every other runtime (CONTRACT.md §3).
    if (requireBiometry && !canUseStrongBiometry(context)) {
      throw SecureException(SecureCode.BIOMETRY_UNAVAILABLE, "No strong biometric is enrolled on this device.")
    }
    if (keyStore.containsAlias(name)) {
      throw SecureException(SecureCode.KEY_EXISTS, "A signing key named '$alias' already exists.")
    }
    generate(name, requireBiometry)
    val key = keyStore.getKey(name, null) as PrivateKey
    return mapOf(
      "publicKey" to requireNotNull(publicKey(keyStore, name)),
      "hardwareBacked" to key.keyInfo().isHardwareBacked(),
    )
  }

  /** Standard base64 of the 65-byte point, or null when [alias] does not exist. */
  fun getPublicKey(alias: String): String? = publicKey(androidKeyStore(), keystoreAlias(alias))

  /** Deletes [alias]; true if a key was deleted. */
  fun delete(alias: String): Boolean {
    val keyStore = androidKeyStore()
    val name = keystoreAlias(alias)
    if (!keyStore.containsAlias(name)) return false
    keyStore.deleteEntry(name)
    return true
  }

  /**
   * Signs the UTF-8 bytes of [payload] and resolves [promise] with standard
   * base64 of the DER signature (the TS facade converts to r||s). Keys bound
   * to biometry show a `BiometricPrompt` with a `CryptoObject` first.
   */
  fun sign(
    alias: String,
    payload: String,
    prompt: String?,
    activity: Activity?,
    promise: Promise,
  ) {
    val keyStore = androidKeyStore()
    val key =
      keyStore.getKey(keystoreAlias(alias), null) as? PrivateKey
        ?: throw SecureException(SecureCode.NOT_FOUND, "No signing key named '$alias'.")
    // Throws KeyPermanentlyInvalidatedException when enrolment changed.
    val signature = Signature.getInstance("SHA256withECDSA").apply { initSign(key) }
    val bytes = payload.toByteArray(Charsets.UTF_8)
    if (!key.keyInfo().isUserAuthenticationRequired) {
      promise.resolve(signature.signBase64(bytes))
      return
    }
    authenticate(activity, prompt ?: DEFAULT_PROMPT, BiometricPrompt.CryptoObject(signature), promise) { crypto ->
      val authenticated = crypto.signature ?: throw SecureException(SecureCode.INTERNAL, "CryptoObject lost its Signature.")
      promise.resolve(authenticated.signBase64(bytes))
    }
  }

  private fun Signature.signBase64(bytes: ByteArray): String {
    update(bytes)
    return Base64.encodeToString(sign(), Base64.NO_WRAP)
  }

  private fun publicKey(
    keyStore: KeyStore,
    name: String,
  ): String? {
    val encoded = keyStore.getCertificate(name)?.publicKey?.encoded ?: return null
    return Base64.encodeToString(P256Codec.toRawPublicKey(encoded), Base64.NO_WRAP)
  }

  private fun PrivateKey.keyInfo(): KeyInfo = KeyFactory.getInstance(algorithm, ANDROID_KEYSTORE).getKeySpec(this, KeyInfo::class.java)

  /** StrongBox first when the device advertises it, falling back to the default (TEE) Keystore. */
  private fun generate(
    name: String,
    requireBiometry: Boolean,
  ) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
      context.packageManager.hasSystemFeature(PackageManager.FEATURE_STRONGBOX_KEYSTORE)
    ) {
      if (generateInStrongBox(name, requireBiometry)) return
    }
    generatePair(spec(name, requireBiometry).build())
  }

  @RequiresApi(Build.VERSION_CODES.P)
  private fun generateInStrongBox(
    name: String,
    requireBiometry: Boolean,
  ): Boolean =
    try {
      generatePair(spec(name, requireBiometry).setIsStrongBoxBacked(true).build())
      true
    } catch (_: StrongBoxUnavailableException) {
      false
    }

  private fun generatePair(spec: KeyGenParameterSpec) {
    KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, ANDROID_KEYSTORE).run {
      initialize(spec)
      generateKeyPair()
    }
  }

  private fun spec(
    name: String,
    requireBiometry: Boolean,
  ): KeyGenParameterSpec.Builder =
    KeyGenParameterSpec
      .Builder(name, KeyProperties.PURPOSE_SIGN or KeyProperties.PURPOSE_VERIFY)
      .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
      .setDigests(KeyProperties.DIGEST_SHA256)
      .apply { if (requireBiometry) requireStrongBiometry() }

  companion object {
    /** Shown when JS passes no `prompt`. */
    const val DEFAULT_PROMPT = "Confirm it's you"
  }
}

/**
 * Binds the key to a strong biometric for every use (auth-per-operation, so
 * only a `CryptoObject` prompt unlocks it) and invalidates it when the
 * enrolled biometrics change.
 */
internal fun KeyGenParameterSpec.Builder.requireStrongBiometry(): KeyGenParameterSpec.Builder {
  setUserAuthenticationRequired(true)
  setInvalidatedByBiometricEnrollment(true)
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
    setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
  } else {
    @Suppress("DEPRECATION")
    setUserAuthenticationValidityDurationSeconds(-1)
  }
  return this
}
