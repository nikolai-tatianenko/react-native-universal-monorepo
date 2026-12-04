import Foundation
import UdsSecureCore

/// In-memory ``KeychainClient`` with the same semantics as `SystemKeychain`:
/// duplicate adds fail, missing items read as nil, deletes report existence.
/// Records the protection and prompt of each call so tests can assert them.
final class InMemoryKeychain: KeychainClient, @unchecked Sendable {
  struct Item: Equatable {
    var data: Data
    var protection: KeychainProtection
  }

  private let lock = NSLock()
  private var items: [String: Item] = [:]
  private var prompts: [String?] = []
  private var copyFailure: SecureError?

  private func id(_ service: String, _ account: String) -> String { "\(service)\u{0}\(account)" }

  /// The stored item, for assertions.
  func item(service: String, account: String) -> Item? {
    lock.withLock { items[id(service, account)] }
  }

  /// Prompts passed to `copy` for protected items, in order.
  var protectedPrompts: [String?] { lock.withLock { prompts } }

  /// Makes the next read of a protected item fail, as a canceled or failed
  /// biometric sheet would.
  func failNextProtectedCopy(with error: SecureError) {
    lock.withLock { copyFailure = error }
  }

  /// Drops every `.biometryCurrentSet` item, as the Keychain does once the
  /// enrolled biometric set changes.
  func invalidateBiometryItems() {
    lock.withLock { items = items.filter { $0.value.protection != .biometryCurrentSet } }
  }

  func add(service: String, account: String, data: Data, protection: KeychainProtection) throws {
    try lock.withLock {
      let key = id(service, account)
      guard items[key] == nil else { throw SecureError.from(status: errSecDuplicateItem) }
      items[key] = Item(data: data, protection: protection)
    }
  }

  func copy(service: String, account: String, prompt: String?) throws -> Data? {
    try lock.withLock {
      guard let item = items[id(service, account)] else { return nil }
      if item.protection == .biometryCurrentSet {
        prompts.append(prompt)
        if let failure = copyFailure {
          copyFailure = nil
          throw failure
        }
      }
      return item.data
    }
  }

  func update(service: String, account: String, data: Data) throws {
    try lock.withLock {
      let key = id(service, account)
      guard items[key] != nil else { throw SecureError.from(status: errSecItemNotFound) }
      items[key]?.data = data
    }
  }

  func delete(service: String, account: String) throws -> Bool {
    lock.withLock { items.removeValue(forKey: id(service, account)) != nil }
  }
}

/// ``BiometryProbe`` returning a fixed answer.
struct FixedBiometry: BiometryProbe {
  let value: Biometry
  func currentBiometry() -> Biometry { value }
}

/// ``BiometryProbe`` for an enrolled sensor locked out after failed attempts.
struct LockedOutBiometry: BiometryProbe {
  func currentBiometry() -> Biometry { .faceId }
  func requireUsableBiometry() throws { throw SecureError.biometryLockout }
}
