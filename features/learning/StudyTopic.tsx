import { downloadBlob } from '@/utils/browserDownload';
import WebMaterialPreview from './WebMaterialPreview';
import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { File } from 'expo-file-system';
import { ListPanel, ResourcePanel, ResourceShowcase } from './ResourceShowcase';
import { MaterialLinks } from './MaterialLinks';
import { StudioFormatView } from './StudioFormatView';
import { canSubmitAttempt, initialAttempt, reviewQuestions, updateAttempt, type QuizFeedback, type QuizQuestion } from './quizAttempt';
import * as Sharing from 'expo-sharing';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText, FilterChip, SecondaryButton, StatusBadge } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  learningApi,
  type Detail,
  type Topic,
  type Material,
} from '@/services/learningApi';
import { useVideoPlayer, VideoView } from 'expo-video';
import { StudyInput } from './StudySetup';
import { ApiClientError, apiClient } from '@/services/apiClient';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

function generationErrorMessage(
  error: unknown,
  translate: (key: string) => string,
): string {
  if (error instanceof ApiClientError) {
    if (error.status === 408 || error.status === 504)
      return translate('study.providerTimeout');
    if (error.status === 429) return translate('study.providerBusy');
    if (error.status === 502 || error.status === 503)
      return translate('study.providerUnavailable');
  }
  return translate('study.failed');
}

function videoStageLabel(
  stage: string | undefined,
  translate: (key: string) => string,
): string {
  const knownStages = [
    'queued',
    'generating_script',
    'generating_slides',
    'generating_audio',
    'generating_video',
    'assembling',
    'validating',
    'completed',
    'failed',
    'cancelled',
  ];
  return translate(
    knownStages.includes(stage ?? '')
      ? `study.videoStages.${stage}`
      : 'study.preparing',
  );
}

export function MaterialView({
  item,
  format,
  title,
  owner,
  jid,
  onConcept,
}: {
  onConcept?: (concept: string) => void;
  item: Material;
  format?: string;
  title?: string;
  owner: string;
  jid: string;
}) {
  const { t } = useTranslation();
  const c = item.content;
  const lid = String(c.lecture_id);
  const [attempt, dispatch] = React.useReducer(updateAttempt, initialAttempt);
  const { index, answers } = attempt;
  const { colors } = useAppTheme();
  const { rowDirection } = useAppLocale();
  const status = useQuery({
    queryKey: ['study-video', owner, lid],
    queryFn: () => learningApi.videoStatus(lid),
    enabled: item.kind === 'video',
    refetchInterval: (q) => {
      const currentStatus =
        q.state.data?.job?.status ?? q.state.data?.lecture_status;
      return q.state.error ||
        ['completed', 'failed', 'cancelled'].includes(currentStatus ?? '')
        ? false
        : 5000;
    },
  });
  const videoJobStatus =
    status.data?.job?.status ?? status.data?.lecture_status;
  const videoErrorCode =
    status.data?.error_code ?? status.data?.job?.error_code;
  const fileId = c.artifact_id || status.data?.final_mp4_artifact_id;
  const download = useMutation({
    mutationFn: async ({
      artifactId,
      extension,
      mimeType,
    }: {
      artifactId: string;
      extension: string;
      mimeType: string;
    }) => {
      if (Platform.OS === 'web') {
        downloadBlob(await apiClient.downloadLectureBlob(lid, artifactId), `${item.id}.${extension}`);
        return;
      }
      if (!FileSystem.documentDirectory || !artifactId)
        throw new Error('Artifact storage is unavailable.');
      const uri = await apiClient.downloadLectureAsset(
        lid,
        artifactId,
        `${FileSystem.documentDirectory}${item.id}.${extension}`,
      );
      if (!(await Sharing.isAvailableAsync()))
        throw new Error('File sharing is unavailable on this device.');
      await Sharing.shareAsync(uri, {
        dialogTitle: t('study.saveFile'),
        mimeType,
      });
      return uri;
    },
    onError: () => Alert.alert(t('study.downloadFailed')),
  });
  const previewId = item.kind === 'slides' ? (format === 'pdf' ? c.pdf_artifact_id : c.artifact_id) : item.kind === 'video' ? status.data?.final_mp4_artifact_id : undefined;
  const extension = item.kind === 'video' ? 'mp4' : format === 'pdf' ? 'pdf' : 'pptx';
  const mimeType = extension === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  const preview = useQuery({
    queryKey: ['study-preview', owner, lid, previewId, extension],
    enabled: Platform.OS !== 'web' && typeof previewId === 'string',
    queryFn: () => {
      if (!FileSystem.cacheDirectory || typeof previewId !== 'string') throw new Error('Preview unavailable');
      return apiClient.downloadLectureAsset(lid, previewId, `${FileSystem.cacheDirectory}${item.id}-${previewId}.${extension}`);
    },
    staleTime: 0,
    gcTime: 0,
  });
  const player = useVideoPlayer(item.kind === 'video' ? preview.data ?? null : null);
  const opened = useRef('');
  const [previewError, setPreviewError] = useState(false);
  const [explained, setExplained] = useState<string | null>(null);
  const openFile = React.useCallback(async (uri: string) => {
    try { setPreviewError(false); await new File(uri).preview({ title, mimeType }); }
    catch { setPreviewError(true); }
  }, [title, mimeType]);
  useEffect(() => {
    if (item.kind === 'slides' && preview.data && !preview.isFetching && opened.current !== preview.data) {
      opened.current = preview.data;
      void openFile(preview.data);
    }
  }, [item.kind, preview.data, preview.isFetching, openFile]);
  const retryVideo = useMutation({
    mutationFn: () => learningApi.retryVideo(lid),
    onSuccess: () => void status.refetch(),
  });
  const quiz = useMutation({
    mutationFn: () =>
      apiClient.request<{
        score: number;
        total_points: number;
        feedback: { items: QuizFeedback[]; notice?: string };
      }>(`/api/v1/study-journeys/${jid}/materials/${item.id}/attempt`, {
        method: 'POST',
        body: { answers },
      }),
  });
  const qs = (Array.isArray(c.questions) ? c.questions : []) as QuizQuestion[];
  const q = qs[index];
  const answer = (value: string) => {
    if (!q || quiz.isPending) return;
    quiz.reset();
    dispatch({ type: 'answer', id: q.question_id, value });
  };
  return (
    <View style={{ gap: 8 }}>
      {item.kind === 'quiz' ? (
        <>
          {q ? <>
            <ResourcePanel key={q.question_id} title={t('study.showcase.questionCount', { n: index + 1, total: qs.length })}>
              <AppText>{q.question}</AppText>
              {q.options?.length ? (
                q.options.map((opt) => (
                  <Pressable key={opt} accessibilityRole="radio" disabled={quiz.isPending}
                    accessibilityState={{ checked: answers[q.question_id] === opt, disabled: quiz.isPending }}
                    onPress={() => answer(opt)} style={{ padding: 12, borderRadius: 12, borderWidth: 1,
                      borderColor: answers[q.question_id] === opt ? colors.accent : colors.border }}>
                    <AppText>{answers[q.question_id] === opt ? '●' : '○'}  {opt}</AppText>
                  </Pressable>
                ))
              ) : (
                <StudyInput
                  label={t('study.answer')}
                  value={answers[q.question_id] ?? ''}
                  change={answer}
                />
              )}
            </ResourcePanel>
            <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
              <SecondaryButton compact label={t('study.showcase.previousQuestion')} disabled={!index || quiz.isPending} onPress={() => dispatch({ type: 'previous' })} />
              {index < qs.length - 1 ? (
                <SecondaryButton compact label={t('study.showcase.nextQuestion')} onPress={() => dispatch({ type: 'next', total: qs.length })} />
              ) : (
                <SecondaryButton compact label={t('study.showcase.submitQuiz')} disabled={!canSubmitAttempt(attempt, qs)} loading={quiz.isPending} onPress={() => quiz.mutate()} />
              )}
            </View>
          </> : <AppText muted>{t('study.showcase.empty')}</AppText>}
          {quiz.data ? (
            <ResourcePanel title={`${t('study.score')}: ${quiz.data.score} / ${quiz.data.total_points}`}>
              {reviewQuestions(qs, answers, quiz.data.feedback.items).map(row => <View key={row.question_id} style={{ gap: 4 }}>
                <AppText selectable weight="700">{row.prompt}</AppText>
                <AppText selectable>{t('study.answer')}: {row.answer}</AppText>
                <SecondaryButton compact label={t('study.materialFields.feedback')} onPress={() => setExplained(prev => prev === row.question_id ? null : row.question_id)} />
                {explained === row.question_id && <AppText selectable muted>{row.explanation}</AppText>}
              </View>)}
              {quiz.data.feedback.notice ? <AppText variant="caption" muted>{quiz.data.feedback.notice}</AppText> : null}
            </ResourcePanel>
          ) : null}
        </>
      ) : item.kind === 'audio_overview' || item.kind === 'infographic' || item.kind === 'comic' ? (
        <StudioFormatView key={item.id} item={item} />
      ) : <ResourceShowcase item={item} onConcept={onConcept} />}
      {item.kind === 'bookmark' &&
      typeof c.url === 'string' &&
      c.url.startsWith('https://') ? (
        <SecondaryButton
          label={String(c.title)}
          onPress={() =>
            void Linking.openURL(String(c.url)).catch(() =>
              Alert.alert(t('study.failed')),
            )
          }
        />
      ) : null}
      {item.kind === 'video' ? (
        <View style={{ gap: 6 }}>
          <AppText>
            {videoStageLabel(
              status.data?.job?.stage ?? status.data?.lecture_status,
              t,
            )}
          </AppText>
          {typeof status.data?.job?.progress_percent === 'number' ? (
            <AppText variant="caption">
              {t('study.generationProgress', {
                progress: status.data.job.progress_percent,
              })}
            </AppText>
          ) : null}
          {videoJobStatus === 'failed' ? (
            <>
              <AppText>
                {videoErrorCode === 'provider_timeout'
                  ? t('study.providerTimeout')
                  : videoErrorCode === 'provider_quota_exceeded'
                    ? t('study.providerBusy')
                    : t('study.providerUnavailable')}
              </AppText>
              <SecondaryButton
                label={t('study.retryGeneration')}
                loading={retryVideo.isPending}
                onPress={() =>
                  Alert.alert(t('study.retryGeneration'), t('study.cost'), [
                    { text: t('study.cancel'), style: 'cancel' },
                    {
                      text: t('study.confirm'),
                      onPress: () => retryVideo.mutate(),
                    },
                  ])
                }
              />
            </>
          ) : null}
          {status.isError || retryVideo.isError ? (
            <AppText>
              {generationErrorMessage(status.error ?? retryVideo.error, t)}
            </AppText>
          ) : null}
          {status.isError ? (
            <SecondaryButton
              compact
              label={t('study.retry')}
              onPress={() => void status.refetch()}
            />
          ) : null}
        </View>
      ) : null}
      {Platform.OS !== 'web' && previewId && preview.isPending ? <AppText>{t('study.loading')}</AppText> : null}
      {preview.isError ? <SecondaryButton label={t('study.retry')} onPress={() => void preview.refetch()} /> : null}
      {Platform.OS === 'web' && item.kind === 'slides' && typeof c.pdf_artifact_id === 'string' && <WebMaterialPreview key={`${owner}:${lid}:${c.pdf_artifact_id}`} lecture={lid} asset={c.pdf_artifact_id} mime="application/pdf" label={t('study.openFile')} retryLabel={t('study.retry')} />}
      {Platform.OS === 'web' && item.kind === 'video' && typeof previewId === 'string' && <WebMaterialPreview key={`${owner}:${lid}:${previewId}`} lecture={lid} asset={previewId} mime="video/mp4" label={t('study.openFile')} retryLabel={t('study.retry')} />}
      {previewError ? <AppText accessibilityRole="alert">{t('study.previewUnavailable')}</AppText> : null}
      {item.kind === 'slides' && preview.data ? <SecondaryButton label={t('study.openFile')} onPress={() => void openFile(preview.data)} /> : null}
      {fileId && !(item.kind === 'slides' && format === 'pdf') ? (
        <SecondaryButton
          label={t('study.saveFile')}
          loading={download.isPending}
          onPress={() =>
            download.mutate({
              artifactId: String(fileId),
              extension:
                item.kind === 'slides'
                  ? 'pptx'
                  : item.kind === 'video'
                    ? 'mp4'
                    : 'json',
              mimeType:
                item.kind === 'slides'
                  ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                  : item.kind === 'video'
                    ? 'video/mp4'
                    : 'application/json',
            })
          }
        />
      ) : null}
      {item.kind === 'slides' && format === 'pdf' && c.pdf_artifact_id ? (
        <SecondaryButton
          label={t('study.savePdf')}
          loading={download.isPending}
          onPress={() =>
            download.mutate({
              artifactId: String(c.pdf_artifact_id),
              extension: 'pdf',
              mimeType: 'application/pdf',
            })
          }
        />
      ) : null}
      {preview.data && item.kind === 'video' ? (
        <VideoView
          player={player}
          nativeControls
          style={{ width: '100%', aspectRatio: c.aspect_ratio === '9:16' ? 9 / 16 : 16 / 9 }}
        />
      ) : null}
      {item.kind === 'video' ? <ListPanel title={t('study.objectives')} values={c.objectives} /> : null}
      {download.isSuccess && item.kind !== 'video' ? (
        <AppText>{t('study.saved')}</AppText>
      ) : null}
      {quiz.isError ? <AppText>{t('study.failed')}</AppText> : null}
    </View>
  );
}
const TOPIC_TOOL_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  notes: 'document-text-outline',
  slides: 'easel-outline',
  mind_map: 'git-network-outline',
  video: 'videocam-outline',
  flashcards: 'albums-outline',
  quiz: 'help-circle-outline',
  coding: 'code-slash-outline',
  project: 'briefcase-outline',
  tutor: 'chatbubble-ellipses-outline',
};

export function StudyTopic({
  owner,
  journey,
  topic,
  initialSection,
  initialTool,
  onAskLesson,
  onOpenStudio,
}: {
  owner: string;
  journey: Detail;
  topic: Topic;
  initialSection?: string;
  initialTool?: string;
  onAskLesson?: () => void;
  onOpenStudio?: () => void;
}) {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const theme = useAppTheme();
  const client = useQueryClient();
  const [question, setQuestion] = useState('');
  const [section, setSection] = useState<'learn' | 'practice' | 'resources' | 'tools'>(() => {
    if (initialSection === 'tools') return 'tools';
    if (initialSection === 'resources') return 'resources';
    if (initialSection === 'practice') return 'practice';
    return 'learn';
  });
  const [selected, setSelected] = useState(['slides','mind_map','flashcards','quiz','tutor','project','video',...(topic.coding_relevant?['coding']:[])].includes(initialTool ?? '') ? initialTool! : 'notes');
  const [duration, setDuration] = useState(10);
  const [style, setStyle] = useState('friendly_tutor');
  const [difficulty, setDifficulty] = useState('beginner');
  const [language, setLanguage] = useState(journey.preferences.language);
  const [requestKey, setRequestKey] = useState(() => randomUUID());
  const refreshRequestKey = () => setRequestKey(randomUUID());
  const allTopics = journey.curriculum?.modules.flatMap((module) => module.topics) ?? [];
  const prerequisites = allTopics
    .filter((item) => topic.prerequisite_ids.includes(item.id))
    .map((item) => item.title);
  const resources = useQuery({
    queryKey: ['study-resources', owner, journey.journey_id, topic.id],
    queryFn: () => learningApi.resources(journey.journey_id, topic.id),
  });
  const bookmark = useMutation({
    mutationFn: (url: string) =>
      apiClient.request(
        `/api/v1/study-journeys/${journey.journey_id}/topics/${topic.id}/bookmarks`,
        { method: 'POST', body: { url } },
      ),
    onSuccess: () =>
      void client.invalidateQueries({
        queryKey: ['study', owner, journey.journey_id],
      }),
  });
  const mutation = useMutation({
    mutationFn: () =>
      learningApi.tool(journey.journey_id, topic.id, selected, {
        request_key: requestKey,
        confirm_cost: true,
        question,
        language,
        duration_minutes: duration,
        style,
        difficulty,
      }),
    onSuccess: (item) => {
      client.setQueryData(['study-material', owner, journey.journey_id, item.id], item);
      refreshRequestKey();
      void client.invalidateQueries({
        queryKey: ['study', owner, journey.journey_id],
      });
    },
  });
  const topicMaterials = journey.materials.filter(
    (material) => material.topic === topic.id && material.kind !== 'attempt',
  );
  const availableTools = [
    'notes',
    'slides',
    'mind_map',
    'video',
    'flashcards',
    'quiz',
    ...(topic.coding_relevant ? ['coding'] : []),
    'project',
    'tutor',
  ];
  const generatedKinds = new Set<string>(topicMaterials.map((m) => m.kind));

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: locale.rowDirection, flexWrap: 'wrap', gap: 8 }}>
        {(
          [
            { key: 'learn', label: t('study.learnTab') },
            { key: 'practice', label: t('study.practiceTab') },
            { key: 'resources', label: t('study.resourcesTab') },
            { key: 'tools', label: t('study.studyToolsTab') },
          ] as const
        ).map((tab) => (
          <FilterChip
            key={tab.key}
            label={tab.label}
            selected={section === tab.key}
            onPress={() => setSection(tab.key)}
          />
        ))}
      </View>

      {section === 'learn' && (
        <View style={{ gap: 12 }}>
          <View
            style={[
              {
                padding: 16,
                gap: 10,
                borderRadius: masariRadii.lg,
                backgroundColor: theme.colors.surface,
                borderWidth: 1,
                borderColor: masariColors.border,
              },
              masariShadows.card,
            ]}>
            <AppText style={{ textAlign: locale.textAlignStart }}>{topic.description}</AppText>
            <View
              style={{
                padding: 12,
                borderRadius: masariRadii.md,
                backgroundColor: masariColors.softSage,
                gap: 4,
              }}>
              <AppText variant="caption" weight="700" style={{ color: masariColors.primary, textAlign: locale.textAlignStart }}>
                {t('study.outcome')}
              </AppText>
              <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                {topic.outcome}
              </AppText>
            </View>
            {prerequisites.length ? (
              <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                {t('study.prerequisites')}: {prerequisites.join(' · ')}
              </AppText>
            ) : null}
          </View>

          {[
            { key: 'subtopics', items: topic.subtopics },
            { key: 'objectives', items: topic.objectives },
          ]
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <View
                key={group.key}
                style={[
                  {
                    padding: 16,
                    gap: 8,
                    borderRadius: masariRadii.lg,
                    backgroundColor: theme.colors.surface,
                    borderWidth: 1,
                    borderColor: masariColors.border,
                  },
                  masariShadows.card,
                ]}>
                <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
                  {t(`study.${group.key}`)}
                </AppText>
                {group.items.map((text, n) => (
                  <AppText key={n} variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                    {group.items.length > 1 ? `${n + 1}. ` : ''}
                    {text}
                  </AppText>
                ))}
              </View>
            ))}

          <View style={{ flexDirection: locale.rowDirection, gap: 8, flexWrap: 'wrap' }}>
            <SecondaryButton
              compact
              icon="code-slash-outline"
              label={t('study.practiceTab')}
              onPress={() => setSection('practice')}
            />
            {onAskLesson ? (
              <SecondaryButton
                compact
                icon="chatbubble-outline"
                label={t('study.askLesson')}
                onPress={onAskLesson}
              />
            ) : null}
          </View>
        </View>
      )}

      {section === 'practice' && (
        <View style={{ gap: 12 }}>
          <View
            style={[
              {
                padding: 16,
                gap: 8,
                borderRadius: masariRadii.lg,
                backgroundColor: theme.colors.surface,
                borderWidth: 1,
                borderColor: masariColors.border,
              },
              masariShadows.card,
            ]}>
            <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('study.exercises')}
            </AppText>
            {topic.exercises.map((text, n) => (
              <AppText key={n} variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                {topic.exercises.length > 1 ? `${n + 1}. ` : ''}
                {text}
              </AppText>
            ))}
          </View>

          <View
            style={[
              {
                padding: 16,
                gap: 8,
                borderRadius: masariRadii.lg,
                backgroundColor: theme.colors.surface,
                borderWidth: 1,
                borderColor: masariColors.border,
              },
              masariShadows.card,
            ]}>
            <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('study.assessment')}
            </AppText>
            <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              {topic.assessment}
            </AppText>
            <View style={{ flexDirection: locale.rowDirection, flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              <SecondaryButton
                compact
                icon="help-circle-outline"
                label={t('study.quiz')}
                onPress={() => {
                  setSelected('quiz');
                  refreshRequestKey();
                  setSection('tools');
                }}
              />
              {topic.coding_relevant ? (
                <SecondaryButton
                  compact
                  icon="code-slash-outline"
                  label={t('study.coding')}
                  onPress={() => {
                    setSelected('coding');
                    refreshRequestKey();
                    setSection('tools');
                  }}
                />
              ) : null}
            </View>
          </View>

          {topicMaterials.filter((m) => m.kind === 'quiz' || m.kind === 'coding' || m.kind === 'flashcards').map((m) => (
            <MaterialLinks
              key={m.id}
              item={m}
              topicTitle={topic.title}
              owner={owner}
              jid={journey.journey_id}
            />
          ))}
        </View>
      )}

      {section==='resources' && <><AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>{t('study.resources')}</AppText>
      {resources.isError ? (
        <SecondaryButton
          label={t('study.retry')}
          onPress={() => void resources.refetch()}
        />
      ) : resources.data ? (
        (['free', 'paid', 'unknown'] as const).every(
          (group) => resources.data[group].length === 0,
        ) ? (
          <AppText>{t('study.noVerifiedResources')}</AppText>
        ) : (
        (['free', 'paid', 'unknown'] as const)
          .filter((group) => resources.data[group].length > 0)
          .map((group) => (
          <View key={group}>
            <AppText weight="600">{t(`study.${group}`)}</AppText>
            {resources.data[group].map((r) => (
                <View
                  key={r.url}
                  style={{
                    padding: 14,
                    gap: 8,
                    borderRadius: 16,
                    backgroundColor: theme.colors.surface,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                  }}
                >
                  <AppText weight="700">{r.title}</AppText>
                  {r.provider ? (
                    <AppText variant="caption" muted>
                      {r.provider}
                    </AppText>
                  ) : null}
                  {r.description ? <AppText>{r.description}</AppText> : null}
                  {r.level ? (
                    <AppText variant="caption">
                      {t('study.resourceLevel', { level: r.level })}
                    </AppText>
                  ) : null}
                  {r.resource_type ? (
                    <AppText variant="caption">
                      {t('study.resourceType', { type: r.resource_type })}
                    </AppText>
                  ) : null}
                  {r.duration_minutes ? (
                    <AppText variant="caption">
                      {t('study.minutes', { n: r.duration_minutes })}
                    </AppText>
                  ) : null}
                  {r.price !== undefined ? (
                    <AppText variant="caption">
                      {t('study.priceVerified', { price: r.price })}
                    </AppText>
                  ) : group !== 'free' ? (
                    <AppText variant="caption">
                      {t('study.checkProvider')}
                    </AppText>
                  ) : null}
                  {r.certificate_available !== undefined ? (
                    <AppText variant="caption">
                      {t(
                        r.certificate_available
                          ? 'study.certificateAvailable'
                          : 'study.noCertificate',
                      )}
                    </AppText>
                  ) : null}
                  {r.source_name ? (
                    <AppText variant="caption" muted>
                      {t('study.resourceSource', { source: r.source_name })}
                    </AppText>
                  ) : null}
                  <View
                    style={{
                      flexDirection: locale.rowDirection,
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    <SecondaryButton
                      compact
                      icon="open-outline"
                      label={t('study.openResource')}
                      onPress={() =>
                        void Linking.openURL(r.url).catch(() =>
                          Alert.alert(t('study.failed')),
                        )
                      }
                    />
                    <SecondaryButton
                      compact
                      label={t('study.bookmark')}
                      disabled={bookmark.isPending}
                      onPress={() => bookmark.mutate(r.url)}
                    />
                  </View>
                </View>
              ))}
          </View>
        )))
      ) : (
        <AppText>{t('study.loading')}</AppText>
      )}
      </>}
      {section === 'tools' && (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: locale.rowDirection, flexWrap: 'wrap', gap: 8 }}>
            {onAskLesson ? (
              <SecondaryButton
                compact
                icon="chatbubble-outline"
                label={t('study.askLesson')}
                onPress={onAskLesson}
              />
            ) : null}
            {onOpenStudio ? (
              <SecondaryButton
                compact
                icon="sparkles-outline"
                label={t('study.openStudio')}
                onPress={onOpenStudio}
              />
            ) : null}
          </View>

          <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
            {t('study.toolsHeading')}
          </AppText>

          <View
            style={{
              flexDirection: locale.rowDirection,
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              rowGap: 10,
            }}>
            {availableTools.map((k) => {
              const isSelected = selected === k;
              const isReady = generatedKinds.has(k);
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    setSelected(k);
                    refreshRequestKey();
                  }}
                  style={[
                    {
                      width: '48.5%',
                      padding: 12,
                      borderRadius: masariRadii.md,
                      borderWidth: isSelected ? 1.5 : 1,
                      borderColor: isSelected ? masariColors.primary : masariColors.border,
                      backgroundColor: isSelected ? masariColors.softSage : masariColors.surface,
                      gap: 8,
                    },
                    masariShadows.card,
                  ]}>
                  <View style={{ flexDirection: locale.rowDirection, alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        backgroundColor: isSelected ? masariColors.surface : masariColors.surfaceSubtle,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Ionicons
                        name={TOPIC_TOOL_ICONS[k] ?? 'construct-outline'}
                        size={18}
                        color={masariColors.primary}
                      />
                    </View>
                    {isReady ? (
                      <StatusBadge tone="success" label={t('study.toolAvailable')} />
                    ) : null}
                  </View>
                  <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
                    {t(`study.${k}`)}
                  </AppText>
                  <AppText variant="caption" muted numberOfLines={2} style={{ textAlign: locale.textAlignStart }}>
                    {t(`study.toolHelp.${k}`)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {topicMaterials.filter((m) => m.kind === selected).map((m) => (
            <MaterialLinks
              key={m.id}
              item={m}
              topicTitle={topic.title}
              owner={owner}
              jid={journey.journey_id}
            />
          ))}
      {selected === 'tutor' ? (
        <StudyInput
          label={t('study.question')}
          value={question}
          change={(value) => {
            setQuestion(value);
            refreshRequestKey();
          }}
        />
      ) : null}
      {selected === 'video' ? (
        <>
          <AppText>{t('study.duration')}</AppText>
          <View style={{ flexDirection: locale.rowDirection, gap: 4 }}>
            {[5, 10, 15, 30].map((n) => (
              <FilterChip
                key={n}
                selected={duration === n}
                label={`${n}`}
                onPress={() => {
                  setDuration(n);
                  refreshRequestKey();
                }}
              />
            ))}
          </View>
          {[
            ['friendly_tutor', 'technical_instructor', 'exam_prep_teacher'],
            ['beginner', 'intermediate', 'advanced'],
            ['en', 'ar'],
          ].map((group, i) => (
            <View
              key={i}
              style={{
                flexDirection: locale.rowDirection,
                flexWrap: 'wrap',
              }}
            >
              {group.map((v) => (
                <FilterChip
                  key={v}
                  label={t(`study.${v}`)}
                  selected={[style, difficulty, language][i] === v}
                  onPress={() => {
                    refreshRequestKey();
                    if (i === 0) setStyle(v);
                    else if (i === 1) setDifficulty(v);
                    else setLanguage(v as 'en' | 'ar');
                  }}
                />
              ))}
            </View>
          ))}
        </>
      ) : null}
      <SecondaryButton
        label={`${locale.isRTL ? 'أنشئ' : 'Create'}: ${t(`study.${selected}`)}`}
        loading={mutation.isPending}
        disabled={selected === 'tutor' && !question.trim()}
        onPress={() =>
          Alert.alert(t(`study.${selected}`), t('study.cost'), [
            { text: t('study.cancel'), style: 'cancel' },
            { text: t('study.confirm'), onPress: () => mutation.mutate() },
          ])
        }
      />
      {bookmark.isSuccess ? <AppText>{t('study.saved')}</AppText> : null}
      {bookmark.isError ? (
        <AppText>{t('study.failed')}</AppText>
      ) : null}
      {mutation.isPending ? (
        <AppText>{t('study.generationInProgress')}</AppText>
      ) : null}
      {mutation.isError ? (
        <>
          <AppText>{generationErrorMessage(mutation.error, t)}</AppText>
          <SecondaryButton
            label={t('study.retryGeneration')}
            loading={mutation.isPending}
            onPress={() => mutation.mutate()}
          />
        </>
      ) : null}
      {(mutation.data && !topicMaterials.some(m => m.id === mutation.data.id) ? [mutation.data] : []).map(material => (
        <MaterialLinks key={material.id} item={material} topicTitle={topic.title} owner={owner} jid={journey.journey_id} />
      ))}
        </View>
      )}
    </View>
  );
}
