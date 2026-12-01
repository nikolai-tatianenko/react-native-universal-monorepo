cmake_minimum_required(VERSION 3.13)
project(UdsCrypto)

# Linked into the app's libappmodules via autolinking (react-native.config.js).
add_library(
    react-native-uds-crypto
    STATIC
    ../cpp/UdsCryptoImpl.cpp
    ../cpp/UdsSha256.cpp
)

set_target_properties(
    react-native-uds-crypto PROPERTIES
    CXX_STANDARD 20
    CXX_STANDARD_REQUIRED ON
    CXX_EXTENSIONS OFF
)

target_include_directories(react-native-uds-crypto PUBLIC ../cpp)

target_link_libraries(
    react-native-uds-crypto
    jsi
    reactnative
    react_codegen_UdsCryptoSpec
)
