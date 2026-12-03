import Foundation

/// base64url without padding (RFC 4648 §5), the contract's text encoding.
public enum Base64URL {
  /// Encodes bytes as unpadded base64url.
  ///
  /// - Parameter data: Bytes to encode.
  public static func encode(_ data: Data) -> String {
    data.base64EncodedString()
      .replacingOccurrences(of: "+", with: "-")
      .replacingOccurrences(of: "/", with: "_")
      .replacingOccurrences(of: "=", with: "")
  }

  /// Strictly decodes unpadded base64url: padding, `+`, `/`, whitespace and
  /// non-canonical trailing bits all return nil, as the contract requires.
  ///
  /// - Parameter text: Contract-encoded string.
  public static func decode(_ text: String) -> Data? {
    let allowed = Set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_")
    guard text.count % 4 != 1, text.allSatisfy({ allowed.contains($0) }) else { return nil }
    var standard = text.replacingOccurrences(of: "-", with: "+").replacingOccurrences(
      of: "_", with: "/")
    standard += String(repeating: "=", count: (4 - standard.count % 4) % 4)
    guard let data = Data(base64Encoded: standard) else { return nil }
    // Re-encoding rejects non-zero trailing bits, which Foundation tolerates.
    return encode(data) == text ? data : nil
  }
}
