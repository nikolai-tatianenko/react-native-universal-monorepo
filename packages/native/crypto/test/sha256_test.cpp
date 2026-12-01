// Host-side unit test for the shared C++ core. Uses the same known-answer
// vectors as the TypeScript, WebCrypto and Rust implementations.
#include <cstdio>
#include <string>
#include <utility>
#include <vector>

#include "../cpp/UdsSha256.hpp"

int main() {
  const std::vector<std::pair<std::string, std::string>> vectors = {
      {"", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"},
      {"abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"},
      {"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
       "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"},
      {std::string(1000, 'a'), "41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3"},
      {"h\xC3\xA9llo w\xC3\xB6rld \xF0\x9F\x91\x8B",
       "395591396b4fe97051476ba48689cd98b5cd16e0fe66892f7f92173b9bd50c27"},
      // Block-boundary lengths: 55, 56, 63, 64, 65 bytes.
      {std::string(55, 'x'), "d5e285683cd4efc02d021a5c62014694958901005d6f71e89e0989fac77e4072"},
      {std::string(56, 'x'), "04c26261370ee7541549d16dee320c723e3fd14671e66a099afe0a377c16888e"},
      {std::string(63, 'x'), "75220b47218278e656f2013bb8f0c455a25eaf01e86c64924e9d48d89776d6f2"},
      {std::string(64, 'x'), "7ce100971f64e7001e8fe5a51973ecdfe1ced42befe7ee8d5fd6219506b5393c"},
      {std::string(65, 'x'), "9537c5fdf120482f7d58d25e9ed583f52c02b4e304ea814db1633ad565aed7e9"},
  };

  int failures = 0;
  for (const auto& [input, expected] : vectors) {
    const auto actual = universalds::sha256Hex(input);
    const bool ok = actual == expected;
    std::printf("%s len=%zu %s\n", ok ? "ok  " : "FAIL", input.size(), actual.c_str());
    if (!ok) ++failures;
  }
  return failures == 0 ? 0 : 1;
}
