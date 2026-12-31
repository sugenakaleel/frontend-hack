import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppHeader, AppText, ScreenContainer } from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import { AgentActivityPanel } from '@/features/home/AgentActivityPanel';
import { defaultEmptyAgentActivityBoundary } from '@/features/home/agentActivityTypes';
import { useAppLocale } from '@/hooks/useAppLocale';

export default function ActivityPanelScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const { session } = useAuth();
  const owner = session?.uid ?? '';

  const activityQuery = useQuery({
    queryKey: ['agent-activity-panel', owner],
    queryFn: () => defaultEmptyAgentActivityBoundary.loadActivities(),
    enabled: !!owner,
  });

  return (
    <ScreenContainer
      scrollable
      edges={['top', 'bottom', 'left', 'right']}
      contentStyle={styles.container}>
      <AppHeader
        title={t('activityPanel.title')}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(app)')
        }
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
          {t('activityPanel.subtitle')}
        </AppText>

        <AgentActivityPanel
          data={activityQuery.data}
          isLoading={activityQuery.isPending}
          errorMessage={
            activityQuery.isError ? t('activityPanel.errorBody') : null
          }
          onRetry={() => {
            void activityQuery.refetch();
          }}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 0, paddingVertical: 0, maxWidth: '100%' },
  body: {
    padding: 20,
    gap: 14,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: 32,
  },
});
