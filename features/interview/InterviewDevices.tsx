import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import { AppText, SecondaryButton } from '@/components/ui';
import { apiClient } from '@/services/apiClient';
import { nativeLiveAudioEngineAdapter as audio } from '@/services/liveAudioBridge';

export default function InterviewDevices({sessionId,ar,live,onTranscript}:{sessionId:string;ar:boolean;live:boolean;onTranscript:(s:string)=>void}) {
  const [phase,setPhase]=useState<'idle'|'mic'|'speaking'|'busy'>('idle');
  const [notice,setNotice]=useState(''), [camera,setCamera]=useState(false),[perm,requestPermission]=useCameraPermissions();
  const cam=useRef<CameraView>(null), chunks=useRef<string[]>([]), subs=useRef<{remove():void}[]>([]);
  const epoch=useRef(0), ownsAudio=useRef(false), timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const lock=useRef(false), size=useRef(0);
  const path=`/api/v1/interviews/${sessionId}/device/`;
  const release=useCallback(async()=>{clearTimeout(timer.current);subs.current.splice(0).forEach(s=>s.remove());
    if(ownsAudio.current){ownsAudio.current=false;audio.setMuted(true);audio.flushPlayback();await audio.stopDuplexSessionAsync();}},[]);
  useEffect(()=>{const stop=()=>{++epoch.current;lock.current=false;chunks.current=[];void release();};
    const sub=AppState.addEventListener('change',s=>{if(s==='background'){stop();setCamera(false);setPhase('idle');}});
    return ()=>{stop();sub.remove();};},[release]);
  async function run(action:(id:number)=>Promise<void>){if(lock.current)return;lock.current=true;const id=++epoch.current;setNotice('');setPhase('busy');
    try{await action(id);}catch(e){if(id===epoch.current){await release();setNotice(e instanceof Error?e.message:'Unavailable');setPhase('idle');}}
    finally{if(id===epoch.current)lock.current=false;}}
  async function startAudio(id:number){if(!audio.isAvailable()||!await audio.requestMicrophonePermission())throw new Error(ar?'الميكروفون غير متاح':'Microphone permission and a native mobile build are required.');
    if(id!==epoch.current)return false; ownsAudio.current=true;
    if(!await audio.startDuplexSessionAsync())throw new Error('Audio unavailable');
    if(id!==epoch.current){await audio.stopDuplexSessionAsync();return false;}return true;}
  const mic=()=>run(async id=>{if(!await startAudio(id))return;audio.setMuted(false);chunks.current=[];size.current=0;
    subs.current.push(audio.onMicPcmChunk(e=>{if(id===epoch.current && e.sampleRate===16000 && size.current+e.data.length<3_500_000){chunks.current.push(e.data);size.current+=e.data.length;}}));setPhase('mic');
    timer.current=setTimeout(()=>{if(id===epoch.current)void transcribe();},75000);});
  const transcribe=()=>run(async id=>{await release();const body={chunks:chunks.current};chunks.current=[];if(!body.chunks.length)throw new Error(ar?'لم يُلتقط صوت':'No audio captured.');
    const result=await apiClient.request<{transcript:string}>(path+'transcript',{method:'POST',body,timeoutMs:90000});if(id===epoch.current){onTranscript(result.transcript);setPhase('idle');}});
  const speak=()=>run(async id=>{const r=await apiClient.request<{pcm:string;rate:number}>(path+'question',{method:'POST',timeoutMs:90000});if(id!==epoch.current||!await startAudio(id))return;audio.setMuted(true);audio.setSpeakerMuted?.(false);
    let played=false;subs.current.push(audio.onPlaybackState(e=>{if(id!==epoch.current)return;if(e.isPlaying)played=true;else if(played){void release();setPhase('idle');}}));
    setPhase('speaking');if(!audio.enqueuePcmPlayback(r.pcm,r.rate))throw new Error('Playback unavailable');});
  const frame=()=>run(async id=>{const photo=await cam.current?.takePictureAsync({quality:.25,base64:true,exif:false});if(!photo)throw new Error('Camera unavailable');try{
    if(!photo.base64)throw new Error('Camera unavailable');const r=await apiClient.request<{tip:string}>(path+'framing',{method:'POST',body:{jpeg:Platform.OS === 'web' ? photo.base64.replace(/^data:image\/jpeg;base64,/i,'') : photo.base64,consent:true},timeoutMs:60000});if(id===epoch.current)setNotice(r.tip);
    }finally{if(photo.uri && Platform.OS !== 'web')await FileSystem.deleteAsync(photo.uri,{idempotent:true});if(id===epoch.current)setPhase('idle');}});
  return <View style={{gap:8}}>
    <AppText variant="caption" muted>{live?(ar?'راجع النص قبل إرساله. لا يتم حفظ الصوت أو الفيديو.':'Review the transcript before sending. Audio and video are not retained.'):(ar?'الصوت المباشر غير متاح. يمكنك الكتابة.':'Live voice is unavailable on this backend. You can type your answer.')}</AppText>
    {live&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}><SecondaryButton compact icon="volume-high-outline" disabled={phase!=='idle'&&phase!=='speaking'} label={phase==='speaking'?(ar?'إيقاف':'Stop playback'):(ar?'استمع للسؤال':'Hear question')} onPress={phase==='speaking'?()=>{void release();setPhase('idle');}:speak}/>
    <SecondaryButton compact icon="mic" disabled={phase!=='idle'&&phase!=='mic'} label={phase==='mic'?(ar?'إيقاف ومراجعة':'Stop and review'):(ar?'أجب بالصوت':'Speak answer')} onPress={phase==='mic'?transcribe:mic}/></View>}
    <SecondaryButton compact icon="videocam-outline" disabled={phase==='busy'} label={camera?(ar?'إيقاف الكاميرا':'Turn camera off'):(ar?'معاينة الكاميرا (اختياري)':'Preview camera (optional)')} onPress={async()=>{if(camera){setCamera(false);return;}if(perm?.granted||(await requestPermission()).granted)setCamera(true);else setNotice(ar?'لم يُسمح بالكاميرا':'Camera permission denied. The interview can continue.');}}/>
    {camera&&<><CameraView ref={cam} facing="front" style={{height:180,borderRadius:14}}/><AppText variant="caption">{ar?'المعاينة فقط. الجلوس والملابس لا يؤثران على التقييم.':'Preview only. Choose comfortable seating; follow any employer dress guidance. Camera use never affects scoring.'}</AppText>
    {live&&<SecondaryButton compact disabled={phase!=='idle'} label={ar?'فحص الإضاءة والإطار':'Check lighting and framing'} onPress={()=>Alert.alert(ar?'مشاركة لقطة واحدة؟':'Share one frame?',ar?'للحصول على اقتراح لا يدخل في التقييم.':'One image goes to Gemini for an unscored setup tip. It is not saved.',[{text:ar?'إلغاء':'Cancel',style:'cancel'},{text:ar?'متابعة':'Continue',onPress:frame}])}/>}</>}
    {(phase==='busy'||!!notice)&&<AppText accessibilityLiveRegion="polite" variant="caption">{notice||(ar?'جارٍ المعالجة…':'Working…')}</AppText>}
  </View>;
}
