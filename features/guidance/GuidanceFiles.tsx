import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, View } from 'react-native';
import { MasariCustomCamera } from '@/features/onboarding/components/MasariCustomCamera';
import { AppText, SecondaryButton } from '@/components/ui';
import { apiClient } from '@/services/apiClient';
import type { AppLanguage } from '@/types/i18n';

type RefFile = { id: string; label: string };
type Selected = { uri: string; name: string; mime: string };
export default function GuidanceFiles({threadId, language}: {threadId: string; language: AppLanguage}) {
  const ar = language === 'ar';
  const path = `/api/v1/guidance/threads/${encodeURIComponent(threadId)}/files`;
  const [files, setFiles] = useState<RefFile[]>([]);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  useEffect(() => {
    const ctrl = new AbortController();
    void apiClient.request<{files: RefFile[]}>(path,{signal: ctrl.signal}).then(r => { if (!ctrl.signal.aborted) setFiles(r.files); })
      .catch(() => { if (!ctrl.signal.aborted) setError(ar ? 'تعذّر تحميل المرفقات' : 'Could not load attachments'); });
    return () => ctrl.abort();
  }, [ar,path]);
  async function act(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Unavailable'); }
    finally { setBusy(false); lock.current = false; }
  }
  const pick = () => act(async () => {
    const r = await DocumentPicker.getDocumentAsync({copyToCacheDirectory:true, multiple:false});
    if (!r.canceled && r.assets[0]) { const a = r.assets[0]; setSelected({uri:a.uri, name:a.name, mime:a.mimeType ?? 'application/octet-stream'}); }
  });
  const photo = () => act(async () => {
    if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error(ar ? 'يلزم إذن الكاميرا' : 'Allow camera access to take a photo.');
    const r = await ImagePicker.launchCameraAsync({quality:0.72});
    if (!r.canceled && r.assets[0]) { const a=r.assets[0]; setSelected({uri:a.uri, name:a.fileName ?? 'reference.jpg', mime:a.mimeType ?? 'image/jpeg'}); }
  });
  const upload = () => act(async () => {
    if (!selected) return;
    const file = await apiClient.uploadMultipart<RefFile>(path, {fileUri:selected.uri, fieldName:'file', mimeType:selected.mime,
      filename:selected.name, appLanguage:language, maxBytes:5*1024*1024});
    setFiles(rows => [...rows,file]); setSelected(null);
  });
  return <View style={{gap:6, paddingHorizontal:12}}>
    <View style={{flexDirection:ar?'row-reverse':'row',flexWrap:'wrap',gap:6}}>
      <SecondaryButton compact icon="attach" label={ar?'إرفاق ملف':'Attach file'} disabled={busy || files.length>=4} onPress={pick}/>
      <SecondaryButton compact icon="camera-outline" label={ar?'التقاط صورة':'Take photo'} disabled={busy || files.length>=4} onPress={Platform.OS === 'web' ? () => setCameraOpen(true) : photo}/>
      {cameraOpen && <Modal visible onRequestClose={() => setCameraOpen(false)}><MasariCustomCamera onClose={() => setCameraOpen(false)} onCapture={asset => { setCameraOpen(false); setSelected({ uri: asset.uri, name: 'reference.jpg', mime: asset.mimeType }); }} /></Modal>}
    </View>
    {selected && <><AppText variant="caption">{selected.name} · {ar?'مشاركة هذا المرجع مع TawteenPro في هذه المحادثة؟ (5 ميغابايت)':'Share this reference with TawteenPro in this chat? (5 MB)'}</AppText>
      <SecondaryButton compact disabled={busy} label={ar?'مشاركة':'Share reference'} onPress={upload}/>
      <SecondaryButton compact disabled={busy} label={ar?'إلغاء':'Cancel'} onPress={()=>setSelected(null)}/></>}
    {files.map(f => <SecondaryButton key={f.id} compact disabled={busy} icon="document-attach-outline" label={f.label} onPress={()=>Alert.alert(f.label,ar?'إزالة المرجع من هذه المحادثة؟':'Remove this reference from this chat?',[
      {text:ar?'إلغاء':'Cancel',style:'cancel'}, {text:ar?'إزالة':'Remove',style:'destructive',onPress:()=>void act(async()=>{await apiClient.request(`${path}/${f.id}`,{method:'DELETE'}); setFiles(rows=>rows.filter(x=>x.id!==f.id));})}])}/>)}
    {busy && <ActivityIndicator/>}{!!error && <AppText accessibilityRole="alert" variant="caption">{error}</AppText>}
  </View>;
}
