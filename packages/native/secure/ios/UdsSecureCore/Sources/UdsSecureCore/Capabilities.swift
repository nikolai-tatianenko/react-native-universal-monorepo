import CryptoKit
import Foundation
import LocalAuthentication

/// Contract biometry names (CONTRACT.md §2).
public enum Biometry: String, Sendable, CaseIterable {
  case faceId, touchId, opticId, fingerprint, face, none
}

/// Reports the biometry usable right now, without prompting.
public protocol BiometryProbe: Sendable {
  /// The enrolled sensor usable now, or ``Biometry/none``.
  func currentBiometry() -> Biometry
}

/// ``BiometryProbe`` backed by `LAContext.biometryType`.
public struct LocalAuthenticationProbe: BiometryProbe {
  public init() {}

  public func currentBiometry() -> Biometry {
    let context = LAContext()
    var error: NSError?
    guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) else {
      return .none
    }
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
