/**
 * Autolinking: build the C++ TurboModule into the app's appmodules library on
 * Android (no Kotlin/Java needed). iOS links via NtCrypto.podspec + OnLoad.mm.
 *
 * @type {import('@react-native-community/cli-types').UserDependencyConfig}
 */
module.exports = {
  dependency: {
    platforms: {
      android: {
        cxxModuleCMakeListsModuleName: 'react-native-nt-crypto',
        cxxModuleCMakeListsPath: 'CMakeLists.txt',
        cxxModuleHeaderName: 'NtCryptoImpl',
      },
    },
  },
};
