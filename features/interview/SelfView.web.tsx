import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { openLocalCamera } from './localCameraStream';
import type { SelfViewProps } from './SelfView';

export default function SelfView({ ref, onReady, onUnavailable }: SelfViewProps) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current!;
    const close = openLocalCamera(
      () => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }),
      stream => { element.srcObject = stream; },
      onUnavailable,
    );
    return () => { close(); element.srcObject = null; };
  }, [onUnavailable]);
  useImperativeHandle(ref, () => ({ capture: async () => {
    const source = video.current;
    if (!source?.videoWidth || !source.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(640, source.videoWidth);
    canvas.height = Math.round(canvas.width * source.videoHeight / source.videoWidth);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return { base64: canvas.toDataURL('image/jpeg', 0.25).split(',')[1] };
  } }), []);
  return <video ref={video} aria-hidden="true" autoPlay playsInline muted onLoadedData={onReady} onError={onUnavailable}
    style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />;
}
