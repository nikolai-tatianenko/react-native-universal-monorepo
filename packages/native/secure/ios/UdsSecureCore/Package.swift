// swift-tools-version: 6.0
// Core of the UdsSecure Expo Module: Keychain vault, P-256 signing keys
// (Secure Enclave with a software fallback) and the verifier, kept free of
// React Native so `swift test` runs it on macOS. The Expo pod compiles these
// same sources (see ../UdsSecure.podspec).
import PackageDescription

let package = Package(
  name: "UdsSecureCore",
  platforms: [.iOS(.v16), .macOS(.v13)],
  products: [
    .library(name: "UdsSecureCore", targets: ["UdsSecureCore"])
  ],
  targets: [
    .target(
      name: "UdsSecureCore",
      linkerSettings: [
        .linkedFramework("Security"),
        .linkedFramework("LocalAuthentication"),
      ]
    ),
    .testTarget(name: "UdsSecureCoreTests", dependencies: ["UdsSecureCore"]),
  ],
  swiftLanguageModes: [.v6]
)
