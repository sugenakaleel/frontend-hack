import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import { AppText, SecondaryButton } from '@/components/ui';
import { apiClient } from '@/services/apiClient';

export default function InterviewCallCamera({ ar, sessionId, children }: React.PropsWithChildren<{ ar: boolean; sessionId: string }>) {
  const [permission, request] = useCameraPermissions();
  const [preview, setPreview] = useState(false), [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  const camera = useRef<CameraView>(null);
  const epoch = useRef(0), locked = useRef(false), upload = useRef<AbortController | null>(null);
  const unavailable = ar ? 'تعذّر استخدام الكاميرا. يمكنك متابعة المقابلة صوتياً.' : 'Camera unavailable. You can continue by voice.';

  function reset() {
    ++epoch.current;
    upload.current?.abort();
    locked.current = false;
  }
  function hide() {
    reset(); setPreview(false); setReady(false); setBusy(false); setNotice('');
  }
  useEffect(() => () => reset(), []);

  async function toggle() {
    if (preview) { hide(); return; }
    if (locked.current) return;
    const id = epoch.current;
    locked.current = true;
    try {
      const granted = permission?.granted || (await request()).granted;
      if (epoch.current !== id || AppState.currentState === 'background') return;
      setPreview(granted); setNotice(granted ? '' : unavailable);
    } catch { if (epoch.current === id) setNotice(unavailable); }
    finally { if (epoch.current === id) locked.current = false; }
  }

  async function shareOneFrame(id: number) {
    if (epoch.current !== id || locked.current || !camera.current || AppState.currentState !== 'active') return;
    locked.current = true; setBusy(true); setNotice('');
    const controller = new AbortController();
    upload.current = controller;
    let uri: string | undefined;
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.25, base64: true, exif: false });
      uri = photo?.uri;
      if (epoch.current !== id || AppState.currentState !== 'active') return;
      if (!photo?.base64) throw new Error('No image');
      const result = await apiClient.request<{ tip: string }>(`/api/v1/interviews/${encodeURIComponent(sessionId)}/device/framing`, {
        method: 'POST', body: { jpeg: Platform.OS === 'web' ? photo.base64.replace(/^data:image\/jpeg;base64,/i, '') : photo.base64, consent: true }, timeoutMs: 60_000,
        signal: controller.signal, appLanguage: ar ? 'ar' : 'en',
      });
      if (epoch.current === id) setNotice(result.tip);
    } catch { if (epoch.current === id) setNotice(ar ? 'تعذّر فحص اللقطة.' : 'Could not check this frame.'); }
    finally {
      if (uri && Platform.OS !== 'web') await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
      if (epoch.current === id) { locked.current = false; upload.current = null; setBusy(false); }
    }
  }
  function confirmFrame() {
    const id = epoch.current;
    Alert.alert(ar ? 'مشاركة لقطة واحدة؟' : 'Share one frame?', ar ? 'ستُرسل صورة واحدة إلى Gemini للحصول على نصيحة حول الإضاءة والإطار. لا يؤثر ذلك على تقييمك.' : 'Send one still image to Gemini for a lighting and framing tip. It does not affect your score.', [
      { text: ar ? 'إلغاء' : 'Cancel', style: 'cancel' },
      { text: ar ? 'مشاركة لقطة واحدة' : 'Share one frame', onPress: () => { void shareOneFrame(id); } },
    ]);
  }
  return <View style={styles.section}>
    <View style={styles.stage}>{children}
      {preview && <View style={styles.tile}><CameraView ref={camera} facing="front" mode="picture" mirror mute style={StyleSheet.absoluteFill}
        onCameraReady={() => setReady(true)} onMountError={() => { hide(); setNotice(unavailable); }} /></View>}
    </View>
    <SecondaryButton compact icon={preview ? 'videocam-off-outline' : 'videocam-outline'} onPress={() => { void toggle(); }}
      label={preview ? (ar ? 'إغلاق المعاينة' : 'Close preview') : (ar ? 'معاينة الكاميرا محلياً' : 'Preview camera locally')} />
    {preview && <SecondaryButton compact icon="scan-outline" disabled={!ready || busy} loading={busy} onPress={confirmFrame}
      label={ar ? 'فحص الإضاءة والإطار' : 'Check lighting and framing'} />}
    {!!notice && <AppText variant="bodySmall" accessibilityLiveRegion="polite">{notice}</AppText>}
  </View>;
}
const styles = StyleSheet.create({
  section: { gap: 8 }, stage: { justifyContent: 'center', alignItems: 'center', minHeight: 248, direction: 'ltr' },
  tile: { position: 'absolute', right: 2, bottom: 2, width: 82, height: 110, borderRadius: 12, overflow: 'hidden' },
});
