import { appLogger } from '@/utils/logger';
import { requestFailureMessage } from '@/utils/requestFailureMessage';
import { downloadBlob } from '@/utils/browserDownload';
import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import WebMaterialPreview from './WebMaterialPreview';
import React, { useEffect, useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {
  AppHeader,
  AppText,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { apiClient, ApiClientError } from '@/services/apiClient';

const useCopy = () => {
  const { isRTL } = useAppLocale();
  return (en: string, ar: string) => (isRTL ? ar : en);
};
function Page({ title, children }: React.PropsWithChildren<{ title: string }>) {
  const router = useRouter();
  const c = useCopy();
  return (
    <ScreenContainer scrollable>
      <AppHeader
        title={title}
        backLabel={c('Back', 'رجوع')}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(app)')
        }
      />
      <View style={{ padding: 16, gap: 14 }}>{children}</View>
    </ScreenContainer>
  );
}
class SharingUnavailable extends Error {}

function Failure({ error }: { error: unknown }) {
  const { language } = useAppLocale();
  useEffect(() => {
    if (error && !(error instanceof SharingUnavailable)) {
      const status = error instanceof ApiClientError ? error.status : 'unknown';
      appLogger.warn(`[MasariLearning] request_failed status=${status}`);
    }
  }, [error]);
  if (!error) return null;
  return <AppText accessibilityRole="alert">{error instanceof SharingUnavailable ? error.message : requestFailureMessage(language)}</AppText>;
}

export function FreeLesson() {
  const c = useCopy();
  const [answer, setAnswer] = useState<number>();
  return (
    <Page title={c('Free lesson', 'درس مجاني')}>
      <AppText variant="subtitle">
        {c('Turn a skill into evidence', 'حوّل مهارتك إلى دليل')}
      </AppText>
      <AppText>
        {c(
          'A hiring manager needs more than a list of skills. Describe a task, the action you took and an outcome you can support. Use a number only if you measured it.',
          'يحتاج مسؤول التوظيف إلى أكثر من قائمة مهارات. صف مهمة نفذتها والإجراء الذي اتخذته ونتيجة تستطيع إثباتها. لا تذكر رقماً إلا إذا قسته.',
        )}
      </AppText>
      <AppText>
        {c(
          'Example: I checked 40 inventory records against receipts and corrected three duplicate entries. This shows attention to detail without claiming responsibility for the whole team.',
          'مثال: راجعت 40 سجل مخزون وطابقتها بالإيصالات وصححت ثلاثة قيود مكررة. هذا يوضح دقة العمل دون نسب إنجاز الفريق بأكمله إليك.',
        )}
      </AppText>
      <AppText weight="700">
        {c(
          'Which statement gives verifiable evidence?',
          'أي عبارة تقدم دليلاً يمكن التحقق منه؟',
        )}
      </AppText>
      {[
        c('I am an excellent communicator.', 'أنا ممتاز في التواصل.'),
        c(
          'I wrote a handover checklist and tested it with two teammates.',
          'أعددت قائمة لتسليم المهام واختبرتها مع زميلين.',
        ),
      ].map((label, i) => (
        <SecondaryButton key={i} label={label} onPress={() => setAnswer(i)} />
      ))}
      {answer !== undefined && (
        <AppText accessibilityLiveRegion="polite">
          {answer === 1
            ? c(
                'Correct. The checklist is an artifact and the trial is an observable action. Now write one example from your own experience.',
                'صحيح. القائمة مخرج ملموس والتجربة فعل يمكن ملاحظته. اكتب الآن مثالاً من تجربتك.',
              )
            : c(
                'Try again. A personal rating does not show what you did.',
                'حاول مجددًا. التقييم الشخصي لا يوضح ما فعلته.',
              )}
        </AppText>
      )}
    </Page>
  );
}

type Path = {
  path_id: string;
  career_title: string;
  status: string;
  topics: { topic_id: string; skill_name: string; progress_status: string }[];
};
export function LearningPaths() {
  const c = useCopy();
  const router = useRouter();
  const { session } = useAuth();
  const key = ['standalone-paths', session?.uid];
  const qc = useQueryClient();
  const base = '/api/v1/learning-paths';
  const paths = useQuery({
    queryKey: key,
    queryFn: () => apiClient.request<{ paths: Path[] }>(base),
    enabled: !!session,
  });
  const rec = useQuery({
    queryKey: ['path-careers', session?.uid],
    queryFn: async () => {
      try {
        return (
          await apiClient.request<{
            recommendations: { career_id: string; title: string }[];
          }>('/api/v1/career-discovery/recommendations')
        ).recommendations;
      } catch (e) {
        if (e instanceof ApiClientError && e.status === 404) return [];
        throw e;
      }
    },
    enabled: !!session,
  });
  const discover = useMutation({
    mutationFn: () =>
      apiClient.request<{
        recommendations: { career_id: string; title: string }[];
        catalogue_notice?: string;
        follow_up_questions?: string[];
      }>('/api/v1/career-discovery/analyze', {
        method: 'POST',
        body: {},
        timeoutMs: 90000,
      }),
    onSuccess: (data) =>
      qc.setQueryData(['path-careers', session?.uid], data.recommendations),
  });
  const save = useMutation({
    mutationFn: (args: {
      url: string;
      body: Record<string, string>;
      method: 'POST' | 'PATCH';
    }) => apiClient.request(args.url, { method: args.method, body: args.body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  return (
    <Page title={c('Learning paths', 'مسارات التعلم')}>
      <AppText>
        {c(
          'Create a path from your career recommendations, then track each skill as you study.',
          'أنشئ مساراً من توصياتك المهنية وتابع تقدمك في كل مهارة.',
        )}
      </AppText>
      <SecondaryButton
        disabled={discover.isPending}
        label={c(
          'Find career paths for my profile',
          'اكتشف المسارات المناسبة لملفي',
        )}
        onPress={() =>
          Alert.alert(
            c('Analyse your saved profile?', 'تحليل ملفك المحفوظ؟'),
            c(
              'This uses your career analysis quota.',
              'يُحتسب هذا من رصيد التحليل المهني في حسابك.',
            ),
            [
              { text: c('Cancel', 'إلغاء'), style: 'cancel' },
              { text: c('Analyse', 'تحليل'), onPress: () => discover.mutate() },
            ],
          )
        }
      />
      {discover.data?.catalogue_notice ? (
        <AppText>{discover.data.catalogue_notice}</AppText>
      ) : null}
      {discover.data?.follow_up_questions?.map((q) => (
        <AppText key={q}>{q}</AppText>
      ))}
      <Failure
        error={paths.error || rec.error || save.error || discover.error}
      />
      {paths.isPending && <AppText>{c('Loading…', 'جارٍ التحميل…')}</AppText>}
      {rec.data?.map((r) => (
        <SecondaryButton
          key={r.career_id}
          disabled={save.isPending}
          label={c('Open path: ', 'افتح المسار: ') + r.title}
          onPress={() =>
            save.mutate({
              url: base,
              method: 'POST',
              body: { career_id: r.career_id },
            })
          }
        />
      ))}
      {!paths.data?.paths.length && !rec.data?.length && (
        <SecondaryButton
          label={c('Plan a personalised course', 'خطط لدورة مخصصة')}
          onPress={() => router.push('/(app)/learning-journey')}
        />
      )}
      {paths.data?.paths.map((p) => (
        <View key={p.path_id} style={{ gap: 8 }}>
          <AppText variant="subtitle">{p.career_title}</AppText>
          {p.topics.map((t) => (
            <SecondaryButton
              key={t.topic_id}
              disabled={save.isPending}
              label={
                (t.progress_status === 'completed' ? '✓ ' : '○ ') + t.skill_name
              }
              onPress={() =>
                save.mutate({
                  url: `${base}/${encodeURIComponent(p.path_id)}/topics/${encodeURIComponent(t.topic_id)}`,
                  method: 'PATCH',
                  body: {
                    status:
                      t.progress_status === 'completed'
                        ? 'in_progress'
                        : 'completed',
                  },
                })
              }
            />
          ))}
        </View>
      ))}
    </Page>
  );
}

type Lecture = { lecture_id: string; topic: string; status: string };
type Detail = Lecture & {
  latest_job?: {
    stage: string;
    status: string;
    progress_percent: number;
    error_message?: string;
  };
  artifacts: {
    artifact_id: string;
    artifact_type: string;
    media_type: string;
    filename?: string;
  }[];
};
export function LectureStudio() {
  const c = useCopy();
  const { language } = useAppLocale();
  const { session } = useAuth();
  const qc = useQueryClient();
  const [topic, setTopic] = useState('');
  const [id, select] = useState('');
  const base = '/api/v1/lectures';
  const url = `${base}/${encodeURIComponent(id)}`;
  const key = ['lecture-library', session?.uid];
  const dk = ['lecture-detail', session?.uid, id];
  const library = useQuery({
    queryKey: key,
    queryFn: () => apiClient.request<{ lectures: Lecture[] }>(base),
    enabled: !!session,
  });
  const detail = useQuery({
    queryKey: dk,
    queryFn: () => apiClient.request<Detail>(url),
    enabled: !!id && !!session,
    refetchInterval: (q) =>
      [
        'queued',
        'generating_script',
        'generating_slides',
        'generating_audio',
        'generating_video',
        'assembling',
        'validating',
      ].includes(q.state.data?.latest_job?.status ?? '')
        ? 5000
        : false,
  });
  const jobFailed = detail.data?.latest_job?.status === 'failed' || !!detail.data?.latest_job?.error_message;
  useEffect(() => {
    if (jobFailed) appLogger.warn('[MasariLearning] lecture_job_failed');
  }, [jobFailed, id]);
  const save = useMutation({
    mutationFn: async (action: 'create' | 'generate' | 'cancel') => {
      if (action === 'create') {
        const d = await apiClient.request<Lecture>(base, {
          method: 'POST',
          body: { topic: topic.trim(), language },
        });
        select(d.lecture_id);
        setTopic('');
      } else
        await apiClient.request(`${url}/${action}`, {
          method: 'POST',
          ...(action === 'generate' ? { body: { confirm_cost: true } } : {}),
        });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: key }),
        qc.invalidateQueries({ queryKey: dk }),
      ]);
    },
  });
  const open = useMutation({
    mutationFn: async (a: Detail['artifacts'][number]) => {
      const ext =
        (
          {
            'video/mp4': 'mp4',
            'application/pdf': 'pdf',
            'audio/wav': 'wav',
            'image/png': 'png',
            'application/json': 'json',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation':
              'pptx',
          } as Record<string, string>
        )[a.media_type] ?? 'bin';
      const filename = `lecture-${encodeURIComponent(a.artifact_id)}.${ext}`;
      if (Platform.OS === 'web') {
        downloadBlob(await apiClient.downloadLectureBlob(id, a.artifact_id), filename);
        return;
      }
      if (!FS.cacheDirectory || !(await Sharing.isAvailableAsync()))
        throw new SharingUnavailable(
          c('File sharing is unavailable.', 'مشاركة الملفات غير متاحة.'),
        );
      const dest = FS.cacheDirectory + filename;
      let shared = false;
      try {
        await apiClient.downloadLectureAsset(id, a.artifact_id, dest);
        await Sharing.shareAsync(dest, { mimeType: a.media_type });
        shared = true;
      } finally {
        if (!shared || Platform.OS !== 'android')
          await FS.deleteAsync(dest, { idempotent: true });
      }
    },
  });
  return (
    <Page title={c('AI Lecture Studio', 'استوديو المحاضرات')}>
      <AppText>
        {c(
          'Create a lecture draft, then choose when to generate its teaching materials.',
          'أنشئ مسودة محاضرة ثم اختر وقت إنشاء موادها التعليمية.',
        )}
      </AppText>
      <TextInput
        accessibilityLabel={c('Lecture topic', 'موضوع المحاضرة')}
        placeholder={c('Lecture topic', 'موضوع المحاضرة')}
        value={topic}
        onChangeText={setTopic}
        maxLength={200}
        style={{
          borderWidth: 1,
          borderColor: '#869A94',
          padding: 12,
          borderRadius: 10,
        }}
      />
      <PrimaryButton
        label={c('Create draft', 'إنشاء مسودة')}
        disabled={topic.trim().length < 2 || save.isPending}
        onPress={() => save.mutate('create')}
      />
      <Failure
        error={save.error || library.error || detail.error || open.error}
      />
      {library.data?.lectures.map((l) => (
        <SecondaryButton
          key={l.lecture_id}
          label={`${l.topic} · ${l.status}`}
          onPress={() => select(l.lecture_id)}
        />
      ))}
      {detail.data && (
        <>
          <AppText variant="subtitle">{detail.data.topic}</AppText>
          <AppText>
            {jobFailed ? requestFailureMessage(language) : detail.data.latest_job?.stage || detail.data.status}
          </AppText>
          <SecondaryButton
            label={c('Refresh status', 'تحديث الحالة')}
            onPress={() => void detail.refetch()}
          />
          {[
            'queued',
            'generating_script',
            'generating_slides',
            'generating_audio',
            'generating_video',
            'assembling',
            'validating',
          ].includes(detail.data.latest_job?.status ?? '') ? (
            <SecondaryButton
              disabled={save.isPending}
              label={c('Cancel generation', 'إلغاء الإنشاء')}
              onPress={() => save.mutate('cancel')}
            />
          ) : (
            <PrimaryButton
              disabled={save.isPending}
              label={c('Generate lecture', 'إنشاء المحاضرة')}
              onPress={() =>
                Alert.alert(
                  c('Generate lecture?', 'إنشاء المحاضرة؟'),
                  c(
                    'This uses your lecture generation allowance. Continue?',
                    'يُحتسب هذا الطلب ضمن حصتك لإنشاء المحاضرات. هل تريد المتابعة؟',
                  ),
                  [
                    { text: c('Cancel', 'إلغاء'), style: 'cancel' },
                    {
                      text: c('Generate', 'إنشاء'),
                      onPress: () => save.mutate('generate'),
                    },
                  ],
                )
              }
            />
          )}
          {detail.data.artifacts.map((a) => (
            <React.Fragment key={a.artifact_id}>
            {Platform.OS === 'web' && (a.media_type === 'application/pdf' || a.media_type === 'video/mp4') && <WebMaterialPreview key={`${session?.uid}:${id}:${a.artifact_id}`} lecture={id} asset={a.artifact_id} mime={a.media_type} label={c('Preview', 'معاينة') + ': ' + (a.filename || a.artifact_type)} retryLabel={c('Retry preview', 'أعد محاولة المعاينة')} />}
            <SecondaryButton
              disabled={open.isPending}
              label={a.filename || a.artifact_type}
              onPress={() => open.mutate(a)}
            /></React.Fragment>
          ))}
        </>
      )}
    </Page>
  );
}
