package dev.universalds.secure

/**
 * Contract error codes (CONTRACT.md §3). Kotlin rejects with
 * `ERR_SECURE_<NAME>`; the TS facade maps that back to [wire].
 *
 * Pure Kotlin (no Android imports) so the mapping is unit-tested on the JVM.
 */
enum class SecureCode(
  val wire: String,
) {
  NOT_FOUND("not_found"),
  USER_CANCELED("user_canceled"),
  BIOMETRY_UNAVAILABLE("biometry_unavailable"),
  BIOMETRY_LOCKOUT("biometry_lockout"),
  AUTH_FAILED("auth_failed"),
  KEY_EXISTS("key_exists"),
  UNSUPPORTED("unsupported"),
  INTERNAL("internal"),
  ;

  /** The Expo `CodedException` code, e.g. `ERR_SECURE_NOT_FOUND`. */
  val expoCode: String get() = "ERR_SECURE_${wire.uppercase()}"

  companion object {
    // Values of androidx.biometric.BiometricPrompt.ERROR_* (stable public API
    // constants, mirrored here to keep this file free of Android dependencies).
    private const val ERROR_HW_UNAVAILABLE = 1
    private const val ERROR_TIMEOUT = 3
    private const val ERROR_CANCELED = 5
    private const val ERROR_LOCKOUT = 7
    private const val ERROR_LOCKOUT_PERMANENT = 9
    private const val ERROR_USER_CANCELED = 10
    private const val ERROR_NO_BIOMETRICS = 11
    private const val ERROR_HW_NOT_PRESENT = 12
    private const val ERROR_NEGATIVE_BUTTON = 13
    private const val ERROR_NO_DEVICE_CREDENTIAL = 14
    private const val ERROR_SECURITY_UPDATE_REQUIRED = 15

    /**
     * Maps a `BiometricPrompt.AuthenticationCallback.onAuthenticationError`
     * code onto a contract code. Unknown codes become [INTERNAL].
     */
    fun fromBiometricPromptError(errorCode: Int): SecureCode =
      when (errorCode) {
        ERROR_USER_CANCELED, ERROR_NEGATIVE_BUTTON, ERROR_CANCELED -> USER_CANCELED

        ERROR_LOCKOUT, ERROR_LOCKOUT_PERMANENT -> BIOMETRY_LOCKOUT

        ERROR_HW_UNAVAILABLE, ERROR_NO_BIOMETRICS, ERROR_HW_NOT_PRESENT,
        ERROR_NO_DEVICE_CREDENTIAL, ERROR_SECURITY_UPDATE_REQUIRED,
        -> BIOMETRY_UNAVAILABLE

        ERROR_TIMEOUT -> AUTH_FAILED

        else -> INTERNAL
      }
  }
}
