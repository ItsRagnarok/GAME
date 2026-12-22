# Apelul lui Fulger pe iPhone: PushKit trezeste aplicatia, CallKit suna cu ecranul de apel al telefonului.
# Fara diacritice aici: CocoaPods citeste fisierul cu codarea masinii de build.
Pod::Spec.new do |s|
  s.name           = 'FulgerApel'
  s.version        = '1.0.0'
  s.summary        = 'Apelul lui Fulger pe iPhone (CallKit si PushKit).'
  s.description    = 'Apelul lui Fulger pe iPhone: PushKit trezeste aplicatia, CallKit suna ca un apel adevarat.'
  s.license        = 'UNLICENSED'
  s.author         = 'Fulger'
  s.homepage       = 'https://www.fulger.app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # Ca biblioteca de voce sa afle cand iOS porneste si opreste sunetul apelului (RTCAudioSession).
  # Versiunea o fixeaza deja @livekit/react-native-webrtc.
  s.dependency 'WebRTC-SDK'
  s.frameworks     = 'CallKit', 'PushKit', 'AVFoundation'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,swift}"
end
