import Foundation
import LocalAuthentication
import Security

/// How a Keychain item is protected.
public enum KeychainProtection: Sendable, Equatable {
  /// `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`: never synced or migrated.
  case deviceOnly
  /// `deviceOnly` plus `SecAccessControl(.biometryCurrentSet)`: every read
  /// prompts, and an enrolment change makes the item unreadable.
  case biometryCurrentSet
}

/// The four Keychain operations the vault and key store need, over generic
/// password items addressed by service + account. The real implementation is
/// ``SystemKeychain``; tests use an in-memory fake.
public protocol KeychainClient: Sendable {
  /// Adds an item. Throws ``SecureError/keyExists`` when it already exists.
  func add(service: String, account: String, data: Data, protection: KeychainProtection) throws
  /// Reads an item, or nil when there is none. `prompt` is the biometric
  /// reason shown if the item is protected.
  func copy(service: String, account: String, prompt: String?) throws -> Data?
  /// Replaces the data of an existing item (keeps its protection).
  func update(service: String, account: String, data: Data) throws
  /// Deletes an item. Returns false when there was none. Never prompts.
  func delete(service: String, account: String) throws -> Bool
}

/// ``KeychainClient`` over `SecItem*`, using the data-protection keychain.
public struct SystemKeychain: KeychainClient {
  public init() {}

  private func base(_ service: String, _ account: String) -> [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account,
      kSecUseDataProtectionKeychain as String: true,
    ]
  }

  public func add(service: String, account: String, data: Data, protection: KeychainProtection)
    throws
  {
    var query = base(service, account)
    query[kSecValueData as String] = data
    switch protection {
    case .deviceOnly:
      query[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
    case .biometryCurrentSet:
      var error: Unmanaged<CFError>?
      guard
        let access = SecAccessControlCreateWithFlags(
          nil, kSecAttrAccessibleWhenUnlockedThisDeviceOnly, .biometryCurrentSet, &error)
      else {
        throw SecureError.from(
          error?.takeRetainedValue() ?? SecureError.internal("SecAccessControl"))
      }
      query[kSecAttrAccessControl as String] = access
    }
    let status = SecItemAdd(query as CFDictionary, nil)
    guard status == errSecSuccess else { throw SecureError.from(status: status) }
  }

  public func copy(service: String, account: String, prompt: String?) throws -> Data? {
    var query = base(service, account)
    query[kSecReturnData as String] = true
    query[kSecMatchLimit as String] = kSecMatchLimitOne
    if let prompt {
      let context = LAContext()
      context.localizedReason = prompt
      query[kSecUseAuthenticationContext as String] = context
    }
    var result: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &result)
    if status == errSecItemNotFound { return nil }
    guard status == errSecSuccess else { throw SecureError.from(status: status) }
    guard let data = result as? Data else {
      throw SecureError.internal("Keychain returned no data")
    }
    return data
  }

  public func update(service: String, account: String, data: Data) throws {
    let status = SecItemUpdate(
      base(service, account) as CFDictionary, [kSecValueData as String: data] as CFDictionary)
    guard status == errSecSuccess else { throw SecureError.from(status: status) }
  }

  public func delete(service: String, account: String) throws -> Bool {
    let status = SecItemDelete(base(service, account) as CFDictionary)
    if status == errSecItemNotFound { return false }
    guard status == errSecSuccess else { throw SecureError.from(status: status) }
    return true
  }
}
