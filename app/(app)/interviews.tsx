import { MasariLiveAudio } from '@/modules/masari-live-audio';
import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  LoadingSkeleton,
  PrimaryButton,
  SearchBar,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import { awardEligibleActivityEnergy } from '@/features/home/CareerActivityScreen';
import InterviewCall from '@/features/interview/InterviewCall';
import InterviewPreflight from '@/features/interview/InterviewPreflight';
import { useAppLocale } from '@/hooks/useAppLocale';
import { apiClient } from '@/services/apiClient';
import { onboardingApi } from '@/services/onboardingApi';
import { masariColors as c, masariRadii, masariShadows, resolveSansFontFamily } from '@/styles/tokens';

const base = '/api/v1/interviews';
type Role = { title: string; reason: string; opportunity_id: string | null };
type CV = { document_id: string; original_filename: string; created_at: string };
type Fact = { fact_id: string; text: string; category: string };
type Turn = {
  turn_id: string;
  question_text: string;
  student_answer_text: string;
  practice_hint: string;
  answered_at: string | null;
  turn_evaluation: { coaching_feedback?: string };
};
type Summary = {
  session_id: string;
  target_job_role: string;
  status: string;
  updated_at: string;
  language: string;
  interview_mode: string;
  answered_turns_count: number;
};
type Session = Summary & {
  checkpoint_state: { partial_transcript_buffer?: string };
  turns: Turn[];
  planned_questions: number;
  latest_evaluation: null | {
    summary_feedback: string;
    strengths: string[];
    weaknesses: string[];
    cv_alignment_notes: string[];
  };
  latest_coaching_plan: null | { improvement_steps: { action: string }[] };
};

export default function InterviewRoute(): React.JSX.Element | null {
  const { session } = useAuth();
  return session?.uid ? <Workspace key={session.uid} /> : null;
}

function Workspace(): React.JSX.Element {
  const { session: authSession } = useAuth();
  const qc = useQueryClient();
  const locale = useAppLocale();
  const ar = locale.isRTL;
  const router = useRouter();
  const tr = (en: string, arabic: string) => (ar ? arabic : en);

  const [screen, screenTo] = useState<'hub' | 'setup' | 'review' | 'session'>('hub');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [roles, setRoles] = useState<Role[]>([]);
  const [live, setLive] = useState(false);
  const [cvs, setCvs] = useState<CV[]>([]);
  const [rows, setRows] = useState<Summary[]>([]);
  const [total, setTotal] = useState(0);
  const [role, setRole] = useState('');
  const [source, setSource] = useState('custom');
  const [opp, setOpp] = useState<string | null>(null);
  const [job, setJob] = useState('');
  const [cv, setCV] = useState('');
  const [facts, setFacts] = useState<Fact[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [age, setAge] = useState('');
  const [guardian, setGuardian] = useState(false);
  const [consent, setConsent] = useState(false);
  const [mode, setMode] = useState('practice');
  const [focus, setFocus] = useState('mixed');
  const [length, setLength] = useState(4);
  const [lang, setLang] = useState<string>(locale.language);
  const [feedback, setFeedback] = useState<string>(locale.language);
  const [session, setSession] = useState<Session | null>(null);
  const [prior, setPrior] = useState<string | null>(null);
  const [retry, setRetry] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [inCall, setInCall] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [evidence, showEvidence] = useState(false);

  const resumable = rows.find((row) => row.status === 'active' || row.status === 'paused');
  const ageDigits = age
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
  const years = Number(ageDigits);
  const [gate] = useState(() => new Set<string>());

  const load = useCallback(async () => {
    const [hist, opt, docs] = await Promise.all([
      apiClient.request<{ sessions: Summary[]; total: number }>(base + '?limit=40'),
      apiClient.request<{ roles: Role[]; live_voice: boolean }>(base + '/setup-options'),
      apiClient.request<{ documents: CV[] }>('/api/v1/cvs'),
    ]);
    setRows(hist.sessions);
    setTotal(hist.total);
    setRoles(opt.roles);
    setLive(MasariLiveAudio.isAvailable() && opt.live_voice);
    setCvs(docs.documents);
  }, []);

  const run = useCallback(
    async (fn: () => Promise<void>) => {
      if (gate.has('pending')) return;
      gate.add('pending');
      setBusy(true);
      setError('');
      try {
        await fn();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unavailable');
      } finally {
        gate.delete('pending');
        setBusy(false);
      }
    },
    [gate],
  );

  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => {
      if (mounted) void run(load);
    });
    return () => {
      mounted = false;
    };
  }, [load, run]);

  const pickCV = async (id: string) => {
    if (!id) {
      setCV('');
      setFacts([]);
      setIds([]);
      return;
    }
    const r = await apiClient.request<{ extracted_facts: Fact[] }>(`/api/v1/cvs/${id}`);
    const allowed = r.extracted_facts.slice(0, 14);
    setCV(id);
    setFacts(allowed);
    setIds(allowed.map((f) => f.fact_id));
  };

  const open = async (id: string) => {
    const s = await apiClient.request<Session>(base + '/' + id);
    setSession(s);
    screenTo('session');
  };

  const hub = () =>
    run(async () => {
      screenTo('hub');
      setSession(null);
      await load();
    });

  const setup = (old?: Session, turn?: Turn) => {
    showEvidence(false);
    setRole(old?.target_job_role ?? '');
    setSource('custom');
    setOpp(null);
    setJob('');
    setCV('');
    setFacts([]);
    setIds([]);
    setConsent(false);
    setGuardian(false);
    setPrior(old?.session_id ?? null);
    setRetry(turn?.turn_id ?? null);
    setMode('practice');
    setError('');
    screenTo('setup');
  };

  const create = () =>
    run(async () => {
      const s = await apiClient.request<Session>(base, {
        method: 'POST',
        body: {
          target_profession: role.trim(),
          target_job_role: role.trim(),
          role_source: source,
          feedback_language: feedback,
          job_description: job,
          prior_session_id: prior,
          retry_turn_id: retry,
          experience_level: 'student_entry',
          interview_mode: mode,
          interview_type: focus,
          language: lang,
          planned_questions: length,
          linked_opportunity_id: opp,
          linked_cv_document_id: cv || null,
          selected_cv_fact_ids: ids,
          student_age: years,
          student_consent: consent,
          guardian_consent: guardian,
          record_audio_consent: false,
        },
        timeoutMs: 95000,
      });
      setSession(s);
      screenTo('session');
      setInCall(true);
    });

  const ageOK = /^\d{2,3}$/.test(ageDigits) && years >= 13 && years <= 100;
  const needsGuardian = ageOK && years < 18;
  const roleOK = role.trim().length >= 2;
  const consentSteps: string[] = [];
  if (!ageOK) consentSteps.push(tr('Enter an age from 13 to 100.', 'أدخل عمراً بين 13 و100 سنة.'));
  if (!consent)
    consentSteps.push(
      tr(
        'Confirm that you agree to save transcripts and feedback for 90 days.',
        'أكّد موافقتك على حفظ النص والملاحظات لمدة 90 يوماً.',
      ),
    );
  if (needsGuardian && !guardian)
    consentSteps.push(tr('Confirm that your guardian has consented.', 'أكّد موافقة ولي أمرك.'));
  const reviewSteps = roleOK
    ? consentSteps
    : [tr('Enter a role with at least 2 characters.', 'أدخل مسمى وظيفياً من حرفين على الأقل.'), ...consentSteps];

  const back = () => {
    if (screen === 'hub') {
      if (router.canGoBack()) router.back();
      else router.replace('/(app)');
    } else if (screen === 'review') {
      screenTo('setup');
    } else {
      void hub();
    }
  };

  const done = session?.status === 'completed';
  const path = base + '/' + session?.session_id;
  const report = session?.latest_evaluation;

  useEffect(() => {
    if (authSession?.uid && session?.session_id && done) {
      void awardEligibleActivityEnergy(authSession.uid, qc, {
        activityId: `interview:${session.session_id}`,
        kind: 'mock_interview',
        titleEn: `Mock interview: ${session.target_job_role}`,
        titleAr: `مقابلة تجريبية: ${session.target_job_role}`,
      });
    }
  }, [authSession?.uid, done, qc, session?.session_id, session?.target_job_role]);

  const leaveCall = () => {
    setInCall(false);
    if (session) void run(() => open(session.session_id));
  };

  if (inCall && session) {
    return (
      <InterviewCall
        key={session.session_id}
        sessionId={session.session_id}
        ar={ar}
        cameraEnabled={cameraEnabled}
        setCameraEnabled={setCameraEnabled}
        onExit={leaveCall}
        onCompleted={leaveCall}
      />
    );
  }

  const renderInput = (
    value: string,
    onChange: (v: string) => void,
    label: string,
    max = 140,
    multi = false,
  ) => (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      placeholderTextColor={c.textSecondary}
      value={value}
      onChangeText={onChange}
      multiline={multi}
      editable={!busy}
      maxLength={max}
      style={[
        st.input,
        {
          textAlign: locale.textAlignStart,
          fontFamily: resolveSansFontFamily('400', ar),
        },
        multi ? st.multiInput : null,
      ]}
    />
  );

  const filteredRows = rows.filter((s) =>
    [s.target_job_role, s.interview_mode, s.status, s.updated_at]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={st.safe}>
      <AppHeader
        title={tr('Interview studio', 'استوديو المقابلات')}
        onBack={back}
        subtitle={tr('Practice for your next opportunity', 'تدرّب لفرصتك القادمة')}
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={st.page}>
        {busy && rows.length === 0 ? <LoadingSkeleton rows={2} /> : null}
        {error ? (
          <ErrorState
            title={tr('Unable to load', 'تعذّر التحميل')}
            message={error}
            retryLabel={tr('Reload', 'إعادة التحميل')}
            onRetry={() => void run(session ? () => open(session.session_id) : load)}
          />
        ) : null}

        {screen === 'hub' && (
          <>
            <View style={[st.hero, masariShadows.card]}>
              <View style={[st.rowBetween, { flexDirection: locale.rowDirection }]}>
                <StatusBadge tone="primary" icon="mic-outline" label={tr('INTERVIEW PRACTICE', 'التدريب على المقابلات')} />
                {resumable ? (
                  <StatusBadge tone="warning" label={tr('In progress', 'قيد التقدّم')} />
                ) : null}
              </View>
              <AppText variant="title" weight="700" style={{ textAlign: locale.textAlignStart }}>
                {resumable?.target_job_role ?? tr('Practise your next interview', 'تدرّب على مقابلتك القادمة')}
              </AppText>
              <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                {!MasariLiveAudio.isAvailable() ? tr(
                  'Use the mobile app for live interviews. You can review past interviews here.',
                  'استخدم تطبيق الهاتف للمقابلات المباشرة. يمكنك مراجعة المقابلات السابقة هنا.',
                ) : tr(
                  'A live conversation with your AI interviewer. Your camera is optional.',
                  'محادثة مباشرة مع المحاور. الكاميرا اختيارية.',
                )}
              </AppText>
              {resumable ? (
                <View style={st.gap8}>
                  <PrimaryButton
                    icon="play-outline"
                    label={tr('Resume interview', 'استئناف المقابلة')}
                    onPress={() => void run(() => open(resumable.session_id))}
                    disabled={busy}
                  />
                  <SecondaryButton
                    icon="add-outline"
                    label={tr('Start new interview', 'بدء مقابلة جديدة')}
                    onPress={() => setup()}
                    disabled={busy || !MasariLiveAudio.isAvailable()}
                  />
                </View>
              ) : (
                <PrimaryButton
                  icon="mic-outline"
                  label={tr('Start new interview', 'بدء مقابلة جديدة')}
                  onPress={() => setup()}
                  disabled={busy || !MasariLiveAudio.isAvailable()}
                />
              )}
            </View>

            <SectionHeader title={tr('My interviews', 'مقابلاتي')} />
            <SearchBar
              value={search}
              onChangeText={setSearch}
              placeholder={tr('Filter by role, mode, status or date', 'تصفية حسب الدور أو الحالة أو التاريخ')}
            />

            {!rows.length && !busy ? (
              <EmptyState
                icon="briefcase-outline"
                title={tr('No interviews yet', 'لا توجد مقابلات بعد')}
                description={tr(
                  'Completed interviews and saved sessions will appear here.',
                  'ستظهر المقابلات المحفوظة هنا.',
                )}
              />
            ) : null}

            {filteredRows.map((s) => (
              <View style={[st.card, masariShadows.card]} key={s.session_id}>
                <View style={[st.rowBetween, { flexDirection: locale.rowDirection }]}>
                  <AppText variant="subtitle" weight="700" style={{ flex: 1, textAlign: locale.textAlignStart }}>
                    {s.target_job_role}
                  </AppText>
                  <StatusBadge
                    tone={s.status === 'completed' ? 'success' : 'primary'}
                    label={s.status}
                  />
                </View>
                <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                  {`${new Date(s.updated_at).toLocaleDateString(locale.localeTag)} · ${s.interview_mode} · ${s.answered_turns_count} ${tr('answers', 'إجابات')}`}
                </AppText>
                <SecondaryButton
                  compact
                  icon={s.status === 'completed' ? 'document-text-outline' : 'play-outline'}
                  label={s.status === 'completed' ? tr('View feedback', 'عرض الملاحظات') : tr('Continue interview', 'متابعة المقابلة')}
                  onPress={() => void run(() => open(s.session_id))}
                  disabled={busy}
                />
              </View>
            ))}

            {total > rows.length ? (
              <SecondaryButton
                label={tr('Load more', 'عرض المزيد')}
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    const p = await apiClient.request<{ sessions: Summary[]; total: number }>(
                      base + `?limit=40&offset=${rows.length}`,
                    );
                    setRows([...rows, ...p.sessions]);
                    setTotal(p.total);
                  })
                }
              />
            ) : null}
          </>
        )}

        {screen === 'setup' && (
          <>
            <View style={[st.card, masariShadows.card]}>
              <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
                {tr('1. Choose your role', '1. اختر الدور')}
              </AppText>
              <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                {tr(
                  'Select a suggestion or type any role. Your exact title will be saved.',
                  'اختر اقتراحاً أو اكتب أي مسمى وظيفي.',
                )}
              </AppText>
              {renderInput(
                role,
                (s) => {
                  setRole(s);
                  setSource('custom');
                  setOpp(null);
                },
                tr('Enter a role', 'اكتب المسمى الوظيفي'),
              )}
              {source === 'custom' && roleOK ? (
                <AppText variant="caption" style={{ color: c.primary, textAlign: locale.textAlignStart }}>
                  {tr(
                    `Your interview will use “${role.trim()}”. No suggestion needed.`,
                    `ستستخدم المقابلة المسمى «${role.trim()}». لا حاجة لاختيار اقتراح.`,
                  )}
                </AppText>
              ) : null}
              <View style={[st.row, { flexDirection: locale.rowDirection }]}>
                {roles
                  .filter((r) => source !== 'custom' || !role || r.title.toLowerCase().includes(role.toLowerCase()))
                  .map((r) => (
                    <FilterChip
                      key={`${r.title}-${r.reason}`}
                      selected={role === r.title}
                      label={`${r.title} · ${
                        r.reason === 'saved_opportunity'
                          ? tr('Saved opportunity', 'فرصة محفوظة')
                          : r.reason === 'preferred_role'
                            ? tr('Preferred role', 'دور مفضل')
                            : tr('Career interest', 'اهتمام مهني')
                      }`}
                      onPress={() => {
                        setRole(r.title);
                        setSource(r.opportunity_id ? 'opportunity' : 'suggested');
                        setOpp(r.opportunity_id);
                      }}
                    />
                  ))}
              </View>
              {renderInput(job, setJob, tr('Paste job description (optional)', 'ألصق وصف الوظيفة (اختياري)'), 3000, true)}
            </View>

            <View style={[st.card, masariShadows.card]}>
              <SecondaryButton
                compact
                icon={evidence ? 'chevron-up' : 'document-attach-outline'}
                label={tr('CV evidence (optional)', 'أدلة السيرة الذاتية (اختياري)')}
                onPress={() => showEvidence(!evidence)}
              />
              {evidence && (
                <View style={st.gap8}>
                  <View style={[st.row, { flexDirection: locale.rowDirection }]}>
                    <FilterChip
                      selected={!cv}
                      label={tr('No CV', 'بدون سيرة ذاتية')}
                      onPress={() => void pickCV('')}
                    />
                    {cvs.map((d) => (
                      <FilterChip
                        key={d.document_id}
                        selected={cv === d.document_id}
                        label={`${d.original_filename} · ${new Date(d.created_at).toLocaleDateString(locale.localeTag)}`}
                        onPress={() => void run(() => pickCV(d.document_id))}
                      />
                    ))}
                  </View>
                  {facts.length > 0 ? (
                    <View style={[st.row, { flexDirection: locale.rowDirection }]}>
                      {facts.map((f) => (
                        <FilterChip
                          key={f.fact_id}
                          selected={ids.includes(f.fact_id)}
                          label={f.text}
                          onPress={() =>
                            setIds((x) =>
                              x.includes(f.fact_id) ? x.filter((i) => i !== f.fact_id) : [...x, f.fact_id],
                            )
                          }
                        />
                      ))}
                    </View>
                  ) : null}
                  {cv && !facts.length ? (
                    <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                      {tr(
                        'No extracted evidence. Choose another CV or continue without it.',
                        'لا توجد معلومات مستخرجة. اختر سيرة أخرى أو تابع بدونها.',
                      )}
                    </AppText>
                  ) : null}
                </View>
              )}
            </View>

            <View style={[st.card, masariShadows.card]}>
              <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
                {tr('2. Session preferences', '2. إعدادات الجلسة')}
              </AppText>
              <View style={[st.row, { flexDirection: locale.rowDirection }]}>
                <FilterChip
                  selected={mode === 'practice'}
                  label={tr('Practice', 'تدريب')}
                  onPress={() => setMode('practice')}
                />
                {!retry ? (
                  <FilterChip
                    selected={mode === 'realistic_mock'}
                    label={tr('Mock interview', 'محاكاة')}
                    onPress={() => setMode('realistic_mock')}
                  />
                ) : null}
              </View>
              <View style={[st.row, { flexDirection: locale.rowDirection }]}>
                {(['mixed', 'technical', 'behavioural', 'situational', 'role_specific'] as const).map((f, i) => (
                  <FilterChip
                    key={f}
                    selected={focus === f}
                    label={ar ? ['مختلطة', 'تقنية', 'سلوكية', 'موقف', 'مرتبطة بالدور'][i]! : f.replace('_', ' ')}
                    onPress={() => setFocus(f)}
                  />
                ))}
              </View>
              <View style={[st.row, { flexDirection: locale.rowDirection }]}>
                {[2, 4, 6].map((n) => (
                  <FilterChip
                    key={n}
                    selected={length === n}
                    label={`${n} ${tr('main questions', 'أسئلة رئيسية')}`}
                    onPress={() => setLength(n)}
                  />
                ))}
              </View>
              <AppText variant="bodySmall" weight="600" style={{ textAlign: locale.textAlignStart }}>
                {tr('Interview language', 'لغة المقابلة')}
              </AppText>
              <View style={[st.row, { flexDirection: locale.rowDirection }]}>
                {['en', 'ar'].map((l) => (
                  <FilterChip
                    key={l}
                    selected={lang === l}
                    label={l === 'ar' ? 'العربية' : 'English'}
                    onPress={() => setLang(l)}
                  />
                ))}
              </View>
              <AppText variant="bodySmall" weight="600" style={{ textAlign: locale.textAlignStart }}>
                {tr('Feedback language', 'لغة الملاحظات')}
              </AppText>
              <View style={[st.row, { flexDirection: locale.rowDirection }]}>
                {['en', 'ar'].map((l) => (
                  <FilterChip
                    key={l}
                    selected={feedback === l}
                    label={l === 'ar' ? 'العربية' : 'English'}
                    onPress={() => setFeedback(l)}
                  />
                ))}
              </View>
            </View>

            <View style={[st.card, masariShadows.card]}>
              <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
                {tr('Consent and privacy', 'الموافقة والخصوصية')}
              </AppText>
              {renderInput(age, setAge, tr('Age (13–100)', 'العمر (13–100)'), 3)}
              <FilterChip
                selected={consent}
                label={tr('I consent to saving transcripts and feedback for 90 days', 'أوافق على حفظ النص والملاحظات لمدة 90 يوماً')}
                onPress={() => setConsent(!consent)}
              />
              {needsGuardian ? (
                <FilterChip
                  selected={guardian}
                  label={tr('My guardian has consented', 'وافق ولي أمري')}
                  onPress={() => setGuardian(!guardian)}
                />
              ) : null}
              <SecondaryButton
                compact
                icon="cloud-upload-outline"
                label={tr('Upload another CV (PDF or Word)', 'رفع سيرة أخرى (PDF أو Word)')}
                disabled={busy || consentSteps.length > 0}
                onPress={() =>
                  void run(async () => {
                    const file = await DocumentPicker.getDocumentAsync({
                      type: [
                        'application/pdf',
                        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                      ],
                      copyToCacheDirectory: true,
                    });
                    const a = file.assets?.[0];
                    if (!a) return;
                    const d = await onboardingApi.uploadSupportingCv({
                      uri: a.uri,
                      name: a.name,
                      mimeType: a.mimeType ?? 'application/pdf',
                      age: years,
                      studentConsent: consent,
                      guardianConsent: guardian,
                    });
                    await load();
                    await pickCV(d.document_id);
                  })
                }
              />
            </View>

            {reviewSteps.length > 0 ? (
              <View style={st.noticeBox}>
                <AppText variant="bodySmall" accessibilityLiveRegion="polite" style={{ textAlign: locale.textAlignStart }}>
                  {[tr('Before you review:', 'قبل مراجعة الإعدادات:'), ...reviewSteps.map((step) => '• ' + step)].join('\n')}
                </AppText>
              </View>
            ) : null}

            <PrimaryButton
              label={tr('Review setup', 'مراجعة الإعدادات')}
              disabled={busy || reviewSteps.length > 0}
              onPress={() => screenTo('review')}
            />
          </>
        )}

        {screen === 'review' && (
          <View style={[st.card, masariShadows.card]}>
            <AppText variant="title" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {role}
            </AppText>
            <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
              {`${mode} · ${focus} · ${length} · ${lang.toUpperCase()} / ${feedback.toUpperCase()}`}
            </AppText>
            <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              {cvs.find((d) => d.document_id === cv)?.original_filename ?? tr('No CV selected', 'لم يتم اختيار سيرة')}
            </AppText>
            <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
              {tr(
                `Approved CV items: ${ids.length}. Transcripts and feedback are saved; audio and video are not recorded. Allow camera access to see yourself during the call, or continue by voice only.`,
                `عناصر السيرة المختارة: ${ids.length}. نحفظ النص والملاحظات ولا نسجّل الصوت أو الفيديو. يمكنك السماح بالكاميرا لرؤية صورتك أثناء المكالمة، أو المتابعة بالصوت فقط.`,
              )}
            </AppText>
            {!live ? (
              <AppText variant="bodySmall" style={{ color: c.warning, textAlign: locale.textAlignStart }}>
                {tr(
                  'Live interviews are currently unavailable. Please try again later.',
                  'المقابلات المباشرة غير متاحة حالياً. حاول لاحقاً.',
                )}
              </AppText>
            ) : null}
            {live && <InterviewPreflight ar={ar} setCallCamera={setCameraEnabled} />}
            <PrimaryButton
              icon="call-outline"
              disabled={busy || !live}
              loading={busy}
              label={tr('Enter interview call', 'ادخل مكالمة المقابلة')}
              onPress={create}
            />
          </View>
        )}

        {screen === 'session' && session && (
          <>
            <View style={[st.hero, masariShadows.card]}>
              <View style={[st.rowBetween, { flexDirection: locale.rowDirection }]}>
                <AppText variant="title" weight="700" style={{ flex: 1, textAlign: locale.textAlignStart }}>
                  {session.target_job_role}
                </AppText>
                <StatusBadge tone={done ? 'success' : 'primary'} label={session.status} />
              </View>
              <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                {`${session.interview_mode} · ${session.answered_turns_count} ${tr('answered', 'إجابات')}`}
              </AppText>
            </View>

            {!done ? (
              <View style={[st.card, masariShadows.card]}>
                <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                  {live
                    ? tr(
                        'Speak naturally with your AI interviewer. Completed answers are saved automatically.',
                        'تحدث مع المحاور. تُحفظ الإجابات المكتملة تلقائياً.',
                      )
                    : tr(
                        'Live interviews are currently unavailable.',
                        'المقابلات المباشرة غير متاحة حالياً.',
                      )}
                </AppText>
                <PrimaryButton
                  icon="call-outline"
                  disabled={busy || !live}
                  label={tr('Rejoin interview call', 'العودة إلى مكالمة المقابلة')}
                  onPress={() =>
                    void run(async () => {
                      if (session.status !== 'active') {
                        await apiClient.request(path + '/state', { method: 'POST', body: { action: 'resume' } });
                      }
                      setInCall(true);
                    })
                  }
                />
                <SecondaryButton
                  compact
                  icon="checkmark-done-outline"
                  label={tr('Finish and review answered questions', 'إنهاء ومراجعة الإجابات')}
                  onPress={() =>
                    Alert.alert(
                      tr('Finish interview?', 'إنهاء المقابلة؟'),
                      tr('Only confirmed answers are evaluated.', 'سيتم تقييم الإجابات المؤكدة فقط.'),
                      [
                        { text: tr('Cancel', 'إلغاء'), style: 'cancel' },
                        {
                          text: tr('Finish', 'إنهاء'),
                          onPress: () =>
                            void run(async () => {
                              await apiClient.request(path + '/state', { method: 'POST', body: { action: 'finish' } });
                              await open(session.session_id);
                            }),
                        },
                      ],
                    )
                  }
                />
              </View>
            ) : (
              <>
                <View style={[st.card, masariShadows.card]}>
                  <View style={[st.rowBetween, { flexDirection: locale.rowDirection }]}>
                    <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
                      {tr('Whole-interview feedback', 'تقييم المقابلة كاملة')}
                    </AppText>
                    <Ionicons name="analytics-outline" size={20} color={c.primary} />
                  </View>
                  {report ? (
                    <View style={st.gap8}>
                      <AppText style={{ textAlign: locale.textAlignStart }}>{report.summary_feedback}</AppText>
                      {[...report.strengths, ...report.weaknesses, ...report.cv_alignment_notes].map((x, i) => (
                        <AppText key={i} variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                          • {x}
                        </AppText>
                      ))}
                    </View>
                  ) : (
                    <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                      {tr('Your answers are saved. Generate the report when ready.', 'تم حفظ إجاباتك. يمكنك إنشاء التقرير.')}
                    </AppText>
                  )}
                  {session.latest_coaching_plan?.improvement_steps.map((x, i) => (
                    <AppText key={i} variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                      • {x.action}
                    </AppText>
                  ))}
                  {!report || !session.latest_coaching_plan ? (
                    <PrimaryButton
                      compact
                      icon="sparkles-outline"
                      label={tr('Generate feedback', 'إنشاء التقرير')}
                      disabled={busy}
                      onPress={() =>
                        void run(async () => {
                          await apiClient.request(path + '/coaching-plan', { method: 'POST' });
                          await open(session.session_id);
                        })
                      }
                    />
                  ) : null}
                  <SecondaryButton
                    compact
                    icon="refresh-outline"
                    label={tr('Practise with this feedback', 'تدرّب بهذه الملاحظات')}
                    disabled={!MasariLiveAudio.isAvailable()}
                    onPress={() => setup(session)}
                  />
                </View>

                {session.turns
                  .filter((t) => t.answered_at)
                  .map((t, i) => (
                    <View key={t.turn_id} style={[st.card, masariShadows.card]}>
                      <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
                        {`${i + 1}. ${t.question_text}`}
                      </AppText>
                      <AppText selectable style={{ textAlign: locale.textAlignStart }}>
                        {t.student_answer_text}
                      </AppText>
                      {t.turn_evaluation.coaching_feedback ? (
                        <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                          {t.turn_evaluation.coaching_feedback}
                        </AppText>
                      ) : null}
                      <SecondaryButton
                        compact
                        icon="repeat-outline"
                        label={tr('Retry this question in a new practice', 'أعد هذا السؤال في تدريب جديد')}
                        disabled={!MasariLiveAudio.isAvailable()}
                        onPress={() => setup(session, t)}
                      />
                    </View>
                  ))}
              </>
            )}

            <SecondaryButton
              destructive
              icon="trash-outline"
              label={tr('Delete this interview', 'حذف المقابلة')}
              onPress={() =>
                Alert.alert(
                  tr('Delete interview and report?', 'حذف المقابلة والتقرير؟'),
                  tr('Your original CV will not be deleted.', 'لن تُحذف سيرتك الأصلية.'),
                  [
                    { text: tr('Cancel', 'إلغاء'), style: 'cancel' },
                    {
                      text: tr('Delete', 'حذف'),
                      style: 'destructive',
                      onPress: () =>
                        void run(async () => {
                          await apiClient.request(path, { method: 'DELETE' });
                          setSession(null);
                          screenTo('hub');
                          await load();
                        }),
                    },
                  ],
                )
              }
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  page: {
    padding: 18,
    paddingBottom: 32,
    gap: 14,
    maxWidth: 700,
    width: '100%',
    alignSelf: 'center',
  },
  hero: {
    padding: 18,
    gap: 10,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.softSage,
  },
  card: {
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderRadius: masariRadii.lg,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  rowBetween: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gap8: { gap: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    borderColor: c.border,
    backgroundColor: c.background,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: c.textPrimary,
  },
  multiInput: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  row: { flexWrap: 'wrap', gap: 8 },
  noticeBox: {
    padding: 14,
    borderRadius: masariRadii.md,
    backgroundColor: c.warningBg,
    borderWidth: 1,
    borderColor: c.warningBorder,
  },
});
