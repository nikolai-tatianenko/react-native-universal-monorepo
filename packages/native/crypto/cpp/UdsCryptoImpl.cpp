#include "UdsCryptoImpl.h"

#include <utility>

#include "UdsSha256.hpp"

namespace facebook::react {

UdsCryptoImpl::UdsCryptoImpl(std::shared_ptr<CallInvoker> jsInvoker)
    : NativeUdsCryptoCxxSpec(std::move(jsInvoker)) {}

std::string UdsCryptoImpl::sha256(jsi::Runtime& /*rt*/, std::string input) {
  // jsi converts JS strings to UTF-8, matching TextEncoder on the web.
  return universalds::sha256Hex(input);
}

std::string UdsCryptoImpl::implementation(jsi::Runtime& /*rt*/) {
#if defined(__ANDROID__)
  return "C++ TurboModule (Android)";
#elif defined(__APPLE__)
  return "C++ TurboModule (iOS)";
#else
  return "C++ TurboModule";
#endif
}

}  // namespace facebook::react
