package dev.universalds.secure

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.KeyPairGenerator
import java.security.Signature
import java.security.spec.ECGenParameterSpec

/** DER <-> P1363, SPKI, base64url and a software sign -> verify round-trip. */
class P256CodecTest {
  private fun hex(text: String) = ByteArray(text.length / 2) { text.substring(it * 2, it * 2 + 2).toInt(16).toByte() }

  private fun scalar(
    first: Int,
    fill: Int,
  ) = ByteArray(32) { if (it == 0) first.toByte() else fill.toByte() }

  @Test
  fun `round-trips r and s that need a sign byte`() {
    val raw = scalar(0x80, 0x11) + scalar(0xff, 0x22)
    val der = P256Codec.p1363ToDer(raw)
    assertEquals(0x30, der[0].toInt())
    assertEquals(2 + 2 + 33 + 2 + 33, der.size)
    assertEquals(0x00, der[4].toInt())
    assertArrayEquals(raw, P256Codec.derToP1363(der))
  }

  @Test
  fun `round-trips r and s with leading zero bytes`() {
    val r = ByteArray(32).also { it[31] = 1 }
    val s = ByteArray(32).also { it[2] = 0x7f }
    val raw = r + s
    val der = P256Codec.p1363ToDer(raw)
    // r = INTEGER 1; s keeps 30 bytes once its two leading zeros are dropped.
    assertArrayEquals(hex("3023020101021e7f"), der.copyOfRange(0, 8))
    assertArrayEquals(raw, P256Codec.derToP1363(der))
  }

  @Test
  fun `encodes zero halves as INTEGER 0`() {
    val der = P256Codec.p1363ToDer(ByteArray(64))
    assertArrayEquals(hex("3006020100020100"), der)
    assertArrayEquals(ByteArray(64), P256Codec.derToP1363(der))
  }

  @Test
  fun `rejects non-strict DER`() {
    val good = P256Codec.p1363ToDer(scalar(0x01, 0x01) + scalar(0x02, 0x02))
    val bad =
      listOf(
        // wrong outer tag
        byteArrayOf(0x31) + good.copyOfRange(1, good.size),
        // trailing byte
        good + byteArrayOf(0),
        // truncated
        good.copyOfRange(0, good.size - 1),
        // negative INTEGER
        hex("3006020180020101"),
        // non-minimal INTEGER (redundant leading zero)
        hex("300702020001020101"),
        // non-minimal long-form length
        hex("308106020101020101"),
        // INTEGER longer than 32 bytes once the sign byte is removed
        hex("3026" + "0221" + "01" + "11".repeat(32) + "020101"),
        // empty
        ByteArray(0),
      )
    for (der in bad) {
      assertThrows(IllegalArgumentException::class.java) { P256Codec.derToP1363(der) }
    }
  }

  @Test
  fun `rejects odd or empty P1363 input`() {
    assertThrows(IllegalArgumentException::class.java) { P256Codec.p1363ToDer(ByteArray(0)) }
    assertThrows(IllegalArgumentException::class.java) { P256Codec.p1363ToDer(ByteArray(63)) }
  }

  @Test
  fun `extracts the uncompressed point from SPKI`() {
    val key = generateKeyPair().public
    val point = P256Codec.toRawPublicKey(key.encoded)
    assertEquals(91, key.encoded.size)
    assertEquals(65, point.size)
    assertEquals(0x04, point[0].toInt())
    assertArrayEquals(key.encoded, P256Codec.pointToSpki(point))
    assertArrayEquals(point, P256Codec.toRawPublicKey(point))
    assertThrows(IllegalArgumentException::class.java) { P256Codec.toRawPublicKey(point.copyOfRange(0, 64)) }
  }

  @Test
  fun `base64url is strict and canonical`() {
    for (size in 0..8) {
      val bytes = ByteArray(size) { (it * 37 + 250).toByte() }
      assertArrayEquals(bytes, P256Codec.decodeBase64Url(P256Codec.encodeBase64Url(bytes)))
    }
    assertEquals("-_8", P256Codec.encodeBase64Url(byteArrayOf(0xfb.toByte(), 0xff.toByte())))
    for (bad in listOf("AA==", "+/8", "A", "AB", "A A", "AB\n")) {
      assertThrows(IllegalArgumentException::class.java) { P256Codec.decodeBase64Url(bad) }
    }
  }

  @Test
  fun `signs with java security and verifies through the contract encodings`() {
    val pair = generateKeyPair()
    val publicKey = P256Codec.encodeBase64Url(P256Codec.toRawPublicKey(pair.public.encoded))
    assertEquals(87, publicKey.length)
    for (payload in listOf("universal-ds: hello", "", "Привет, 世界 👋 — café")) {
      val der =
        Signature.getInstance("SHA256withECDSA").run {
          initSign(pair.private)
          update(payload.toByteArray(Charsets.UTF_8))
          sign()
        }
      val raw = P256Codec.derToP1363(der)
      assertEquals(64, raw.size)
      val signature = P256Codec.encodeBase64Url(raw)
      assertEquals(86, signature.length)
      assertTrue(P256Codec.verify(publicKey, payload, signature))
      assertFalse(P256Codec.verify(publicKey, "$payload!", signature))
    }
  }

  @Test
  fun `maps BiometricPrompt errors onto contract codes`() {
    assertEquals(SecureCode.USER_CANCELED, SecureCode.fromBiometricPromptError(10))
    assertEquals(SecureCode.USER_CANCELED, SecureCode.fromBiometricPromptError(13))
    assertEquals(SecureCode.USER_CANCELED, SecureCode.fromBiometricPromptError(5))
    assertEquals(SecureCode.BIOMETRY_LOCKOUT, SecureCode.fromBiometricPromptError(7))
    assertEquals(SecureCode.BIOMETRY_LOCKOUT, SecureCode.fromBiometricPromptError(9))
    assertEquals(SecureCode.BIOMETRY_UNAVAILABLE, SecureCode.fromBiometricPromptError(11))
    assertEquals(SecureCode.BIOMETRY_UNAVAILABLE, SecureCode.fromBiometricPromptError(12))
    assertEquals(SecureCode.BIOMETRY_UNAVAILABLE, SecureCode.fromBiometricPromptError(1))
    assertEquals(SecureCode.AUTH_FAILED, SecureCode.fromBiometricPromptError(3))
    assertEquals(SecureCode.INTERNAL, SecureCode.fromBiometricPromptError(8))
    assertEquals("ERR_SECURE_BIOMETRY_UNAVAILABLE", SecureCode.BIOMETRY_UNAVAILABLE.expoCode)
  }

  private fun generateKeyPair() =
    KeyPairGenerator.getInstance("EC").run {
      initialize(ECGenParameterSpec("secp256r1"))
      generateKeyPair()
    }
}
