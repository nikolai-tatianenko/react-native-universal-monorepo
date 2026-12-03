import Foundation
import LocalAuthentication
import Security

/// Contract error (CONTRACT.md §3). `code` is the string the JS facade expects.
public enum SecureError: Error, Equatable, Sendable, CustomStringConvertible {
  case notFound
  case userCanceled
  case biometryUnavailable
  case biometryLockout
  case authFailed
  case keyExists
  case unsupported
  /// Anything unmapped; `detail` is a diagnostic, never secret material.
  case `internal`(String)

  /// Contract code, e.g. `"not_found"`.
  public var code: String {
    switch self {
    case .notFound: "not_found"
    case .userCanceled: "user_canceled"
    case .biometryUnavailable: "biometry_unavailable"
    case .biometryLockout: "biometry_lockout"
    case .authFailed: "auth_failed"
    case .keyExists: "key_exists"
    case .unsupported: "unsupported"
    case .internal: "internal"
    }
  }

  public var description: String {
    switch self {
    case .notFound: "No item with that name."
    case .userCanceled: "The user canceled authentication."
    case .biometryUnavailable: "Biometry is not available, not enrolled, or its enrolment changed."
    case .biometryLockout: "Biometry is locked out after too many failed attempts."
    case .authFailed: "Authentication failed."
    case .keyExists: "A key with that alias already exists."
    case .unsupported: "This device cannot perform the operation."
    case .internal(let detail): detail
    }
  }

  /// Maps a Keychain / Security.framework status onto a contract error.
  ///
  /// - Parameter status: An `OSStatus` other than `errSecSuccess`.
  public static func from(status: OSStatus) -> SecureError {
    switch status {
    case errSecItemNotFound: .notFound
    case errSecDuplicateItem: .keyExists
    case errSecUserCanceled: .userCanceled
    case errSecAuthFailed: .authFailed
    case errSecUnimplemented: .unsupported
    default: .internal("OSStatus \(status)")
    }
  }

  /// Maps a LocalAuthentication error code onto a contract error.
  ///
  /// - Parameter code: The `LAError.Code` LocalAuthentication reported.
  public static func from(laCode code: LAError.Code) -> SecureError {
    switch code {
    case .userCancel, .appCancel, .systemCancel, .userFallback: .userCanceled
    case .biometryNotAvailable, .biometryNotEnrolled, .passcodeNotSet: .biometryUnavailable
    case .biometryLockout: .biometryLockout
    case .authenticationFailed: .authFailed
    default: .internal("LAError \(code.rawValue)")
    }
  }

  /// Maps any error thrown by Security, LocalAuthentication or CryptoKit,
  /// following `NSUnderlyingErrorKey` so a wrapped LAError keeps its meaning.
  ///
  /// - Parameter error: The thrown error.
  public static func from(_ error: any Error) -> SecureError {
    if let secure = error as? SecureError { return secure }
    let ns = error as NSError
    if ns.domain == LAErrorDomain, let code = LAError.Code(rawValue: ns.code) {
      return from(laCode: code)
    }
    if let underlying = ns.userInfo[NSUnderlyingErrorKey] as? NSError {
      let mapped = from(underlying)
      if mapped.code != "internal" { return mapped }
    }
    if ns.domain == NSOSStatusErrorDomain { return from(status: OSStatus(ns.code)) }
    return .internal("\(ns.domain) \(ns.code)")
  }
}
