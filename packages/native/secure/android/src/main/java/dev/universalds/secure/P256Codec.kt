package dev.universalds.secure

import java.security.KeyFactory
import java.security.Signature
import java.security.spec.X509EncodedKeySpec

/**
 * Pure-JVM encodings for the secure contract (CONTRACT.md §1): ECDSA P-256 /
 * SHA-256, public keys as the 65-byte X9.62 uncompressed point, signatures as
 * raw IEEE P1363 r||s, text as unpadded base64url.
 *
 * No Android dependencies, so the JVM unit tests exercise exactly this code.
 * Android Keystore hands back DER signatures and SPKI public keys; the module
 * forwards DER over the wire (the TS facade converts), while these helpers
 * provide the conversions for tests and for any Kotlin-side consumer.
 */
object P256Codec {
  /** Size of one P-256 scalar (r, s, X, Y) in bytes. */
  const val SCALAR_SIZE = 32

  /** Size of an uncompressed P-256 point: 0x04 || X || Y. */
  const val POINT_SIZE = 65

  /** Size of a raw P1363 signature: r || s. */
  const val SIGNATURE_SIZE = 64

  private const val ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

  /** DER SubjectPublicKeyInfo header for an id-ecPublicKey / prime256v1 key (26 bytes). */
  private val SPKI_PREFIX = hex("3059301306072a8648ce3d020106082a8648ce3d030107034200")

  /**
   * Converts a strict DER `ECDSA-Sig-Value` (SEQUENCE of two INTEGERs) into
   * raw r||s, each half left-padded to [size] bytes.
   *
   * @param der DER-encoded signature, as produced by `Signature("SHA256withECDSA")`.
   * @param size scalar size in bytes (32 for P-256).
   * @throws IllegalArgumentException when [der] is not strict DER for that size.
   */
  fun derToP1363(
    der: ByteArray,
    size: Int = SCALAR_SIZE,
  ): ByteArray {
    var pos = 0

    fun next(): Int {
      require(pos < der.size) { "Invalid DER signature: truncated." }
      return der[pos++].toInt() and 0xff
    }

    fun readLength(): Int {
      val first = next()
      if (first < 0x80) return first
      require(first == 0x81) { "Invalid DER signature: unsupported length form." }
      val length = next()
      require(length >= 0x80) { "Invalid DER signature: non-minimal length." }
      return length
    }

    fun readInteger(): ByteArray {
      require(next() == 0x02) { "Invalid DER signature: expected INTEGER." }
      val length = readLength()
      require(length in 1..size + 1) { "Invalid DER signature: bad INTEGER length." }
      require(pos + length <= der.size) { "Invalid DER signature: truncated." }
      val body = der.copyOfRange(pos, pos + length)
      pos += length
      val first = body[0].toInt() and 0xff
      require(first and 0x80 == 0) { "Invalid DER signature: negative INTEGER." }
      if (first == 0 && body.size > 1) {
        require(body[1].toInt() and 0x80 != 0) { "Invalid DER signature: non-minimal INTEGER." }
      }
      val value = if (first == 0 && body.size > 1) body.copyOfRange(1, body.size) else body
      require(value.size <= size) { "Invalid DER signature: INTEGER too large." }
      return value
    }

    require(next() == 0x30) { "Invalid DER signature: expected SEQUENCE." }
    val length = readLength()
    require(pos + length == der.size) { "Invalid DER signature: length mismatch." }
    val r = readInteger()
    val s = readInteger()
    require(pos == der.size) { "Invalid DER signature: trailing bytes." }
    val out = ByteArray(size * 2)
    r.copyInto(out, size - r.size)
    s.copyInto(out, size * 2 - s.size)
    return out
  }

  /**
   * Converts raw r||s into a minimal DER `ECDSA-Sig-Value`, the form
   * `java.security.Signature` verifies.
   *
   * @param raw P1363 signature with two equal halves.
   * @throws IllegalArgumentException when [raw] is empty or of odd length.
   */
  fun p1363ToDer(raw: ByteArray): ByteArray {
    require(raw.isNotEmpty() && raw.size % 2 == 0) { "Invalid P1363 signature length." }
    val half = raw.size / 2
    val r = derIntegerBody(raw.copyOfRange(0, half))
    val s = derIntegerBody(raw.copyOfRange(half, raw.size))
    val bodyLength = 2 + r.size + 2 + s.size
    val header = if (bodyLength < 0x80) byteArrayOf(0x30, bodyLength.toByte()) else byteArrayOf(0x30, 0x81.toByte(), bodyLength.toByte())
    return header + byteArrayOf(0x02, r.size.toByte()) + r + byteArrayOf(0x02, s.size.toByte()) + s
  }

  /** Minimal two's-complement INTEGER body for an unsigned big-endian value. */
  private fun derIntegerBody(value: ByteArray): ByteArray {
    var start = 0
    while (start < value.size - 1 && value[start].toInt() == 0) start++
    val trimmed = value.copyOfRange(start, value.size)
    return if (trimmed[0].toInt() and 0x80 != 0) byteArrayOf(0) + trimmed else trimmed
  }

  /**
   * Returns the 65-byte uncompressed point from a 91-byte P-256
   * SubjectPublicKeyInfo (`PublicKey.getEncoded()`), or the input itself when it
   * already is a point.
   *
   * @throws IllegalArgumentException for anything else.
   */
  fun toRawPublicKey(bytes: ByteArray): ByteArray {
    if (bytes.size == POINT_SIZE && bytes[0].toInt() == 0x04) return bytes
    require(
      bytes.size == SPKI_PREFIX.size + POINT_SIZE &&
        bytes.copyOfRange(0, SPKI_PREFIX.size).contentEquals(SPKI_PREFIX) &&
        bytes[SPKI_PREFIX.size].toInt() == 0x04,
    ) { "Not a P-256 uncompressed point or SubjectPublicKeyInfo." }
    return bytes.copyOfRange(SPKI_PREFIX.size, bytes.size)
  }

  /**
   * Wraps a 65-byte uncompressed point in a P-256 SubjectPublicKeyInfo, the
   * form `X509EncodedKeySpec` accepts.
   *
   * @throws IllegalArgumentException when [point] is not an uncompressed point.
   */
  fun pointToSpki(point: ByteArray): ByteArray {
    require(point.size == POINT_SIZE && point[0].toInt() == 0x04) { "Not a P-256 uncompressed point." }
    return SPKI_PREFIX + point
  }

  /** Encodes [bytes] as base64url without padding (RFC 4648 §5). */
  fun encodeBase64Url(bytes: ByteArray): String {
    val out = StringBuilder((bytes.size * 4 + 2) / 3)
    var i = 0
    while (i + 2 < bytes.size) {
      val n = (bytes[i].toInt() and 0xff shl 16) or (bytes[i + 1].toInt() and 0xff shl 8) or (bytes[i + 2].toInt() and 0xff)
      out
        .append(ALPHABET[n shr 18])
        .append(ALPHABET[n shr 12 and 63])
        .append(ALPHABET[n shr 6 and 63])
        .append(ALPHABET[n and 63])
      i += 3
    }
    when (bytes.size - i) {
      1 -> {
        val n = bytes[i].toInt() and 0xff shl 16
        out.append(ALPHABET[n shr 18]).append(ALPHABET[n shr 12 and 63])
      }

      2 -> {
        val n = (bytes[i].toInt() and 0xff shl 16) or (bytes[i + 1].toInt() and 0xff shl 8)
        out.append(ALPHABET[n shr 18]).append(ALPHABET[n shr 12 and 63]).append(ALPHABET[n shr 6 and 63])
      }
    }
    return out.toString()
  }

  /**
   * Strictly decodes unpadded base64url: padding, the standard alphabet,
   * whitespace and non-canonical trailing bits are rejected.
   *
   * @throws IllegalArgumentException for any of those.
   */
  fun decodeBase64Url(text: String): ByteArray {
    require(text.length % 4 != 1) { "Invalid base64url length." }
    val out = ByteArray(text.length * 3 / 4)
    var buffer = 0
    var bits = 0
    var o = 0
    for (c in text) {
      val v = ALPHABET.indexOf(c)
      require(v >= 0) { "Invalid base64url character." }
      buffer = (buffer shl 6) or v
      bits += 6
      if (bits >= 8) {
        bits -= 8
        out[o++] = (buffer shr bits).toByte()
        buffer = buffer and ((1 shl bits) - 1)
      }
    }
    require(buffer == 0) { "Non-canonical base64url trailing bits." }
    return out
  }

  /**
   * Verifies a contract signature with `java.security`: ECDSA P-256 / SHA-256
   * over the UTF-8 bytes of [payload]. Returns false (never throws) for wrong
   * or malformed input, matching `verify` in src/verify.ts.
   *
   * @param publicKey base64url uncompressed point.
   * @param payload signed string.
   * @param signature base64url raw r||s.
   */
  fun verify(
    publicKey: String,
    payload: String,
    signature: String,
  ): Boolean =
    try {
      val point = decodeBase64Url(publicKey)
      val raw = decodeBase64Url(signature)
      if (point.size != POINT_SIZE || point[0].toInt() != 0x04 || raw.size != SIGNATURE_SIZE) {
        false
      } else {
        val key = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(pointToSpki(point)))
        Signature.getInstance("SHA256withECDSA").run {
          initVerify(key)
          update(payload.toByteArray(Charsets.UTF_8))
          verify(p1363ToDer(raw))
        }
      }
    } catch (_: Exception) {
      false
    }

  private fun hex(text: String): ByteArray = ByteArray(text.length / 2) { text.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
}
