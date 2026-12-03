package dev.universalds.secure

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.security.KeyFactory
import java.security.Signature
import java.security.spec.X509EncodedKeySpec

/**
 * Verifies every entry of the shared contract vectors (test/vectors.json,
 * CONTRACT.md §8) with java.security after converting r||s to DER.
 */
class VectorsTest {
  private fun vectorsFile(): File {
    System.getProperty("uds.secure.vectors")?.let { return File(it) }
    // Fallback: walk up from the working directory to packages/native/secure.
    var dir: File? = File(System.getProperty("user.dir")).absoluteFile
    while (dir != null) {
      val candidate = File(dir, "test/vectors.json")
      if (candidate.isFile && File(dir, "CONTRACT.md").isFile) return candidate
      dir = dir.parentFile
    }
    error("test/vectors.json not found; set -Duds.secure.vectors")
  }

  /** Independent of P256Codec.verify: strict decoding, then plain JCA. */
  private fun jcaVerify(
    publicKey: String,
    payload: String,
    signature: String,
  ): Boolean {
    val point =
      runCatching { P256Codec.decodeBase64Url(publicKey) }.getOrNull()
        ?: return false
    val raw =
      runCatching { P256Codec.decodeBase64Url(signature) }.getOrNull()
        ?: return false
    if (point.size != P256Codec.POINT_SIZE || raw.size != P256Codec.SIGNATURE_SIZE) return false
    return try {
      val key = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(P256Codec.pointToSpki(point)))
      Signature.getInstance("SHA256withECDSA").run {
        initVerify(key)
        update(payload.toByteArray(Charsets.UTF_8))
        verify(P256Codec.p1363ToDer(raw))
      }
    } catch (_: Exception) {
      false
    }
  }

  @Test
  fun `every shared vector verifies with the expected result`() {
    val vectors = JSONObject(vectorsFile().readText(Charsets.UTF_8)).getJSONArray("vectors")
    assertTrue("expected the full vector set", vectors.length() >= 16)
    var valid = 0
    for (i in 0 until vectors.length()) {
      val v = vectors.getJSONObject(i)
      val name = v.getString("name")
      val expected = v.getBoolean("valid")
      val publicKey = v.getString("publicKey")
      val payload = v.getString("payload")
      val signature = v.getString("signature")
      assertEquals("JCA: $name", expected, jcaVerify(publicKey, payload, signature))
      assertEquals("P256Codec.verify: $name", expected, P256Codec.verify(publicKey, payload, signature))
      if (expected) valid++
    }
    assertTrue("expected valid and invalid vectors", valid in 1 until vectors.length())
  }
}
