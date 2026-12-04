import CryptoKit
import Foundation
import LocalAuthentication
import Security

/// A freshly created key: what `createSigningKey` returns before encoding.
public struct CreatedSigningKey: Sendable, Equatable {
  /// X9.62 uncompressed point, 65 bytes (`0x04 || X || Y`).
  public let publicKey: Data
  /// True only when the private key lives in the Secure Enclave.
  public let hardwareBacked: Bool
}

/// Device-bound ECDSA P-256 signing keys.
///
/// With a Secure Enclave the private key is a CryptoKit
/// `SecureEnclave.P256.Signing.PrivateKey`; only its opaque, device-bound
/// `dataRepresentation` is persisted. Without one (the iOS Simulator) it is a
/// software `P256.Signing.PrivateKey` kept in the Keychain and reported as
/// `hardwareBacked: false` (CONTRACT.md §4).
///
/// Each alias has two Keychain items: the private record (biometry-protected
/// for software keys created with `requireBiometry`) and the public record,
/// which is never protected so ``publicKey(_:)`` never prompts.
public actor SigningKeyStore {
  /// Keychain service of private-key records.
  public static let privateService = "dev.universalds.secure.key"
  /// Keychain service of public-key records.
  public static let publicService = "dev.universalds.secure.pub"

  private enum Kind: UInt8 {
    case software = 0
    case secureEnclave = 1
  }

  /// Set in the first byte of the public record when the key was created
  /// with `requireBiometry`, so a private record the Keychain stopped
  /// returning after an enrolment change reads as `biometry_unavailable`.
  private static let biometryFlag: UInt8 = 0x80

  private let keychain: any KeychainClient
  private let probe: any BiometryProbe
  private let useSecureEnclave: Bool

  /// - Parameters:
  ///   - keychain: Storage; ``SystemKeychain`` in the app.
  ///   - probe: Biometry source, checked before creating a protected key.
  ///   - useSecureEnclave: Create Secure Enclave keys; defaults to ``SecureCapabilities/secureEnclaveUsable``.
  public init(
    keychain: any KeychainClient = SystemKeychain(),
    probe: any BiometryProbe = LocalAuthenticationProbe(),
    useSecureEnclave: Bool = SecureCapabilities.secureEnclaveUsable
  ) {
    self.keychain = keychain
    self.probe = probe
    self.useSecureEnclave = useSecureEnclave
  }

  /// Creates a key. When `requireBiometry` cannot be honoured it throws
  /// ``SecureError/biometryUnavailable`` (or ``SecureError/biometryLockout``)
  /// first; then ``SecureError/keyExists`` if `alias` exists.
  public func create(_ alias: String, requireBiometry: Bool = false) throws -> CreatedSigningKey {
    if requireBiometry { try probe.requireUsableBiometry() }
    if try keychain.copy(service: Self.publicService, account: alias, prompt: nil) != nil {
      throw SecureError.keyExists
    }

    let kind: Kind
    let secret: Data
    let point: Data
    let protection: KeychainProtection
    do {
      if useSecureEnclave {
        var flags: SecAccessControlCreateFlags = [.privateKeyUsage]
        if requireBiometry { flags.insert(.biometryCurrentSet) }
        var error: Unmanaged<CFError>?
        guard
          let access = SecAccessControlCreateWithFlags(
            nil, kSecAttrAccessibleWhenUnlockedThisDeviceOnly, flags, &error)
        else {
          throw SecureError.from(
            error?.takeRetainedValue() ?? SecureError.internal("SecAccessControl"))
        }
        let key = try SecureEnclave.P256.Signing.PrivateKey(accessControl: access)
        (kind, secret, point) = (
          .secureEnclave, key.dataRepresentation, key.publicKey.x963Representation
        )
        // The blob is useless outside this Secure Enclave, which enforces biometry itself.
        protection = .deviceOnly
      } else {
        let key = P256.Signing.PrivateKey()
        (kind, secret, point) = (.software, key.rawRepresentation, key.publicKey.x963Representation)
        protection = requireBiometry ? .biometryCurrentSet : .deviceOnly
      }
    } catch {
      throw SecureError.from(error)
    }

    // The public record goes first: a concurrent duplicate fails here with keyExists.
    try keychain.add(
      service: Self.publicService, account: alias,
      data: Data([kind.rawValue | (requireBiometry ? Self.biometryFlag : 0)]) + point,
      protection: .deviceOnly)
    do {
      try keychain.add(
        service: Self.privateService, account: alias, data: Data([kind.rawValue]) + secret,
        protection: protection)
    } catch {
      _ = try? keychain.delete(service: Self.publicService, account: alias)
      throw error
    }
    return CreatedSigningKey(publicKey: point, hardwareBacked: kind == .secureEnclave)
  }

  /// The 65-byte public point, or nil when `alias` does not exist. Never prompts.
  public func publicKey(_ alias: String) throws -> Data? {
    guard let record = try keychain.copy(service: Self.publicService, account: alias, prompt: nil)
    else { return nil }
    guard record.count == 66 else { throw SecureError.internal("Corrupt public key record") }
    return record.dropFirst()
  }

  /// Signs the UTF-8 bytes of `payload` (SHA-256, ECDSA P-256) and returns the
  /// raw IEEE P1363 signature `r || s` (64 bytes). `prompt` is the biometric
  /// reason. Throws ``SecureError/notFound`` when `alias` does not exist and
  /// ``SecureError/biometryUnavailable`` when a biometry-bound key was
  /// invalidated by an enrolment change (CONTRACT.md §3).
  public func sign(_ alias: String, payload: String, prompt: String? = nil) throws -> Data {
    guard
      let record = try keychain.copy(service: Self.privateService, account: alias, prompt: prompt),
      let first = record.first, let kind = Kind(rawValue: first)
    else {
      if let header = try keychain.copy(service: Self.publicService, account: alias, prompt: nil)?
        .first
      {
        // `.biometryCurrentSet` items vanish once the enrolled set changes.
        if header & Self.biometryFlag != 0 { throw SecureError.biometryUnavailable }
        throw SecureError.internal("Corrupt private key record")
      }
      throw SecureError.notFound
    }
    let secret = record.dropFirst()
    let message = Data(payload.utf8)
    do {
      switch kind {
      case .secureEnclave:
        let context = LAContext()
        if let prompt { context.localizedReason = prompt }
        let key = try SecureEnclave.P256.Signing.PrivateKey(
          dataRepresentation: secret, authenticationContext: context)
        return try key.signature(for: message).rawRepresentation
      case .software:
        let key = try P256.Signing.PrivateKey(rawRepresentation: secret)
        return try key.signature(for: message).rawRepresentation
      }
    } catch {
      throw SecureError.from(error)
    }
  }

  /// Deletes both records; false when there was no key. Never prompts.
  public func delete(_ alias: String) throws -> Bool {
    let privateDeleted = try keychain.delete(service: Self.privateService, account: alias)
    let publicDeleted = try keychain.delete(service: Self.publicService, account: alias)
    return privateDeleted || publicDeleted
  }
}
