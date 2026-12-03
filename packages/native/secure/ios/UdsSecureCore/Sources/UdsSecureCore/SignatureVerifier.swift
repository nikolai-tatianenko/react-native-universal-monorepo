import CryptoKit
import Foundation

/// Native counterpart of `src/verify.ts`: same inputs, same answers.
public enum SignatureVerifier {
  /// Verifies contract-encoded values. Returns false for wrong or malformed
  /// input (bad base64url, wrong lengths, point not on the curve); never throws.
  ///
  /// - Parameters:
  ///   - publicKey: base64url X9.62 uncompressed point (65 bytes).
  ///   - payload: The signed string; its UTF-8 bytes are verified, unnormalized.
  ///   - signature: base64url raw `r || s` (64 bytes).
  public static func verify(publicKey: String, payload: String, signature: String) -> Bool {
    guard let point = Base64URL.decode(publicKey), let raw = Base64URL.decode(signature) else {
      return false
    }
    return verify(point: point, payload: Data(payload.utf8), raw: raw)
  }

  /// Byte-level verify: `point` must be the 65-byte uncompressed point and
  /// `raw` the 64-byte P1363 signature.
  public static func verify(point: Data, payload: Data, raw: Data) -> Bool {
    guard point.count == 65, point.first == 0x04, raw.count == 64,
      let key = try? P256.Signing.PublicKey(x963Representation: point),
      let signature = try? P256.Signing.ECDSASignature(rawRepresentation: raw)
    else { return false }
    return key.isValidSignature(signature, for: payload)
  }
}
