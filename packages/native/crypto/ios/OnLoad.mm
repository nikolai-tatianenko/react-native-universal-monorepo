#import <Foundation/Foundation.h>
#import <ReactCommon/CxxTurboModuleUtils.h>

#import "NtCryptoImpl.h"

// Registers the C++ TurboModule with React Native's global C++ module map when
// the binary loads. No Objective-C module class is needed.
@interface NtCryptoOnLoad : NSObject
@end

@implementation NtCryptoOnLoad

using namespace facebook::react;

+ (void)load {
  registerCxxModuleToGlobalModuleMap(std::string(NtCryptoImpl::kModuleName),
                                     [](std::shared_ptr<CallInvoker> jsInvoker) {
                                       return std::make_shared<NtCryptoImpl>(jsInvoker);
                                     });
}

@end
