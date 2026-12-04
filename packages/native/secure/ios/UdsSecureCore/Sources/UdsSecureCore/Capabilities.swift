import CryptoKit
import Foundation
import LocalAuthentication

/// Contract biometry names (CONTRACT.md §2).
public enum Biometry: String, Sendable, CaseIterable {
  case faceId, touchId, opticId, fingerprint, face, none
}

/// Reports the biometry usable right now, without prompting.
public protocol BiometryProbe: Sendable {
  /// The enrolled sensor, or ``Biometry/none``. A locked-out sensor is still
  /// reported: it is enrolled, just temporarily refused.
  func currentBiometry() -> Biometry
  /// Throws the contract error explaining why a biometry-protected item
  /// cannot be created now: ``SecureError/biometryLockout`` when locked out,
  /// ``SecureError/biometryUnavailable`` when absent or not enrolled.
  func requireUsableBiometry() throws
}

extension BiometryProbe {
  /// Default: unusable exactly when nothing is enrolled.
  public func requireUsableBiometry() throws {
    if currentBiometry() == .none { throw SecureError.biometryUnavailable }
  }
}

/// ``BiometryProbe`` backed by `LAContext.canEvaluatePolicy` and `biometryType`.
public struct LocalAuthenticationProbe: BiometryProbe {
  public init() {}

  /// What one `canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics)` call found.
  public struct Status: Sendable, Equatable {
    /// The sensor `LAContext.biometryType` names (set even during a lockout).
    public let type: Biometry
    /// The `LAError` code when the policy cannot be evaluated, else nil.
    public let failure: LAError.Code?

    public init(type: Biometry, failure: LAError.Code?) {
      self.type = type
      self.failure = failure
    }

    /// Enrolled sensor: the type when usable or only locked out, else none.
    public var biometry: Biometry {
      failure == nil || failure == .biometryLockout ? type : .none
    }

    /// The contract error for ``failure``: lockout stays `biometry_lockout`;
    /// every other reason the policy fails means `biometry_unavailable`.
    public var error: SecureError? {
      guard let failure else { return type == .none ? .biometryUnavailable : nil }
      return failure == .biometryLockout ? .biometryLockout : .biometryUnavailable
    }
  }

  /// Evaluates the biometric policy once. Never prompts.
  public func status() -> Status {
    let context = LAContext()
    var error: NSError?
    let usable = context.canEvaluatePolicy(
      .deviceOwnerAuthenticationWithBiometrics, error: &error)
    let failure: LAError.Code? =
      usable
      ? nil
      : error.flatMap { $0.domain == LAErrorDomain ? LAError.Code(rawValue: $0.code) : nil }
        ?? .biometryNotAvailable
    return Status(type: Self.biometry(of: context), failure: failure)
  }

  public func currentBiometry() -> Biometry { status().biometry }

  public func requireUsableBiometry() throws {
    if let error = status().error { throw error }
  }

  private static func biometry(of context: LAContext) -> Biometry {
    switch context.biometryType {
    case .faceID: return .faceId
    case .touchID: return .touchId
    case .none: return .none
    default:
      if #available(iOS 17.0, macOS 14.0, *), context.biometryType == .opticID { return .opticId }
      return .none
    }
  }
}

/// What this device can do (`getCapabilities()`).
public struct SecureCapabilities: Sendable, Equatable {
  /// `"ios"` or `"macos"`.
  public let platform: String
  /// True when ``SigningKeyStore`` would create Secure Enclave keys now.
  public let hardwareBacked: Bool
  /// Enrolled biometry, or ``Biometry/none``.
  public let biometry: Biometry

  /// Whether keys can be created in a real Secure Enclave. Always false on the
  /// iOS Simulator: recent Simulators report `SecureEnclave.isAvailable` as
  /// true, but the "enclave" is emulated in software on the host Mac, so a key
  /// there is not hardware-backed (CONTRACT.md §4) and the software fallback
  /// is used instead.
  public static var secureEnclaveUsable: Bool {
    #if targetEnvironment(simulator)
      return false
    #else
      return SecureEnclave.isAvailable
    #endif
  }

  /// Reads the current capabilities. Never prompts.
  ///
  /// - Parameters:
  ///   - probe: Biometry source.
  ///   - secureEnclave: Whether the Secure Enclave is usable (false on the Simulator).
  public static func current(
    probe: any BiometryProbe = LocalAuthenticationProbe(),
    secureEnclave: Bool = secureEnclaveUsable
  ) -> SecureCapabilities {
    #if os(iOS)
      let platform = "ios"
    #else
      let platform = "macos"
    #endif
    return SecureCapabilities(
      platform: platform, hardwareBacked: secureEnclave, biometry: probe.currentBiometry())
  }
}
