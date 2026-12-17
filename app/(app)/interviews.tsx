import * as DocumentPicker from 'expo-document-picker';
import {useRouter} from 'expo-router';
import React,{useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {AppHeader,AppText,PrimaryButton,SecondaryButton} from '@/components/ui';
import {useAuth} from '@/features/auth/context/AuthContext';
import InterviewCall from '@/features/interview/InterviewCall';
import InterviewPreflight from '@/features/interview/InterviewPreflight';
import {useAppLocale} from '@/hooks/useAppLocale';
import {apiClient} from '@/services/apiClient';
import {onboardingApi} from '@/services/onboardingApi';
import {masariColors as c} from '@/styles/tokens';

const base='/api/v1/interviews';
type Role={title:string;reason:string;opportunity_id:string|null};
type CV={document_id:string;original_filename:string;created_at:string};
type Fact={fact_id:string;text:string;category:string};
type Turn={turn_id:string;question_text:string;student_answer_text:string;practice_hint:string;answered_at:string|null;turn_evaluation:{coaching_feedback?:string}};
type Summary={session_id:string;target_job_role:string;status:string;updated_at:string;language:string;interview_mode:string;answered_turns_count:number};
type Session=Summary&{checkpoint_state:{partial_transcript_buffer?:string};turns:Turn[];planned_questions:number;latest_evaluation:null|{summary_feedback:string;strengths:string[];weaknesses:string[];cv_alignment_notes:string[]};latest_coaching_plan:null|{improvement_steps:{action:string}[]}};
export default function InterviewRoute(){const {session}=useAuth();return session?.uid?<Workspace key={session.uid}/>:null;}
function Workspace(){
  const locale=useAppLocale(),ar=locale.isRTL,router=useRouter();const tr=(en:string,arabic:string)=>ar?arabic:en;
  const [screen,screenTo]=useState<'hub'|'setup'|'review'|'session'>('hub'),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [roles,setRoles]=useState<Role[]>([]),[live,setLive]=useState(false),[cvs,setCvs]=useState<CV[]>([]),[rows,setRows]=useState<Summary[]>([]),[total,setTotal]=useState(0);
  const [role,setRole]=useState(''),[source,setSource]=useState('custom'),[opp,setOpp]=useState<string|null>(null),[job,setJob]=useState('');
  const [cv,setCV]=useState(''),[facts,setFacts]=useState<Fact[]>([]),[ids,setIds]=useState<string[]>([]),[age,setAge]=useState(''),[guardian,setGuardian]=useState(false),[consent,setConsent]=useState(false);
  const [mode,setMode]=useState('practice'),[focus,setFocus]=useState('mixed'),[length,setLength]=useState(4),[lang,setLang]=useState<string>(locale.language),[feedback,setFeedback]=useState<string>(locale.language);
  const [session,setSession]=useState<Session|null>(null),[prior,setPrior]=useState<string|null>(null),[retry,setRetry]=useState<string|null>(null),[search,setSearch]=useState('');
  const [inCall,setInCall]=useState(false);
  const [evidence,showEvidence]=useState(false);
  const resumable=rows.find(row=>row.status==='active'||row.status==='paused');
  const ageDigits=age.replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-0x6f0));
  const years=Number(ageDigits);
  const [gate]=useState(()=>new Set<string>());
  const load=useCallback(async()=>{const [hist,opt,docs]=await Promise.all([apiClient.request<{sessions:Summary[];total:number}>(base+'?limit=40'),apiClient.request<{roles:Role[];live_voice:boolean}>(base+'/setup-options'),apiClient.request<{documents:CV[]}>('/api/v1/cvs')]);setRows(hist.sessions);setTotal(hist.total);setRoles(opt.roles);setLive(opt.live_voice);setCvs(docs.documents);},[]);
  const run=useCallback(async(fn:()=>Promise<void>)=>{if(gate.has('pending'))return;gate.add('pending');setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Unavailable');}finally{gate.delete('pending');setBusy(false);}},[gate]);
  useEffect(()=>{let mounted=true;void Promise.resolve().then(()=>{if(mounted)void run(load);});return()=>{mounted=false;};},[load,run]);
  const pickCV=async(id:string)=>{if(!id){setCV('');setFacts([]);setIds([]);return;}const r=await apiClient.request<{extracted_facts:Fact[]}>(`/api/v1/cvs/${id}`);const allowed=r.extracted_facts.slice(0,14);setCV(id);setFacts(allowed);setIds(allowed.map(f=>f.fact_id));};
  const open=async(id:string)=>{const s=await apiClient.request<Session>(base+'/'+id);setSession(s);screenTo('session');};
  const hub=()=>run(async()=>{screenTo('hub');setSession(null);await load();});
  const setup=(old?:Session,turn?:Turn)=>{showEvidence(false);setRole(old?.target_job_role??'');setSource('custom');setOpp(null);setJob('');setCV('');setFacts([]);setIds([]);setConsent(false);setGuardian(false);setPrior(old?.session_id??null);setRetry(turn?.turn_id??null);setMode('practice');setError('');screenTo('setup');};
  const create=()=>run(async()=>{const s=await apiClient.request<Session>(base,{method:'POST',body:{target_profession:role.trim(),target_job_role:role.trim(),role_source:source,feedback_language:feedback,job_description:job,prior_session_id:prior,retry_turn_id:retry,experience_level:'student_entry',interview_mode:mode,interview_type:focus,language:lang,planned_questions:length,linked_opportunity_id:opp,linked_cv_document_id:cv||null,selected_cv_fact_ids:ids,student_age:years,student_consent:consent,guardian_consent:guardian,record_audio_consent:false},timeoutMs:95000});setSession(s);screenTo('session');setInCall(true);});
  const btn=(label:string,fn:()=>void,selected=false,disabled=false)=><SecondaryButton key={label} compact label={(selected?'✓ ':'')+label} onPress={fn} disabled={disabled||busy}/>;
  const title=(text:string)=><AppText variant="subtitle" weight="700">{text}</AppText>;
  const body=(text:string)=><AppText variant="bodySmall" muted>{text}</AppText>;
  function input(value:string,set:(v:string)=>void,label:string,max=140,multi=false){return <TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor={c.textSecondary} value={value} onChangeText={set} multiline={multi} editable={!busy} maxLength={max} style={[st.input,{textAlign:ar?'right':'left'}]}/>;}
  const ageOK=/^\d{2,3}$/.test(ageDigits)&&years>=13&&years<=100;
  const needsGuardian=ageOK&&years<18;
  const roleOK=role.trim().length>=2;
  const consentSteps:string[]=[];
  if(!ageOK)consentSteps.push(tr('Enter an age from 13 to 100.','أدخل عمراً بين ١٣ و١٠٠ سنة.'));
  if(!consent)consentSteps.push(tr('Confirm that you agree to save transcripts and feedback for 90 days.','أكّد موافقتك على حفظ النص والملاحظات لمدة ٩٠ يوماً.'));
  if(needsGuardian&&!guardian)consentSteps.push(tr('Confirm that your guardian has consented.','أكّد موافقة ولي أمرك.'));
  const reviewSteps=roleOK?consentSteps:[tr('Enter a role with at least 2 characters.','أدخل مسمى وظيفياً من حرفين على الأقل.'),...consentSteps];
  const back=()=>{if(screen==='hub'){if(router.canGoBack())router.back();else router.replace('/(app)');}else if(screen==='review')screenTo('setup');else void hub();};
  const done=session?.status==='completed',path=base+'/'+session?.session_id;
  const report=session?.latest_evaluation;
  const leaveCall=()=>{setInCall(false);if(session)void run(()=>open(session.session_id));};
  if(inCall&&session)return <InterviewCall key={session.session_id} sessionId={session.session_id} ar={ar} onExit={leaveCall} onCompleted={leaveCall}/>;
  return <SafeAreaView style={st.safe}><AppHeader title={tr('Interview studio','استوديو المقابلات')} onBack={back} subtitle={tr('Practice for your next opportunity','تدرّب لفرصتك القادمة')}/><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={st.page}>
    {busy&&<ActivityIndicator/>}{!!error&&<View style={st.card}><AppText accessibilityRole="alert">{error}</AppText>{btn(tr('Reload','إعادة التحميل'),()=>void run(session?()=>open(session.session_id):load))}</View>}
    {screen==='hub'&&<><View style={st.hero}>{body(tr('INTERVIEW PRACTICE','التدريب على المقابلات'))}{title(resumable?.target_job_role??tr('Practise your next interview','تدرّب على مقابلتك القادمة'))}{body(tr('A live conversation with your AI interviewer. Your camera is optional.','محادثة مباشرة مع المحاور الذكي. الكاميرا اختيارية.'))}
      {resumable?<><PrimaryButton label={tr('Resume interview','استئناف المقابلة')} onPress={()=>void run(()=>open(resumable.session_id))} disabled={busy}/>{btn(tr('Start new interview','بدء مقابلة جديدة'),()=>setup())}</>:<PrimaryButton label={tr('Start new interview','بدء مقابلة جديدة')} onPress={()=>setup()} disabled={busy}/>}</View>
    {title(tr('My interviews','مقابلاتي'))}{input(search,setSearch,tr('Filter by role, mode, status or date','تصفية حسب الدور أو الحالة أو التاريخ'))}
    {!rows.length&&!busy&&body(tr('Completed interviews and saved sessions will appear here.','ستظهر المقابلات المحفوظة هنا.'))}
    {rows.filter(s=>[s.target_job_role,s.interview_mode,s.status,s.updated_at].join(' ').toLowerCase().includes(search.toLowerCase())).map(s=><View style={st.card} key={s.session_id}>{title(s.target_job_role)}{body(`${new Date(s.updated_at).toLocaleDateString(locale.localeTag)} · ${s.status} · ${s.answered_turns_count} ${tr('answers','إجابات')}`)}{btn(s.status==='completed'?tr('View feedback','عرض الملاحظات'):tr('Continue interview','متابعة المقابلة'),()=>void run(()=>open(s.session_id)))}</View>)}
    {total>rows.length&&btn(tr('Load more','عرض المزيد'),()=>void run(async()=>{const p=await apiClient.request<{sessions:Summary[];total:number}>(base+`?limit=40&offset=${rows.length}`);setRows([...rows,...p.sessions]);setTotal(p.total);} ))}</>}
    {screen==='setup'&&<><View style={st.card}>{title(tr('1. Choose your role','١. اختر الدور'))}{body(tr('Select a suggestion or type any role. Your exact title will be saved.','اختر اقتراحاً أو اكتب أي مسمى وظيفي.'))}{input(role,s=>{setRole(s);setSource('custom');setOpp(null);},tr('Enter a role','اكتب المسمى الوظيفي'))}
    {source==='custom'&&roleOK&&body(tr(`Your interview will use “${role.trim()}”. No suggestion needed.`,`ستستخدم المقابلة المسمى «${role.trim()}». لا حاجة لاختيار اقتراح.`))}
    {roles.filter(r=>source!=='custom'||!role||r.title.toLowerCase().includes(role.toLowerCase())).map(r=>btn(`${r.title} · ${r.reason==='saved_opportunity'?tr('Saved opportunity','فرصة محفوظة'):r.reason==='preferred_role'?tr('Preferred role','دور مفضل'):tr('Career interest','اهتمام مهني')}`,()=>{setRole(r.title);setSource(r.opportunity_id?'opportunity':'suggested');setOpp(r.opportunity_id);},role===r.title))}{input(job,setJob,tr('Paste job description (optional)','ألصق وصف الوظيفة (اختياري)'),3000,true)}</View>
    <View style={st.card}>{btn(tr('CV evidence (optional)','أدلة السيرة الذاتية (اختياري)'),()=>showEvidence(!evidence),evidence)}{evidence&&<>{btn(tr('No CV','بدون سيرة ذاتية'),()=>void pickCV(''),!cv)}{cvs.map(d=>btn(`${d.original_filename} · ${new Date(d.created_at).toLocaleDateString(locale.localeTag)}`,()=>void run(()=>pickCV(d.document_id)),cv===d.document_id))}
    {facts.map(f=>btn(f.text,()=>setIds(x=>x.includes(f.fact_id)?x.filter(i=>i!==f.fact_id):[...x,f.fact_id]),ids.includes(f.fact_id)))}{cv&&!facts.length&&body(tr('No extracted evidence. Choose another CV or continue without it.','لا توجد معلومات مستخرجة. اختر سيرة أخرى أو تابع بدونها.'))}</>}</View>
    <View style={st.card}>{title(tr('2. Session preferences','٢. إعدادات الجلسة'))}<View style={st.row}>{btn(tr('Practice','تدريب'),()=>setMode('practice'),mode==='practice')}{btn(tr('Mock interview','محاكاة'),()=>setMode('realistic_mock'),mode==='realistic_mock',!!retry)}</View>
    <View style={st.row}>{['mixed','technical','behavioural','situational','role_specific'].map((f,i)=>btn(ar?['مختلطة','تقنية','سلوكية','موقف','مرتبطة بالدور'][i]!:f.replace('_',' '),()=>setFocus(f),focus===f))}</View><View style={st.row}>{[2,4,6].map(n=>btn(`${n} ${tr('main questions','أسئلة رئيسية')}`,()=>setLength(n),length===n))}</View>
    {body(tr('Interview language','لغة المقابلة'))}<View style={st.row}>{['en','ar'].map(l=>btn(l==='ar'?'العربية':'English',()=>setLang(l),lang===l))}</View>{body(tr('Feedback language','لغة الملاحظات'))}<View style={st.row}>{['en','ar'].map(l=>btn(l==='ar'?'العربية':'English',()=>setFeedback(l),feedback===l))}</View></View>
    <View style={st.card}>{title(tr('Consent and privacy','الموافقة والخصوصية'))}{input(age,setAge,tr('Age (13–100)','العمر (١٣–١٠٠)'),3)}{btn(tr('I consent to saving transcripts and feedback for 90 days','أوافق على حفظ النص والملاحظات لمدة ٩٠ يوماً'),()=>setConsent(!consent),consent)}{needsGuardian&&btn(tr('My guardian has consented','وافق ولي أمري'),()=>setGuardian(!guardian),guardian)}
    {btn(tr('Upload another CV (PDF or Word)','رفع سيرة أخرى (PDF أو Word)'),()=>void run(async()=>{const file=await DocumentPicker.getDocumentAsync({type:['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],copyToCacheDirectory:true});const a=file.assets?.[0];if(!a)return;const d=await onboardingApi.uploadSupportingCv({uri:a.uri,name:a.name,mimeType:a.mimeType??'application/pdf',age:years,studentConsent:consent,guardianConsent:guardian});await load();await pickCV(d.document_id);}),false,consentSteps.length>0)}</View>
    {reviewSteps.length>0&&<AppText variant="bodySmall" accessibilityLiveRegion="polite">{[tr('Before you review:','قبل مراجعة الإعدادات:'),...reviewSteps.map(step=>'• '+step)].join('\n')}</AppText>}
    <PrimaryButton label={tr('Review setup','مراجعة الإعدادات')} disabled={busy||reviewSteps.length>0} onPress={()=>screenTo('review')}/></>}
    {screen==='review'&&<View style={st.card}>{title(role)}{body(`${mode} · ${focus} · ${length} · ${lang.toUpperCase()} / ${feedback.toUpperCase()}`)}{body(cvs.find(d=>d.document_id===cv)?.original_filename??tr('No CV selected','لم يتم اختيار سيرة'))}{body(tr(`Approved CV items: ${ids.length}. Transcripts and feedback saved. No audio/video recording. Camera off.`,`عناصر السيرة المختارة: ${ids.length}. نحفظ النص والملاحظات فقط. الكاميرا مغلقة.`))}{!live&&body(tr('Live interviews are currently unavailable. Please try again later.','المقابلات المباشرة غير متاحة حالياً. حاول لاحقاً.'))}<InterviewPreflight ar={ar}/><PrimaryButton disabled={busy||!live} label={tr('Enter interview call','ادخل مكالمة المقابلة')} onPress={create}/></View>}
    {screen==='session'&&session&&<><View style={st.hero}>{title(session.target_job_role)}{body(`${session.interview_mode} · ${session.status} · ${session.answered_turns_count} ${tr('answered','إجابات')}`)}</View>
    {!done&&<View style={st.card}>{body(live?tr('Speak naturally with your AI interviewer. Completed answers are saved automatically.','تحدث مع المحاور الذكي. تُحفظ الإجابات المكتملة تلقائياً.'):tr('Live interviews are currently unavailable.','المقابلات المباشرة غير متاحة حالياً.'))}
      <PrimaryButton disabled={busy||!live} label={tr('Rejoin interview call','العودة إلى مكالمة المقابلة')} onPress={()=>void run(async()=>{if(session.status!=='active')await apiClient.request(path+'/state',{method:'POST',body:{action:'resume'}});setInCall(true);})}/></View>}
    {!done&&btn(tr('Finish and review answered questions','إنهاء ومراجعة الإجابات'),()=>Alert.alert(tr('Finish interview?','إنهاء المقابلة؟'),tr('Only confirmed answers are evaluated.','سيتم تقييم الإجابات المؤكدة فقط.'),[{text:tr('Cancel','إلغاء'),style:'cancel'},{text:tr('Finish','إنهاء'),onPress:()=>void run(async()=>{await apiClient.request(path+'/state',{method:'POST',body:{action:'finish'}});await open(session.session_id);})}]))}
    {done&&<><View style={st.card}>{title(tr('Whole-interview feedback','تقييم المقابلة كاملة'))}{report?<><AppText>{report.summary_feedback}</AppText>{[...report.strengths,...report.weaknesses,...report.cv_alignment_notes].map((x,i)=><AppText key={i} variant="bodySmall">• {x}</AppText>)}</>:body(tr('Your answers are saved. Generate the report when ready.','تم حفظ إجاباتك. يمكنك إنشاء التقرير.'))}{session.latest_coaching_plan?.improvement_steps.map((x,i)=><AppText key={i}>{x.action}</AppText>)}
    {(!report||!session.latest_coaching_plan)&&btn(tr('Generate feedback','إنشاء التقرير'),()=>void run(async()=>{await apiClient.request(path+'/coaching-plan',{method:'POST'});await open(session.session_id);}))}{btn(tr('Practise with this feedback','تدرّب بهذه الملاحظات'),()=>setup(session))}</View>
    {session.turns.filter(t=>t.answered_at).map((t,i)=><View key={t.turn_id} style={st.card}>{title(`${i+1}. ${t.question_text}`)}<AppText selectable>{t.student_answer_text}</AppText>{body(t.turn_evaluation.coaching_feedback??'')}{btn(tr('Retry this question in a new practice','أعد هذا السؤال في تدريب جديد'),()=>setup(session,t))}</View>)}</>}
    {btn(tr('Delete this interview','حذف المقابلة'),()=>Alert.alert(tr('Delete interview and report?','حذف المقابلة والتقرير؟'),tr('Your original CV will not be deleted.','لن تُحذف سيرتك الأصلية.'),[{text:tr('Cancel','إلغاء'),style:'cancel'},{text:tr('Delete','حذف'),style:'destructive',onPress:()=>void run(async()=>{await apiClient.request(path,{method:'DELETE'});setSession(null);screenTo('hub');await load();})}]))}</>}
  </ScrollView></SafeAreaView>;
}
const st=StyleSheet.create({safe:{flex:1,backgroundColor:c.background},page:{padding:16,gap:14},hero:{padding:20,gap:10,borderRadius:18,backgroundColor:c.softSage},card:{padding:16,gap:10,borderWidth:1,borderRadius:16,borderColor:c.border,backgroundColor:c.surface},input:{borderWidth:1,borderRadius:10,borderColor:c.border,minHeight:46,padding:10,color:c.textPrimary},row:{flexDirection:'row',flexWrap:'wrap',gap:6}});
