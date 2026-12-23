import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  AppText,
  ErrorState,
  LoadingSkeleton,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useLearningCopy } from '@/features/learning/learningCopy';
import { MaterialView } from '@/features/learning/StudyTopic';
import { learningApi } from '@/services/learningApi';
import { conceptChatRoute } from '@/features/learning/resourceContent';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

export default function StudyMaterialScreen(): React.JSX.Element {
  const { jid, mid, title, format } = useLocalSearchParams<{
    jid: string;
    mid: string;
    title?: string;
    format?: string;
  }>();
  const owner = useAuth().session?.uid ?? '';
  const router = useRouter();
  const locale = useAppLocale();
  const copy = useLearningCopy();
  const { t } = useTranslation();

  const query = useQuery({
    queryKey: ['study-material', owner, jid, mid],
    queryFn: () => learningApi.material(jid, mid),
    enabled: !!(owner && jid && mid),
  });
  const detail = useQuery({
    queryKey: ['study', owner, jid],
    queryFn: () => learningApi.get(jid),
    enabled: !!(owner && jid && query.data?.kind === 'mind_map'),
  });
  const material = query.data;
  const openConcept =
    material?.kind === 'mind_map' && !detail.isPending
      ? (concept: string) => {
          router.push(
            conceptChatRoute(
              jid,
              concept,
              material.topic,
              detail.data?.curriculum?.modules ?? [],
            ),
          );
        }
      : undefined;

  const cleanTitle =
    title && query.data && title.endsWith(` · ${t(`study.${query.data.kind}`)}`)
      ? title.slice(0, -` · ${t(`study.${query.data.kind}`)}`.length)
      : title;

  return (
    <ScreenContainer
      scrollable
      contentStyle={{
        gap: 16,
        maxWidth: 700,
        width: '100%',
        alignSelf: 'center',
        paddingBottom: 28,
      }}>
      <View style={{ alignItems: 'flex-start' }}>
        <SecondaryButton
          compact
          icon={locale.isRTL ? 'arrow-forward' : 'arrow-back'}
          label={copy.back}
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace('/(app)/learning-library')
          }
        />
      </View>

      {(query.data || cleanTitle) ? (
        <View
          style={[
            {
              padding: 16,
              borderRadius: masariRadii.lg,
              backgroundColor: masariColors.surface,
              borderWidth: 1,
              borderColor: masariColors.border,
              gap: 8,
            },
            masariShadows.card,
          ]}>
          {query.data ? (
            <View style={{ alignSelf: 'flex-start' }}>
              <StatusBadge
                tone="violet"
                icon="document-text-outline"
                label={t(`study.${query.data.kind}`)}
              />
            </View>
          ) : null}
          {cleanTitle ? (
            <AppText
              variant="title"
              weight="700"
              accessibilityRole="header"
              style={{ textAlign: locale.textAlignStart }}>
              {cleanTitle}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {query.isError ? (
        <ErrorState
          title={t('study.materialLoadFailed')}
          message={t('study.loadFailedBody')}
          retryLabel={t('study.retry')}
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <MaterialView
          key={`${owner}:${mid}:${format}`}
          item={query.data}
          onConcept={openConcept}
          owner={owner}
          jid={jid}
          format={format}
          title={title}
        />
      ) : (
        <LoadingSkeleton rows={3} />
      )}
    </ScreenContainer>
  );
}
