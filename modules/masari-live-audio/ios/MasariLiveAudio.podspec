Pod::Spec.new do |s|
  s.name           = 'MasariLiveAudio'
  s.version        = '1.0.0'
  s.summary        = 'Full-duplex PCM16 live voice engine with voiceChat AEC for Masari'
  s.description    = 'Streams 16kHz PCM16 mic capture and plays 24kHz PCM16 Gemini Live audio with hardware echo cancellation'
  s.author         = 'Masari'
  s.homepage       = 'https://masari.ae'
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
  s.source_files = "**/*.{h,m,mm,swift}"
end
