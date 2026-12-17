import {CameraView,useCameraPermissions} from 'expo-camera';
import React,{useEffect,useRef,useState} from 'react';
import {AppState,View} from 'react-native';
import {AppText,SecondaryButton} from '@/components/ui';
import {nativeLiveAudioEngineAdapter as audio} from '@/services/liveAudioBridge';

export default function InterviewPreflight({ar}:{ar:boolean}) {
  const [cam,setCam]=useState(false),[permission,ask]=useCameraPermissions();
  const [mic,setMic]=useState(false),[text,setText]=useState('');
  const state=useRef({alive:true,id:0,owns:false,sub:null as {remove():void}|null,timer:undefined as ReturnType<typeof setTimeout>|undefined});
  useEffect(()=>{const s=state.current;s.alive=true;function stop(){++s.id;clearTimeout(s.timer);s.sub?.remove();s.sub=null;if(s.owns){s.owns=false;void audio.stopDuplexSessionAsync();}}
    const bg=AppState.addEventListener('change',v=>{if(v==='background'){stop();setCam(false);setMic(false);}});return()=>{s.alive=false;bg.remove();stop();};},[]);
  async function test(){const s=state.current;if(mic)return;const id=++s.id;setMic(true);setText(ar?'تحدث لبضع ثوانٍ':'Speak for three seconds. Nothing is recorded.');try{
    if(!audio.isAvailable()||!await audio.requestMicrophonePermission())throw new Error();if(id!==s.id)return;
    s.owns=true;if(!await audio.startDuplexSessionAsync())throw new Error();if(id!==s.id){await audio.stopDuplexSessionAsync();return;}
    audio.setMuted(false);let peak=0;s.sub=audio.onMicPcmChunk(e=>{peak=Math.max(peak,e.rmsLevel);});s.timer=setTimeout(()=>{s.sub?.remove();s.sub=null;s.owns=false;void audio.stopDuplexSessionAsync();setMic(false);setText(peak>.003?(ar?'الصوت واضح':'Microphone detected speech.'):(ar?'لم نسمع صوتاً واضحاً':'No clear signal. Check the microphone and try again.'));},3000);
  }catch{if(s.owns){s.owns=false;await audio.stopDuplexSessionAsync();}if(s.alive&&s.id===id){setMic(false);setText(ar?'الميكروفون غير متاح':'Microphone unavailable. Check device permissions.');}}}
  return <View style={{gap:8}}><SecondaryButton compact icon="mic-outline" disabled={mic} label={ar?'اختبار الميكروفون':'Test microphone'} onPress={test}/><SecondaryButton compact icon="videocam-outline" label={cam?(ar?'إغلاق المعاينة':'Close preview'):(ar?'معاينة الكاميرا محلياً':'Preview camera locally')} onPress={async()=>{if(cam){setCam(false);return;}if(permission?.granted||(await ask()).granted)setCam(true);else setText(ar?'لم يتم السماح بالكاميرا':'Camera permission denied. Camera is optional.');}}/>{cam&&<CameraView facing="front" style={{height:160}}/>}{!!text&&<AppText accessibilityLiveRegion="polite" variant="caption">{text}</AppText>}</View>;
}
