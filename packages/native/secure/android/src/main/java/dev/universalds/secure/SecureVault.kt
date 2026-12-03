package dev.universalds.secure

import android.app.Activity
import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.biometric.BiometricPrompt
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Vault: AES-256-GCM keys in the Android Keystore encrypting UTF-8 values that
 * are stored in private SharedPreferences (CONTRACT.md §5). Deliberately not
 * the deprecated `EncryptedSharedPreferences`.
 *
 * - Plain items share one non-auth master key.
 * - Biometric items each get their own auth-per-use key (fresh alias per
 *   `set`), so a failed or canceled `set` leaves the previous value intact and
 *   `delete` destroys the key with the value. Because the Keystore requires
 *   authentication for every use of such a key, `set` with
 *   `requireBiometry` shows a prompt too, not only `get`.
 * - The vault key name is the GCM AAD, so ciphertexts cannot be swapped
 *   between entries.
 *
 * Stored entry: `p:<iv>:<ct>` or `b:<keyId>:<iv>:<ct>` (standard base64).
 */
internal class SecureVault(
  context: Context,
) {
  private val prefs = context.getSharedPreferences("dev.universalds.secure.vault", Context.MODE_PRIVATE)

  /** Stores [value] under [key], replacing any previous value. */
  fun set(
    key: String,
    value: String,
    requireBiometry: Boolean,
    canUseBiometry: Boolean,
    activity: Activity?,
    promise: Promise,
  ) {
    val plaintext = value.toByteArray(Charsets.UTF_8)
    if (!requireBiometry) {
      val cipher = newCipher().apply { init(Cipher.ENCRYPT_MODE, masterKey()) }
      cipher.updateAAD(key.toByteArray(Charsets.UTF_8))
      val ciphertext = cipher.doFinal(plaintext)
      replace(key, "p:${b64(cipher.iv)}:${b64(ciphertext)}")
      promise.resolve(null)
      return
    }
    if (!canUseBiometry) {
      throw SecureException(SecureCode.BIOMETRY_UNAVAILABLE, "No strong biometric is enrolled on this device.")
    }
    val keyId = UUID.randomUUID().toString()
    val secret = generateKey(bioAlias(keyId), requireBiometry = true)
    val cipher =
      try {
        newCipher().apply { init(Cipher.ENCRYPT_MODE, secret) }
      } catch (error: Exception) {
        deleteKeystoreEntry(bioAlias(keyId))
        throw error
      }
    // Any rejection (cancel, lockout, failure) destroys the unused fresh key.
    val cleanup =
      object : Promise by promise {
        override fun reject(
          code: String?,
          message: String?,
          cause: Throwable?,
        ) {
          deleteKeystoreEntry(bioAlias(keyId))
          promise.reject(code, message, cause)
        }

        override fun reject(exception: CodedException) {
          deleteKeystoreEntry(bioAlias(keyId))
          promise.reject(exception)
        }
      }
    try {
      authenticate(activity, SigningKeys.DEFAULT_PROMPT, BiometricPrompt.CryptoObject(cipher), cleanup) { crypto ->
        val authenticated = crypto.cipher ?: throw SecureException(SecureCode.INTERNAL, "CryptoObject lost its Cipher.")
        authenticated.updateAAD(key.toByteArray(Charsets.UTF_8))
        val ciphertext = authenticated.doFinal(plaintext)
        replace(key, "b:$keyId:${b64(authenticated.iv)}:${b64(ciphertext)}")
        promise.resolve(null)
      }
    } catch (error: Exception) {
      deleteKeystoreEntry(bioAlias(keyId))
      throw error
    }
  }

  /** Resolves the value under [key], or null; biometric items prompt first. */
  fun get(
    key: String,
    prompt: String?,
    activity: Activity?,
    promise: Promise,
  ) {
    val entry = prefs.getString(key, null)
    if (entry == null) {
      promise.resolve(null)
      return
    }
    val parts = entry.split(':')
    val aad = key.toByteArray(Charsets.UTF_8)
    when {
      parts.size == 3 && parts[0] == "p" -> {
        val cipher = newCipher().apply { init(Cipher.DECRYPT_MODE, masterKey(), GCMParameterSpec(TAG_BITS, unb64(parts[1]))) }
        cipher.updateAAD(aad)
        promise.resolve(String(cipher.doFinal(unb64(parts[2])), Charsets.UTF_8))
      }

      parts.size == 4 && parts[0] == "b" -> {
        val secret =
          androidKeyStore().getKey(bioAlias(parts[1]), null) as? SecretKey
            ?: throw SecureException(SecureCode.BIOMETRY_UNAVAILABLE, "The key protecting '$key' is gone; set it again.")
        // Throws KeyPermanentlyInvalidatedException after an enrolment change.
        val cipher = newCipher().apply { init(Cipher.DECRYPT_MODE, secret, GCMParameterSpec(TAG_BITS, unb64(parts[2]))) }
        authenticate(activity, prompt ?: SigningKeys.DEFAULT_PROMPT, BiometricPrompt.CryptoObject(cipher), promise) { crypto ->
          val authenticated = crypto.cipher ?: throw SecureException(SecureCode.INTERNAL, "CryptoObject lost its Cipher.")
          authenticated.updateAAD(aad)
          promise.resolve(String(authenticated.doFinal(unb64(parts[3])), Charsets.UTF_8))
        }
      }

      else -> {
        throw SecureException(SecureCode.INTERNAL, "Vault entry '$key' is malformed.")
      }
    }
  }

  /** Deletes the value (and its biometric key); true if something was stored. */
  fun delete(key: String): Boolean {
    val entry = prefs.getString(key, null) ?: return false
    // Synchronous commit: AsyncFunctions already run off the main thread.
    if (!prefs.edit().remove(key).commit()) {
      throw SecureException(SecureCode.INTERNAL, "Could not delete vault entry '$key'.")
    }
    dropBioKey(entry)
    return true
  }

  /** Writes the new entry, then destroys the biometric key of the entry it replaced. */
  private fun replace(
    key: String,
    entry: String,
  ) {
    val previous = prefs.getString(key, null)
    if (!prefs.edit().putString(key, entry).commit()) {
      throw SecureException(SecureCode.INTERNAL, "Could not persist vault entry '$key'.")
    }
    if (previous != null) dropBioKey(previous)
  }

  private fun dropBioKey(entry: String) {
    val parts = entry.split(':')
    if (parts.size == 4 && parts[0] == "b") deleteKeystoreEntry(bioAlias(parts[1]))
  }

  private fun deleteKeystoreEntry(alias: String) {
    runCatching { androidKeyStore().deleteEntry(alias) }
  }

  private fun masterKey(): SecretKey =
    androidKeyStore().getKey(MASTER_ALIAS, null) as? SecretKey ?: generateKey(MASTER_ALIAS, requireBiometry = false)

  private fun generateKey(
    alias: String,
    requireBiometry: Boolean,
  ): SecretKey {
    val spec =
      KeyGenParameterSpec
        .Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .apply { if (requireBiometry) requireStrongBiometry() }
        .build()
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE).run {
      init(spec)
      generateKey()
    }
  }

  private fun newCipher(): Cipher = Cipher.getInstance("AES/GCM/NoPadding")

  private fun bioAlias(keyId: String) = "uds.secure.vault.bio.$keyId"

  private fun b64(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)

  private fun unb64(text: String) = Base64.decode(text, Base64.NO_WRAP)

  private companion object {
    const val MASTER_ALIAS = "uds.secure.vault.master"
    const val TAG_BITS = 128
  }
}
