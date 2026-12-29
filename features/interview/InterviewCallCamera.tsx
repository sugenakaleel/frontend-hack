import SelfView, { type SelfViewHandle } from './SelfView';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import { AppText, SecondaryButton } from '@/components/ui';
import { apiClient } from '@/services/apiClient';

interface Props { ar: boolean; sessionId: string; enabled: boolean; setEnabled: (value: boolean) => void }

export default function InterviewCallCamera({ ar, sessionId, enabled, setEnabled }: Props) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  const camera = useRef<SelfViewHandle>(null);
  const epoch = useRef(0), locked = useRef(false), upload = useRef<AbortController | null>(null);
  const cameraOff = ar ? 'الكاميرا مغلقة. يمكنك متابعة المقابلة بالصوت فقط.' : 'Camera off. You can continue by voice alone.';

  function reset() {
    ++epoch.current;
    upload.current?.abort();
    locked.current = false;
  }
  const turnOff = useCallback(() => {
    reset(); setReady(false); setBusy(false); setNotice(''); setEnabled(false);
  }, [setEnabled]);
  useEffect(() => reset, []);

  async function shareOneFrame(id: number) {
    if (epoch.current !== id || locked.current || !camera.current || AppState.currentState !== 'active') return;
    locked.current = true; setBusy(true); setNotice('');
    const controller = new AbortController();
    upload.current = controller;
    let uri: string | undefined;
    try {
      const photo = await camera.current.capture();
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
    {enabled ? <>
      <View style={styles.stage}><SelfView ref={camera} onReady={() => setReady(true)} onUnavailable={turnOff} /></View>
      <AppText variant="caption" muted>{ready ? (ar ? 'صورتك · معاينة على جهازك فقط' : 'You · Local camera preview') : (ar ? 'جارٍ فتح الكاميرا…' : 'Opening camera…')}</AppText>
    </> : <AppText variant="bodySmall" accessibilityLiveRegion="polite">{cameraOff}</AppText>}
    <SecondaryButton compact icon={enabled ? 'videocam-off-outline' : 'videocam-outline'} onPress={enabled ? turnOff : () => setEnabled(true)}
      label={enabled ? (ar ? 'إيقاف الكاميرا' : 'Turn camera off') : (ar ? 'تشغيل الكاميرا' : 'Turn camera on')} />
    {enabled && ready && <SecondaryButton compact icon="scan-outline" disabled={!ready || busy} loading={busy} onPress={confirmFrame}
      label={ar ? 'فحص الإضاءة والإطار' : 'Check lighting and framing'} />}
    {!!notice && <AppText variant="bodySmall" accessibilityLiveRegion="polite">{notice}</AppText>}
  </View>;
}
const styles = StyleSheet.create({
  section: { width: '100%', maxWidth: 460, gap: 8 },
  stage: { width: '100%', aspectRatio: 4 / 3, borderRadius: 16, overflow: 'hidden', backgroundColor: '#152427' },
});
