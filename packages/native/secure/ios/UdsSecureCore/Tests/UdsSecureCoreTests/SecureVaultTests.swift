import UdsSecureCore
import XCTest

final class SecureVaultTests: XCTestCase {
  func testSetGetReplaceDelete() async throws {
    let vault = SecureVault(keychain: InMemoryKeychain(), probe: FixedBiometry(value: .none))
    let missing = try await vault.get("token")
    XCTAssertNil(missing)

    try await vault.set("token", value: "first")
    let first = try await vault.get("token")
    XCTAssertEqual(first, "first")

    try await vault.set("token", value: "Привет 👋 café")
    let replaced = try await vault.get("token")
    XCTAssertEqual(replaced, "Привет 👋 café")

    let deleted = try await vault.delete("token")
    XCTAssertTrue(deleted)
    let again = try await vault.delete("token")
    XCTAssertFalse(again)
    let gone = try await vault.get("token")
    XCTAssertNil(gone)
  }

  func testPlainValueIsDeviceOnlyAndNeverPrompts() async throws {
    let keychain = InMemoryKeychain()
    let vault = SecureVault(keychain: keychain, probe: FixedBiometry(value: .faceId))
    try await vault.set("plain", value: "v")
    XCTAssertEqual(
      keychain.item(service: SecureVault.service, account: "plain")?.protection, .deviceOnly)
    _ = try await vault.get("plain", prompt: "unused")
    XCTAssertTrue(keychain.protectedPrompts.isEmpty)
  }

  func testRequireBiometryProtectsItemAndPassesPrompt() async throws {
    let keychain = InMemoryKeychain()
    let vault = SecureVault(keychain: keychain, probe: FixedBiometry(value: .faceId))
    try await vault.set("pin", value: "1234", requireBiometry: true)
    XCTAssertEqual(
      keychain.item(service: SecureVault.service, account: "pin")?.protection, .biometryCurrentSet)

    let value = try await vault.get("pin", prompt: "Unlock your PIN")
    XCTAssertEqual(value, "1234")
    XCTAssertEqual(keychain.protectedPrompts, ["Unlock your PIN"])
  }

  func testReplacingCanDropProtection() async throws {
    let keychain = InMemoryKeychain()
    let vault = SecureVault(keychain: keychain, probe: FixedBiometry(value: .touchId))
    try await vault.set("k", value: "a", requireBiometry: true)
    try await vault.set("k", value: "b")
    XCTAssertEqual(
      keychain.item(service: SecureVault.service, account: "k")?.protection, .deviceOnly)
  }

  func testRequireBiometryWithoutBiometryRejectsAndStoresNothing() async throws {
    let keychain = InMemoryKeychain()
    let vault = SecureVault(keychain: keychain, probe: FixedBiometry(value: .none))
    do {
      try await vault.set("pin", value: "1234", requireBiometry: true)
      XCTFail("expected biometryUnavailable")
    } catch let error as SecureError {
      XCTAssertEqual(error, .biometryUnavailable)
    }
    XCTAssertNil(keychain.item(service: SecureVault.service, account: "pin"))
  }

  func testCanceledPromptSurfacesUserCanceled() async throws {
    let keychain = InMemoryKeychain()
    let vault = SecureVault(keychain: keychain, probe: FixedBiometry(value: .faceId))
    try await vault.set("pin", value: "1234", requireBiometry: true)
    keychain.failNextProtectedCopy(with: .from(status: errSecUserCanceled))
    do {
      _ = try await vault.get("pin", prompt: "Unlock")
      XCTFail("expected userCanceled")
    } catch let error as SecureError {
      XCTAssertEqual(error.code, "user_canceled")
    }
  }

  func testKeychainUpdateKeepsProtection() throws {
    let keychain = InMemoryKeychain()
    try keychain.add(
      service: "s", account: "a", data: Data("x".utf8), protection: .biometryCurrentSet)
    try keychain.update(service: "s", account: "a", data: Data("y".utf8))
    XCTAssertEqual(
      keychain.item(service: "s", account: "a"),
      InMemoryKeychain.Item(data: Data("y".utf8), protection: .biometryCurrentSet))
    XCTAssertThrowsError(try keychain.update(service: "s", account: "missing", data: Data())) {
      XCTAssertEqual($0 as? SecureError, .notFound)
    }
  }

  func testLockoutRejectsBiometryLockoutAndStoresNothing() async throws {
    let vault = SecureVault(keychain: InMemoryKeychain(), probe: LockedOutBiometry())
    do {
      try await vault.set("bio", value: "v", requireBiometry: true)
      XCTFail("expected biometryLockout")
    } catch let error as SecureError {
      XCTAssertEqual(error, .biometryLockout)
    }
    let value = try await vault.get("bio")
    XCTAssertNil(value)
  }
}
