import CryptoKit
import UdsSecureCore
import XCTest

final class SigningKeyStoreTests: XCTestCase {
  private func softwareStore(
    _ keychain: InMemoryKeychain = InMemoryKeychain(), biometry: Biometry = .none
  ) -> SigningKeyStore {
    SigningKeyStore(
      keychain: keychain, probe: FixedBiometry(value: biometry), useSecureEnclave: false)
  }

  func testCreateReportsSoftwareKeyHonestly() async throws {
    let store = softwareStore()
    let key = try await store.create("device")
    XCTAssertFalse(key.hardwareBacked)
    XCTAssertEqual(key.publicKey.count, 65)
    XCTAssertEqual(key.publicKey.first, 0x04)
    XCTAssertEqual(Base64URL.encode(key.publicKey).count, 87)
    let stored = try await store.publicKey("device")
    XCTAssertEqual(stored, key.publicKey)
  }

  func testSignVerifyRoundTrip() async throws {
    let store = softwareStore()
    let key = try await store.create("device")
    let publicKey = Base64URL.encode(key.publicKey)
    for payload in ["universal-ds: hello", "", "Привет, 世界 👋 — café", #"{"n":1}"#] {
      let raw = try await store.sign("device", payload: payload)
      XCTAssertEqual(raw.count, 64, "P1363 r||s")
      let signature = Base64URL.encode(raw)
      XCTAssertEqual(signature.count, 86)
      XCTAssertFalse(signature.contains("="))
      XCTAssertTrue(
        SignatureVerifier.verify(publicKey: publicKey, payload: payload, signature: signature))
      XCTAssertFalse(
        SignatureVerifier.verify(publicKey: publicKey, payload: payload + "!", signature: signature)
      )
      // Independent check with CryptoKit's own verifier.
      let cryptoKitKey = try P256.Signing.PublicKey(x963Representation: key.publicKey)
      XCTAssertTrue(
        cryptoKitKey.isValidSignature(
          try P256.Signing.ECDSASignature(rawRepresentation: raw), for: Data(payload.utf8)))
    }
  }

  func testDuplicateAliasIsKeyExistsAndKeepsOriginal() async throws {
    let store = softwareStore()
    let first = try await store.create("device")
    do {
      _ = try await store.create("device")
      XCTFail("expected keyExists")
    } catch let error as SecureError {
      XCTAssertEqual(error, .keyExists)
    }
    let stored = try await store.publicKey("device")
    XCTAssertEqual(stored, first.publicKey)
  }

  func testMissingAlias() async throws {
    let store = softwareStore()
    let publicKey = try await store.publicKey("nope")
    XCTAssertNil(publicKey)
    do {
      _ = try await store.sign("nope", payload: "x")
      XCTFail("expected notFound")
    } catch let error as SecureError {
      XCTAssertEqual(error.code, "not_found")
    }
    let deleted = try await store.delete("nope")
    XCTAssertFalse(deleted)
  }

  func testDeleteRemovesBothRecords() async throws {
    let keychain = InMemoryKeychain()
    let store = softwareStore(keychain)
    _ = try await store.create("device")
    let deleted = try await store.delete("device")
    XCTAssertTrue(deleted)
    XCTAssertNil(keychain.item(service: SigningKeyStore.privateService, account: "device"))
    XCTAssertNil(keychain.item(service: SigningKeyStore.publicService, account: "device"))
    let again = try await store.delete("device")
    XCTAssertFalse(again)
    // The alias can be reused after deletion.
    _ = try await store.create("device")
  }

  func testBiometricSoftwareKeyPromptsOnSignOnly() async throws {
    let keychain = InMemoryKeychain()
    let store = softwareStore(keychain, biometry: .faceId)
    let key = try await store.create("bio", requireBiometry: true)
    XCTAssertEqual(
      keychain.item(service: SigningKeyStore.privateService, account: "bio")?.protection,
      .biometryCurrentSet)
    XCTAssertEqual(
      keychain.item(service: SigningKeyStore.publicService, account: "bio")?.protection, .deviceOnly
    )

    _ = try await store.publicKey("bio")
    XCTAssertTrue(keychain.protectedPrompts.isEmpty, "getPublicKey never prompts")

    let raw = try await store.sign("bio", payload: "pay", prompt: "Confirm payment")
    XCTAssertEqual(keychain.protectedPrompts, ["Confirm payment"])
    XCTAssertTrue(
      SignatureVerifier.verify(point: key.publicKey, payload: Data("pay".utf8), raw: raw))

    keychain.failNextProtectedCopy(with: .from(laCode: .biometryLockout))
    do {
      _ = try await store.sign("bio", payload: "pay")
      XCTFail("expected lockout")
    } catch let error as SecureError {
      XCTAssertEqual(error, .biometryLockout)
    }
  }

  func testRequireBiometryWithoutBiometryCreatesNothing() async throws {
    let keychain = InMemoryKeychain()
    let store = softwareStore(keychain, biometry: .none)
    do {
      _ = try await store.create("bio", requireBiometry: true)
      XCTFail("expected biometryUnavailable")
    } catch let error as SecureError {
      XCTAssertEqual(error, .biometryUnavailable)
    }
    let publicKey = try await store.publicKey("bio")
    XCTAssertNil(publicKey)
  }

  /// Runs only where this test process can reach a Secure Enclave.
  func testSecureEnclaveKeyIsHardwareBacked() async throws {
    try XCTSkipUnless(SecureEnclave.isAvailable, "No Secure Enclave on this machine")
    let store = SigningKeyStore(
      keychain: InMemoryKeychain(), probe: FixedBiometry(value: .none), useSecureEnclave: true)
    let key = try await store.create("enclave")
    XCTAssertTrue(key.hardwareBacked)
    let raw = try await store.sign("enclave", payload: "hardware")
    XCTAssertTrue(
      SignatureVerifier.verify(point: key.publicKey, payload: Data("hardware".utf8), raw: raw))
  }

  func testCapabilitiesReflectInputs() {
    let caps = SecureCapabilities.current(
      probe: FixedBiometry(value: .touchId), secureEnclave: false)
    XCTAssertEqual(caps.biometry, .touchId)
    XCTAssertFalse(caps.hardwareBacked)
    XCTAssertFalse(caps.platform.isEmpty)
  }
}
