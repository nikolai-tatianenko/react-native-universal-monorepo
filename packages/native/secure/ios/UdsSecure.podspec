require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'UdsSecure'
  s.version        = package['version']
  s.summary        = package['description']
  s.description    = package['description']
  s.license        = package['license']
  s.author         = 'universal-ds'
  s.homepage       = 'https://github.com/nikolai-tatianenko/react-native-universal-monorepo'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/nikolai-tatianenko/react-native-universal-monorepo.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Security', 'LocalAuthentication', 'CryptoKit'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  # The Expo wrapper plus the UdsSecureCore Swift package sources, compiled into
  # one module. Package.swift and the XCTest target are deliberately excluded.
  s.source_files = 'UdsSecureModule.swift', 'UdsSecureCore/Sources/UdsSecureCore/**/*.swift'
end
