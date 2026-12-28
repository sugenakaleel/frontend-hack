import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import React, {useEffect, useState} from 'react';
import {ActivityIndicator, ScrollView, TextInput, View} from 'react-native';
import {AppText, SecondaryButton} from '@/components/ui';
import {apiClient} from '@/services/apiClient';
import {useAppTheme} from '@/hooks/useAppTheme';

type Row = {id:string; title:string; preview?:string; updated_at?:string; memory?:string; created_at?:string};
type Props = {language:string; onOpen:(id:string)=>void; onNew:()=>void; onDeleted:(id:string)=>void};
const base='/api/v1/guidance';
export default function GuidanceHistory({language,onOpen,onNew,onDeleted}:Props) {
  const ar=language==='ar', {colors}=useAppTheme();
  const [mem,setMem]=useState(false), [query,setQuery]=useState(''), [q,setQ]=useState('');
  const [rows,setRows]=useState<Row[]>([]), [page,setPage]=useState(0), [next,setNext]=useState<number|null>(null);
  const [tick,setTick]=useState(0), [editing,setEditing]=useState<Row|null>(null), [value,setValue]=useState('');
  const [error,setError]=useState(''), [loading,setLoading]=useState(true), [saving,setSaving]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    const job=mem ? apiClient.request<{memories:Row[];next_offset:number|null}>(`${base}/memories`,{query:{offset:page},signal:ctrl.signal}).then(r=>({items:r.memories,next:r.next_offset})) :
      apiClient.request<{threads:Row[];next_offset:number|null}>(`${base}/history/search`,{method:'POST',body:{query:q,offset:page},signal:ctrl.signal}).then(r=>({items:r.threads,next:r.next_offset}));
    void job.then(r=>{if(!ctrl.signal.aborted){if(!Array.isArray(r.items))throw new Error(ar?'تعذّر تحميل السجل.':'History could not be loaded.');setRows(r.items);setNext(r.next??null);setError('');}}).catch(e=>{if(!ctrl.signal.aborted)setError(String(e.message));}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false);});
    return ()=>ctrl.abort();
  },[ar,mem,q,page,tick]);
  const refresh=()=>{setLoading(true);setPage(0);setTick(x=>x+1);};
  async function mutate(row:Row,remove=false) {
    if(saving)return;
    setSaving(true);
    try {await apiClient.request(`${base}/${mem?'memories':'threads'}/${row.id}`,remove?{method:'DELETE'}:{method:'PATCH',body:mem?{memory:value.trim()}:{title:value.trim()}});
      setEditing(null); if(remove&&!mem)onDeleted(row.id); refresh();}
    catch(e){setError(e instanceof Error?e.message:'Unavailable');}finally{setSaving(false);}
  }
  const btn=(label:string,fn:()=>void,disabled=false)=><SecondaryButton compact label={label} disabled={saving||disabled} onPress={fn}/>;
  const inputStyle={padding:12,borderWidth:1,borderRadius:12,borderColor:colors.border,color:colors.textPrimary,textAlign:ar?'right' as const:'left' as const};
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:12}}>
    <View style={{flexDirection:ar?'row-reverse':'row',gap:8,flexWrap:'wrap'}}>{btn(ar?'محادثة جديدة':'New chat',onNew)}{btn(mem?(ar?'المحادثات':'Conversations'):(ar?'ذاكرة المستشار':'Advisor memory'),()=>{setEditing(null);setMem(!mem);refresh();})}</View>
    {mem?<AppText muted variant="bodySmall">{ar?'راجع ما يتذكره مستشارك أو عدّله.':'Review, correct, or remove what the advisor remembers across chats.'}</AppText>:<><TextInput style={inputStyle} value={query} onChangeText={setQuery} maxLength={160} placeholderTextColor={colors.textSecondary} placeholder={ar?'ابحث في محادثاتك':'Search your conversations'} onSubmitEditing={()=>{setQ(query.trim());refresh();}}/>{btn(ar?'بحث':'Search',()=>{setQ(query.trim());refresh();})}</>}
    {loading?<ActivityIndicator/>:error?<><AppText accessibilityRole="alert">{error}</AppText>{btn(ar?'إعادة المحاولة':'Retry',refresh)}</>:<>
    {!rows.length&&<AppText muted>{ar?'لا توجد نتائج':'No results yet.'}</AppText>}
    {rows.map(row=><View key={row.id} style={{padding:14,gap:6,borderRadius:16,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface}}>
      <AppText weight="700">{mem?row.memory:row.title}</AppText><AppText variant="caption" muted>{new Date((row.updated_at??row.created_at)!).toLocaleDateString(ar?'ar-AE':'en-AE')}{row.preview?` · ${row.preview}`:''}</AppText>
      {editing?.id===row.id?<><TextInput style={inputStyle} value={value} onChangeText={setValue} maxLength={mem?220:80}/>{btn(ar?'حفظ':'Save',()=>void mutate(row),!value.trim())}{btn(ar?'إلغاء':'Cancel',()=>setEditing(null))}</>:<View style={{flexDirection:ar?'row-reverse':'row',gap:6,flexWrap:'wrap'}}>
        {!mem&&btn(ar?'فتح':'Open',()=>onOpen(row.id))}{btn(mem?(ar?'تعديل':'Edit'):(ar?'إعادة التسمية':'Rename'),()=>{setEditing(row);setValue(row.memory??row.title);})}
        {btn(ar?'حذف':'Delete',()=>Alert.alert(ar?'تأكيد الحذف':'Confirm deletion',mem?(row.memory??''):row.title,[{text:ar?'إلغاء':'Cancel',style:'cancel'},{text:ar?'حذف':'Delete',style:'destructive',onPress:()=>void mutate(row,true)}]))}</View>}
    </View>)}{page>0&&btn(ar?'السابق':'Previous',()=>{setLoading(true);setPage(Math.max(0,page-30));})}{next!==null&&btn(ar?'التالي':'Next',()=>{setLoading(true);setPage(next);})}</>}
  </ScrollView>;
}
