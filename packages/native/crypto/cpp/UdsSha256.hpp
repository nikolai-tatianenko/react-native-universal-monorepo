#pragma once

// Portable SHA-256 (FIPS 180-4). No React Native dependencies, so the same
// code is unit-tested on the host and linked into iOS and Android builds.

#include <array>
#include <cstdint>
#include <string>
#include <string_view>

namespace universalds {

using Sha256Digest = std::array<std::uint8_t, 32>;

/// Hash raw bytes.
Sha256Digest sha256(std::string_view bytes) noexcept;

/// Hash UTF-8 bytes and return lowercase hex.
std::string sha256Hex(std::string_view bytes);

}  // namespace universalds
