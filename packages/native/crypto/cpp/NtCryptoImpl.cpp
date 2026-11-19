#include "NtCryptoImpl.h"

#include <utility>

#include "NtSha256.hpp"

namespace facebook::react {

NtCryptoImpl::NtCryptoImpl(std::shared_ptr<CallInvoker> jsInvoker)
    : NativeNtCryptoCxxSpec(std::move(jsInvoker)) {}

std::string NtCryptoImpl::sha256(jsi::Runtime& /*rt*/, std::string input) {
  // jsi converts JS strings to UTF-8, matching TextEncoder on the web.
  return ntui::sha256Hex(input);
}

std::string NtCryptoImpl::implementation(jsi::Runtime& /*rt*/) {
#if defined(__ANDROID__)
  return "C++ TurboModule (Android)";
#elif defined(__APPLE__)
  return "C++ TurboModule (iOS)";
#else
  return "C++ TurboModule";
#endif
}

}  // namespace facebook::react
