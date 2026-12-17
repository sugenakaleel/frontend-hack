import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { learningApi } from '@/services/learningApi';

import { useLearningCopy } from './learningCopy';
import { lessonRoute, overviewRoute, nextLesson, primaryJourney } from './lessonNavigation';
import { useLessonVisit } from './lessonVisit';

export function LearningTabExperience() {
  const { session } = useAuth();
  const owner = session?.uid ?? '';
  const router = useRouter();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const theme = useAppTheme();
  const query = useQuery({
    queryKey: ['study-journeys', owner],
    queryFn: learningApi.list,
    enabled: !!owner,
  });
  const journeys = query.data?.journeys ?? [];
  const copy = useLearningCopy();
  const visit = useLessonVisit(owner).data;
  const current = primaryJourney(journeys.filter(j => !j.course_progress?.is_complete), visit);
  const detail = useQuery({ queryKey: ['study', owner, current?.journey_id], queryFn: () => learningApi.get(current!.journey_id), enabled: !!owner && !!current });
  const next = detail.data && nextLesson(detail.data, visit);

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={{
        padding: 20,
        paddingBottom: 32,
        gap: 20,
        maxWidth: 700,
        width: '100%',
        alignSelf: 'center',
        flexGrow: 1,
      }}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          tintColor={theme.colors.accent}
          onRefresh={() => void query.refetch()}
        />
      }
    >
      {query.isPending ? (
        <View
          accessibilityRole="progressbar"
          style={{
            minHeight: 180,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
          }}
        >
          <ActivityIndicator color={theme.colors.accent} />
          <AppText muted>{t('study.loading')}</AppText>
        </View>
      ) : query.isError ? (
        <View
          style={{
            padding: 20,
            gap: 12,
            borderRadius: 20,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.border,
          }}
        >
          <AppText variant="subtitle">{t('study.loadFailedTitle')}</AppText>
          <AppText muted>{t('study.loadFailedBody')}</AppText>
          <SecondaryButton
            icon="refresh-outline"
            label={t('study.retry')}
            loading={query.isRefetching}
            onPress={() => void query.refetch()}
          />
        </View>
      ) : journeys.length === 0 ? (
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            paddingVertical: 28,
            gap: 18,
          }}
        >
          <View
            style={{
              padding: 24,
              gap: 12,
              borderRadius: 24,
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Ionicons
              name="school-outline"
              size={34}
              color={theme.colors.accent}
            />
            <AppText variant="heading">{t('study.startTitle')}</AppText>
            <AppText muted>{t('study.startBody')}</AppText>
          </View>
          <PrimaryButton
            icon={locale.language === 'ar' ? 'arrow-back' : 'arrow-forward'}
            label={t('study.createCourse')}
            onPress={() => router.push('/(app)/learning-journey')}
          />
        </View>
      ) : (
        <>
          <PrimaryButton icon="add" label={t('study.createCourse')} onPress={() => router.push('/(app)/learning-journey')} />
          {current && <View style={{ backgroundColor: theme.colors.accentSoft, borderRadius: 20, padding: 20, gap: 12 }}>
            <AppText variant="caption" weight="700">{copy.continue}</AppText>
            <AppText variant="heading" accessibilityRole="header">{next?.topic.title ?? current.career_goal}</AppText>
            {next && <AppText muted>{current.career_goal} · {t('study.minutes', { n: next.topic.estimated_minutes })}</AppText>}
            <PrimaryButton icon="book-outline" label={next ? copy[next.action] : copy.overview} onPress={() => router.push(next ? lessonRoute(current.journey_id, next.topic.id) : overviewRoute(current.journey_id))} />
          </View>}
          <View style={{ flexDirection: locale.rowDirection, gap: 8, flexWrap: 'wrap' }}>
            <SecondaryButton compact icon="library-outline" label={copy.library} onPress={() => router.push('/(app)/learning-library')} />
            <SecondaryButton compact icon="ribbon-outline" label={t('study.passport')} onPress={() => router.push('/(app)/skills-passport')} />
          </View>
          <AppText variant="subtitle" weight="700">{t('study.courses')}</AppText>
          <View style={{ gap: 12 }}>
            {journeys.map((journey) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={[
                  `${t('study.openJourney')}: ${journey.career_goal}`,
                  journey.course_progress && t('study.lessonCount', journey.course_progress),
                  journey.course_progress?.is_complete && t('study.courseComplete'),
                ].filter(Boolean).join('. ')}
                key={journey.journey_id}
                onPress={() =>
                  router.push({
                    pathname: '/(app)/learning-journey',
                    params: { id: journey.journey_id },
                  })
                }
                style={{
                  padding: 18,
                  borderRadius: 18,
                  backgroundColor: theme.colors.surface,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                }}
              >
                <View
                  style={{
                    flexDirection: locale.rowDirection,
                    alignItems: 'center',
                    gap: 14,
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: theme.colors.surfaceMuted,
                    }}
                  >
                    <Ionicons
                      name="book-outline"
                      size={22}
                      color={theme.colors.accent}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <AppText variant="subtitle" weight="700">
                      {journey.career_goal}
                    </AppText>
                    <AppText variant="caption" muted>
                      {journey.course_progress?.is_complete ? t('study.courseComplete') : t(`study.${journey.status}`)}
                    </AppText>
                    {journey.course_progress && <AppText variant="caption" muted>
                      {t('study.lessonCount', journey.course_progress)}
                    </AppText>}
                  </View>
                  <Ionicons
                    name={
                      locale.language === 'ar'
                        ? 'chevron-back'
                        : 'chevron-forward'
                    }
                    size={20}
                    color={theme.colors.textSecondary}
                  />
                </View>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}
