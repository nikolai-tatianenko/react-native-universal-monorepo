import CryptoKit
import ExpoModulesCore

/// Expo Module `UdsSecure`: device-bound P-256 signing keys (Secure Enclave,
/// software fallback on the Simulator) and a Keychain vault, over the native
/// wire protocol of CONTRACT.md §6. The logic lives in UdsSecureCore (compiled
/// into this pod, tested with `swift test`); this file only adapts types.
///
/// Wire formats: public keys are standard base64 of the 65-byte X9.62 point,
/// signatures standard base64 of DER; `src/index.ts` converts both to the
/// contract's base64url P1363. Rejections carry the contract code as `code`.
public class UdsSecureModule: Module {
  private let vault = SecureVault()
  private let keys = SigningKeyStore()

  public func definition() -> ModuleDefinition {
    // Capture the actors (Sendable), not the module, in the @Sendable closures.
    let vault = self.vault
    let keys = self.keys

    Name("UdsSecure")

    AsyncFunction("getCapabilities") { () -> [String: Any] in
      let caps = SecureCapabilities.current()
      return [
        "platform": caps.platform,
        "hardwareBacked": caps.hardwareBacked,
        "biometry": caps.biometry.rawValue,
      ]
    }

    AsyncFunction("createSigningKey") { (alias: String, requireBiometry: Bool) -> [String: Any] in
      let key = try await Self.bridge {
        try await keys.create(alias, requireBiometry: requireBiometry)
      }
      return [
        "publicKey": key.publicKey.base64EncodedString(), "hardwareBacked": key.hardwareBacked,
      ]
    }

    AsyncFunction("getPublicKey") { (alias: String) -> String? in
      try await Self.bridge { try await keys.publicKey(alias) }?.base64EncodedString()
    }

    AsyncFunction("sign") { (alias: String, payload: String, prompt: String?) -> String in
      try await Self.bridge {
        let raw = try await keys.sign(alias, payload: payload, prompt: prompt)
        return try P256.Signing.ECDSASignature(rawRepresentation: raw).derRepresentation
          .base64EncodedString()
      }
    }

    AsyncFunction("deleteKey") { (alias: String) -> Bool in
      try await Self.bridge { try await keys.delete(alias) }
    }

    AsyncFunction("vaultSet") { (key: String, value: String, requireBiometry: Bool) in
      try await Self.bridge {
        try await vault.set(key, value: value, requireBiometry: requireBiometry)
      }
    }

    AsyncFunction("vaultGet") { (key: String, prompt: String?) -> String? in
      try await Self.bridge { try await vault.get(key, prompt: prompt) }
    }

    AsyncFunction("vaultDelete") { (key: String) -> Bool in
      try await Self.bridge { try await vault.delete(key) }
    }
  }

  /// Runs `body`, rethrowing any failure as an Exception whose `code` is the
  /// contract code (`not_found`, `user_canceled`, …), as `toSecureError` reads it.
  private static func bridge<T>(_ body: () async throws -> T) async throws -> T {
    do {
      return try await body()
    } catch {
      let secure = SecureError.from(error)
      throw Exception(name: "SecureError", description: secure.description, code: secure.code)
    }
  }
}
