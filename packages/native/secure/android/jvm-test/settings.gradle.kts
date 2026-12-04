// Standalone JVM harness for the pure Kotlin parts of the UdsSecure Android
// module (P256Codec, SecureCode): runs the JUnit tests without a device, an
// Android SDK or an Expo prebuild.
//
//   packages/native/secure/android/jvm-test/gradlew -p packages/native/secure/android/jvm-test test
rootProject.name = "uds-secure-jvm-test"

dependencyResolutionManagement {
  repositories { mavenCentral() }
}
