import Foundation

/// Small UTF-8 secrets in the Keychain, optionally behind biometry
/// (`vault.set` / `vault.get` / `vault.delete`).
public actor SecureVault {
  /// Keychain service of vault items; key aliases use a separate namespace.
  public static let service = "dev.universalds.secure.vault"

  private let keychain: any KeychainClient
  private let probe: any BiometryProbe

  /// - Parameters:
  ///   - keychain: Storage; ``SystemKeychain`` in the app.
  ///   - probe: Biometry source, checked before storing a protected value.
  public init(
    keychain: any KeychainClient = SystemKeychain(),
    probe: any BiometryProbe = LocalAuthenticationProbe()
  ) {
    self.keychain = keychain
    self.probe = probe
  }

  /// Stores or replaces `value`. With `requireBiometry`, every later
  /// ``get(_:prompt:)`` prompts; rejects ``SecureError/biometryUnavailable``
  /// rather than storing an unprotected item when none is enrolled.
  public func set(_ key: String, value: String, requireBiometry: Bool = false) throws {
    if requireBiometry, probe.currentBiometry() == .none { throw SecureError.biometryUnavailable }
    // Delete + add (not update) so the protection can change; delete never prompts.
    _ = try keychain.delete(service: Self.service, account: key)
    try keychain.add(
      service: Self.service, account: key, data: Data(value.utf8),
      protection: requireBiometry ? .biometryCurrentSet : .deviceOnly)
  }

  /// Reads a value, or nil when `key` is not stored. `prompt` is the reason
  /// shown in the biometric sheet when the value is protected.
  public func get(_ key: String, prompt: String? = nil) throws -> String? {
    guard let data = try keychain.copy(service: Self.service, account: key, prompt: prompt) else {
      return nil
    }
    guard let value = String(data: data, encoding: .utf8) else {
      throw SecureError.internal("Vault item is not UTF-8")
    }
    return value
  }

  /// Deletes a value; false when there was none.
  public func delete(_ key: String) throws -> Bool {
    try keychain.delete(service: Self.service, account: key)
  }
}
