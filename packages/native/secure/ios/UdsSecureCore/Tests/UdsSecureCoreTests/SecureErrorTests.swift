import LocalAuthentication
import UdsSecureCore
import XCTest

final class SecureErrorTests: XCTestCase {
  func testStatusTable() {
    let table: [(OSStatus, String)] = [
      (errSecItemNotFound, "not_found"),
      (errSecDuplicateItem, "key_exists"),
      (errSecUserCanceled, "user_canceled"),
      (errSecAuthFailed, "auth_failed"),
      (errSecUnimplemented, "unsupported"),
      (errSecParam, "internal"),
      (errSecInteractionNotAllowed, "internal"),
    ]
    for (status, code) in table {
      XCTAssertEqual(SecureError.from(status: status).code, code, "OSStatus \(status)")
    }
  }

  func testLocalAuthenticationTable() {
    let table: [(LAError.Code, String)] = [
      (.userCancel, "user_canceled"),
      (.appCancel, "user_canceled"),
      (.systemCancel, "user_canceled"),
      (.userFallback, "user_canceled"),
      (.biometryNotAvailable, "biometry_unavailable"),
      (.biometryNotEnrolled, "biometry_unavailable"),
      (.passcodeNotSet, "biometry_unavailable"),
      (.biometryLockout, "biometry_lockout"),
      (.authenticationFailed, "auth_failed"),
      (.invalidContext, "internal"),
    ]
    for (code, expected) in table {
      XCTAssertEqual(SecureError.from(laCode: code).code, expected, "LAError \(code.rawValue)")
      XCTAssertEqual(
        SecureError.from(LAError(code)).code, expected, "thrown LAError \(code.rawValue)")
    }
  }

  func testWrappedErrors() {
    let osStatus = NSError(domain: NSOSStatusErrorDomain, code: Int(errSecDuplicateItem))
    XCTAssertEqual(SecureError.from(osStatus), .keyExists)

    let la = NSError(domain: LAErrorDomain, code: LAError.Code.biometryLockout.rawValue)
    let wrapped = NSError(domain: "CryptoTokenKit", code: -9, userInfo: [NSUnderlyingErrorKey: la])
    XCTAssertEqual(SecureError.from(wrapped), .biometryLockout)

    XCTAssertEqual(SecureError.from(SecureError.keyExists), .keyExists)
    XCTAssertEqual(SecureError.from(NSError(domain: "x", code: 1)).code, "internal")
  }

  func testEveryContractCodeIsReachable() {
    let codes: Set<String> = [
      SecureError.notFound, .userCanceled, .biometryUnavailable, .biometryLockout, .authFailed,
      .keyExists, .unsupported, .internal("x"),
    ].reduce(into: []) { $0.insert($1.code) }
    XCTAssertEqual(
      codes,
      [
        "not_found", "user_canceled", "biometry_unavailable", "biometry_lockout", "auth_failed",
        "key_exists", "unsupported", "internal",
      ])
  }
}
