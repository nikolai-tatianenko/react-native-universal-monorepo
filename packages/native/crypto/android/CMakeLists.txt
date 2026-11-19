cmake_minimum_required(VERSION 3.13)
project(NtCrypto)

# Linked into the app's libappmodules via autolinking (react-native.config.js).
add_library(
    react-native-nt-crypto
    STATIC
    ../cpp/NtCryptoImpl.cpp
    ../cpp/NtSha256.cpp
)

set_target_properties(
    react-native-nt-crypto PROPERTIES
    CXX_STANDARD 20
    CXX_STANDARD_REQUIRED ON
    CXX_EXTENSIONS OFF
)

target_include_directories(react-native-nt-crypto PUBLIC ../cpp)

target_link_libraries(
    react-native-nt-crypto
    jsi
    reactnative
    react_codegen_NtCryptoSpec
)
