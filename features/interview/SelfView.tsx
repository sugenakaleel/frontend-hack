import { Camera, CameraView } from 'expo-camera';
import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

export interface SelfViewHandle { capture(): Promise<{ uri?: string; base64?: string } | undefined> }
export interface SelfViewProps { ref: React.Ref<SelfViewHandle>; onReady: () => void; onUnavailable: () => void }

export default function SelfView({ ref, onReady, onUnavailable }: SelfViewProps) {
  const [allowed, setAllowed] = useState(false);
  const camera = useRef<CameraView>(null);
  useEffect(() => {
    let mounted = true;
    void Camera.requestCameraPermissionsAsync().then(({ granted }) => {
      if (mounted) { if (granted) setAllowed(true); else onUnavailable(); }
    }).catch(() => { if (mounted) onUnavailable(); });
    return () => { mounted = false; };
  }, [onUnavailable]);
  useImperativeHandle(ref, () => ({ capture: async () => camera.current?.takePictureAsync({ quality: 0.25, base64: true, exif: false }) }), []);
  return allowed ? <CameraView ref={camera} facing="front" mode="picture" mirror mute style={StyleSheet.absoluteFill} onCameraReady={onReady} onMountError={onUnavailable} /> : null;
}
