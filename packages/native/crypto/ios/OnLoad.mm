#import <Foundation/Foundation.h>
#import <ReactCommon/CxxTurboModuleUtils.h>

#import "UdsCryptoImpl.h"

// Registers the C++ TurboModule with React Native's global C++ module map when
// the binary loads. No Objective-C module class is needed.
@interface UdsCryptoOnLoad : NSObject
@end

@implementation UdsCryptoOnLoad

using namespace facebook::react;

+ (void)load {
  registerCxxModuleToGlobalModuleMap(std::string(UdsCryptoImpl::kModuleName),
                                     [](std::shared_ptr<CallInvoker> jsInvoker) {
                                       return std::make_shared<UdsCryptoImpl>(jsInvoker);
                                     });
}

@end
