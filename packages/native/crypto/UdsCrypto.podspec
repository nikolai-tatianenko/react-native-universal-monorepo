require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "UdsCrypto"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = "https://github.com/nikolai-tatianenko/react-native-universal-monorepo"
  s.license      = package["license"]
  s.authors      = "universal-ds"

  s.platforms    = { :ios => min_ios_version_supported }
  s.source       = { :git => "https://github.com/nikolai-tatianenko/react-native-universal-monorepo.git", :tag => "v#{s.version}" }

  s.source_files = "ios/**/*.{h,m,mm}", "cpp/**/*.{hpp,cpp,c,h}"
  s.private_header_files = "ios/**/*.h"

  install_modules_dependencies(s)
end
