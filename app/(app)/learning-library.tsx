import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  LoadingSkeleton,
  ScreenContainer,
  SearchBar,
  SecondaryButton,
} from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useLearningCopy } from '@/features/learning/learningCopy';
import { learningHome, lessonRoute, overviewRoute } from '@/features/learning/lessonNavigation';
import { ResourcePanel } from '@/features/learning/ResourceShowcase';
import { MaterialLinks } from '@/features/learning/MaterialLinks';
import { learningApi } from '@/services/learningApi';

export default function LibraryScreen(): React.JSX.Element {
  const { jid } = useLocalSearchParams<{ jid?: string }>();
  const owner = useAuth().session?.uid ?? '';
  const copy = useLearningCopy();
  const { rowDirection, textAlignStart } = useAppLocale();
  const { t } = useTranslation();
  const router = useRouter();
  const [choice, choose] = useState(jid);
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<string>('all');

  const list = useQuery({
    queryKey: ['study-journeys', owner],
    queryFn: learningApi.list,
    enabled: !!owner,
  });
  const journeys = list.data?.journeys ?? [];
  const id = journeys.find((j) => j.journey_id === choice)?.journey_id ?? journeys[0]?.journey_id;
  const detail = useQuery({
    queryKey: ['study', owner, id],
    queryFn: () => learningApi.get(id!),
    enabled: !!(owner && id),
  });
  const j = detail.data;
  const topics = useMemo(() => j?.curriculum?.modules.flatMap((m) => m.topics) ?? [], [j]);

  const availableFormats = useMemo(() => {
    const set = new Set<string>();
    for (const m of j?.materials ?? []) {
      if (m.kind && m.kind !== 'attempt') {
        set.add(m.kind);
      }
    }
    return Array.from(set);
  }, [j]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (j?.materials ?? []).filter((m) => {
      if (m.kind === 'attempt') return false;
      if (formatFilter !== 'all' && m.kind !== formatFilter) return false;
      if (!q) return true;
      const topicTitle = topics.find((tp) => tp.id === m.topic)?.title ?? '';
      return `${m.title ?? ''} ${m.kind} ${topicTitle}`.toLowerCase().includes(q);
    });
  }, [formatFilter, j?.materials, searchQuery, topics]);

  const groups = new Map<string, NonNullable<typeof j>['materials']>();
  for (const material of filteredMaterials) {
    const group = groups.get(material.topic) ?? [];
    group.push(material);
    groups.set(material.topic, group);
  }

  return (
    <ScreenContainer
      scrollable
      contentStyle={{ gap: 16, maxWidth: 700, width: '100%', alignSelf: 'center', paddingBottom: 28 }}>
      <View style={{ alignItems: 'flex-start' }}>
        <SecondaryButton
          compact
          icon="arrow-back"
          label={copy.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace(learningHome))}
        />
      </View>

      <View style={{ gap: 4 }}>
        <AppText variant="heading" accessibilityRole="header" style={{ textAlign: textAlignStart }}>
          {copy.library}
        </AppText>
        <AppText muted style={{ textAlign: textAlignStart }}>
          {copy.libraryBody}
        </AppText>
      </View>

      {journeys.length > 1 ? (
        <View style={{ gap: 8 }}>
          <AppText weight="600" style={{ textAlign: textAlignStart }}>
            {copy.choose}
          </AppText>
          <View style={{ flexDirection: rowDirection, flexWrap: 'wrap', gap: 8 }}>
            {journeys.map((row) => (
              <FilterChip
                key={row.journey_id}
                selected={row.journey_id === id}
                label={row.career_goal}
                onPress={() => {
                  choose(row.journey_id);
                  setFormatFilter('all');
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      {list.isError || detail.isError ? (
        <ErrorState
          title={t('study.loadFailedTitle')}
          message={t('study.loadFailedBody')}
          retryLabel={t('study.retry')}
          onRetry={() => void (list.isError ? list.refetch() : detail.refetch())}
        />
      ) : list.isPending || (id && detail.isPending) ? (
        <LoadingSkeleton rows={3} />
      ) : !id ? (
        <EmptyState
          icon="library-outline"
          title={copy.noJourney}
          description={t('study.startBody')}
          actionLabel={t('study.start')}
          onAction={() => router.push('/(app)/learning-journey')}
        />
      ) : (
        <>
          <View style={{ gap: 4 }}>
            <AppText variant="subtitle" weight="700" style={{ textAlign: textAlignStart }}>
              {j?.career_goal}
            </AppText>
            {j?.course_progress ? (
              <AppText variant="caption" muted style={{ textAlign: textAlignStart }}>
                {t('study.lessonCount', j.course_progress)}
              </AppText>
            ) : null}
          </View>

          {(j?.materials?.length ?? 0) > 0 ? (
            <>
              <SearchBar
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t('study.searchLibraryPlaceholder')}
              />
              {availableFormats.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ flexDirection: rowDirection, gap: 8 }}>
                  <FilterChip
                    label={t('study.allFormats')}
                    selected={formatFilter === 'all'}
                    onPress={() => setFormatFilter('all')}
                  />
                  {availableFormats.map((fmt) => (
                    <FilterChip
                      key={fmt}
                      label={t(`study.${fmt}`, { defaultValue: fmt })}
                      selected={formatFilter === fmt}
                      onPress={() => setFormatFilter(fmt)}
                    />
                  ))}
                </ScrollView>
              ) : null}
            </>
          ) : null}

          {groups.size ? (
            [...groups].map(([tid, materials]) => {
              const topic = topics.find((tp) => tp.id === tid);
              const sourceTitle =
                tid === id
                  ? j?.career_goal
                  : topic?.title ?? j?.curriculum?.modules.find((m) => m.id === tid)?.title;
              return (
                <ResourcePanel key={tid} title={sourceTitle ?? copy.other}>
                  {materials.map((item) => (
                    <MaterialLinks
                      key={item.id}
                      item={item}
                      jid={id}
                      owner={owner}
                      topicTitle={sourceTitle}
                    />
                  ))}
                  <SecondaryButton
                    compact
                    label={topic ? copy.source : copy.sourceJourney}
                    onPress={() =>
                      router.push(topic ? lessonRoute(id, topic.id) : overviewRoute(id))
                    }
                  />
                </ResourcePanel>
              );
            })
          ) : (
            <EmptyState
              icon="folder-open-outline"
              title={searchQuery || formatFilter !== 'all' ? t('study.libraryEmptySearch') : copy.empty}
              description={copy.libraryBody}
              actionLabel={copy.overview}
              onAction={() => router.push(overviewRoute(id))}
            />
          )}
        </>
      )}
    </ScreenContainer>
  );
}
