import Foundation
import UdsSecureCore
import XCTest

/// Verifies every entry of the shared vectors (packages/native/secure/test/vectors.json).
final class VectorTests: XCTestCase {
  private struct File: Decodable {
    struct Vector: Decodable {
      let name: String
      let publicKey: String
      let payload: String
      let signature: String
      let valid: Bool
    }
    let vectors: [Vector]
  }

  private static let vectorsURL = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent()  // UdsSecureCoreTests
    .deletingLastPathComponent()  // Tests
    .deletingLastPathComponent()  // UdsSecureCore
    .deletingLastPathComponent()  // ios
    .deletingLastPathComponent()  // secure
    .appendingPathComponent("test/vectors.json")

  func testEveryVector() throws {
    let file = try JSONDecoder().decode(File.self, from: Data(contentsOf: Self.vectorsURL))
    XCTAssertGreaterThanOrEqual(file.vectors.count, 16)
    XCTAssertTrue(file.vectors.contains { $0.valid })
    XCTAssertTrue(file.vectors.contains { !$0.valid })
    for vector in file.vectors {
      XCTAssertEqual(
        SignatureVerifier.verify(
          publicKey: vector.publicKey, payload: vector.payload, signature: vector.signature),
        vector.valid, vector.name)
    }
  }

  func testStrictBase64URL() {
    XCTAssertEqual(Base64URL.decode("AQID"), Data([1, 2, 3]))
    XCTAssertEqual(Base64URL.decode("_-8"), Data([0xFF, 0xEF]))
    XCTAssertEqual(Base64URL.decode(""), Data())
    XCTAssertNil(Base64URL.decode("AQ=="), "padding")
    XCTAssertNil(Base64URL.decode("+/8"), "standard alphabet")
    XCTAssertNil(Base64URL.decode("AQ I"), "whitespace")
    XCTAssertNil(Base64URL.decode("AR"), "non-zero trailing bits")
    XCTAssertNil(Base64URL.decode("A"), "impossible length")
    XCTAssertEqual(Base64URL.encode(Data([0xFF, 0xEF])), "_-8")
  }
}
