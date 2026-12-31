import React, { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useTranslation } from 'react-i18next';
import { PrimaryButton } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { apiClient } from '@/services/apiClient';
import { learningApi, type Material } from '@/services/learningApi';
import type { GenerateProps, BatchProps } from './JourneyResources';
import { studioOptions, studioPath, tools, type Tool } from './courseStudioModel';
import { planResources, processResources, type Job } from './journeyResourceQueue';

export function JourneyGenerate({label,busy,submit}:GenerateProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<readonly Tool[]>(tools);
  const {t} = useTranslation();
  const {isRTL:ar} = useAppLocale();
  return <><PrimaryButton icon="sparkles-outline" label={label} loading={busy} onPress={()=>dialog.current?.showModal()} />
    <dialog ref={dialog} className="atlas-tour" aria-labelledby="resource-title" dir={ar?'rtl':'ltr'}>
      <h2 id="resource-title">{ar?'ما الموارد التي تريد إنشاءها؟':'Which resources do you want to generate?'}</h2>
      <p>{ar?'سيتم إنشاء مورد واحد من كل نوع محدد للرحلة بأكملها. قد يستغرق ذلك وقتاً ويستخدم حصة التوليد.':'Choose one of each format for the whole journey. Generation takes time and uses your generation allowance.'}</p>
      <fieldset disabled={busy} style={{display:'grid',gap:8,marginBottom:16}}><legend>{ar?'الموارد':'Resources'}</legend>{tools.map(kind=><label key={kind}><input type="checkbox" checked={selected.includes(kind)} onChange={()=>setSelected(prev=>prev.includes(kind)?prev.filter(k=>k!==kind):[...prev,kind])} /> {t(`study.${kind}`)}{kind==='slides'?' (PPT)':''}</label>)}</fieldset>
      <button type="button" className="desk-action" onClick={()=>dialog.current?.close()}>{ar?'رجوع':'Back'}</button>{' '}
      <button type="button" className="desk-action solid" disabled={busy} onClick={()=>{dialog.current?.close();submit(selected);}}>{selected.length ? (ar?`إنشاء الرحلة ومواردها (${selected.length})`:`Generate journey and ${selected.length} resources`) : (ar?'إنشاء الرحلة فقط':'Generate journey only')}</button>
    </dialog></>;
}

const queues = new Map<string,Job[]>();
const runners = new Set<string>();
const keyFor = (owner:string,id:string)=>`masari.journey-resources.v1.${owner}.${id}`;
function persist(key:string,jobs:Job[]) {
  queues.set(key,jobs);
  try { sessionStorage.setItem(key,JSON.stringify(jobs)); } catch { /* In-memory progress still works. */ }
  window.dispatchEvent(new Event(key));
}
export function rememberResources(owner:string,id:string,resources:readonly Tool[]) {
  const key=keyFor(owner,id);
  if (resources.length && !read(key).length) persist(key,planResources(resources,randomUUID));
}
function read(key:string):Job[] {
  const existing=queues.get(key); if(existing) return existing;
  let jobs:Job[]=[];
  try {
    const stored=JSON.parse(sessionStorage.getItem(key)??'[]');
    if(Array.isArray(stored)) jobs=stored.filter((j:Job)=>j && tools.includes(j.kind) && typeof j.key==='string').map(j=>({...j,status:j.status==='running'?'queued':j.status}));
  } catch { /* No saved batch in this tab. */ }
  queues.set(key,jobs); return jobs;
}
export function JourneyResources({owner,journey}:BatchProps) {
  const client=useQueryClient(); const {t}=useTranslation(); const {isRTL:ar}=useAppLocale();
  const id=journey.journey_id, key=keyFor(owner,id), language=journey.preferences.language;
  const ready=!!journey.curriculum?.modules.some(m=>m.topics.length);
  const difficulty=journey.curriculum?.modules[0]?.topics[0]?.difficulty??'beginner';
  const [version,refresh]=React.useReducer((v:number)=>v+1,0);
  const mounted=useRef(false);
  useEffect(()=>{ mounted.current=true; window.addEventListener(key,refresh); return ()=>{mounted.current=false;window.removeEventListener(key,refresh);}; },[key]);
  useEffect(()=>{
    const jobs=read(key);
    if(!ready || runners.has(key) || !jobs.some(j=>j.status==='queued'))return;
    runners.add(key);
    // A previous tab load may have lost the response after Studio saved its material.
    const snapshot = learningApi.get(id);
    void processResources(jobs,async job=>{
      if ((await snapshot).materials.some(item=>item.topic===id && item.kind===job.kind)) return;
      const options=studioOptions(job.kind,{scope:'course',language,difficulty,duration:10,style:'friendly_tutor',focus:'',includeExamples:true,includePractice:true,aspectRatio:job.kind==='comic'?'9:16':'16:9',comicStyle:'editorial'},language,job.key);
      const path=studioPath(id,{kind:job.kind,scope:'course',scopeId:id,title:journey.career_goal,options});
      const item=await apiClient.request<Material>(path,{method:'POST',body:options,timeoutMs:160000});
      client.setQueryData(['study-material',owner,id,item.id],item);
      void client.invalidateQueries({queryKey:['study',owner,id]});
    },()=>persist(key,jobs),()=>mounted.current).finally(()=>{runners.delete(key);window.dispatchEvent(new Event(key));});
  },[version,key,ready,id,language,difficulty,journey.career_goal,owner,client]);
  const jobs=read(key); if(!jobs.length)return null;
  const failed=jobs.filter(j=>j.status==='failed'), saved=jobs.filter(j=>j.status==='saved').length;
  return <section className="web-learning-panel"><h2>{ar?'موارد الرحلة':'Journey resources'}</h2><p role="status">{!ready?(ar?'بانتظار المنهج…':'Waiting for the curriculum…'):`${saved} / ${jobs.length} ${ar?'محفوظة في الاستوديو':'saved in Studio'}`}</p>
    <ul>{jobs.map(j=><li key={j.key}>{t(`study.${j.kind}`)} — {j.status==='running'?(ar?'جارٍ الطلب':'Generating'):j.status==='saved'?(ar?'محفوظ':'Saved'):j.status==='failed'?(j.error || (ar?'تعذّر الإنشاء':'Could not generate')):(ar?'في الانتظار':'Queued')}</li>)}</ul>
    {saved<jobs.length && <p>{ar?'اترك الرحلة مفتوحة أو عُد إليها في علامة التبويب هذه للمتابعة.':'Keep this journey open, or return to it in this tab to resume. Video rendering may continue after the resource is saved.'}</p>}
    {!!failed.length && <button className="desk-action" onClick={()=>{for(const j of failed)j.status='queued';persist(key,jobs);}}>{ar?'إعادة محاولة الموارد المتعثرة':'Retry failed resources'}</button>}
  </section>;
}
