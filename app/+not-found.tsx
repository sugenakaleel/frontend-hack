import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { appLogger } from '@/utils/logger';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ScreenContainer } from '@/components/ui';
import { masariColors } from '@/styles/tokens';

export default function NotFoundRoute(): React.JSX.Element {
  const { t } = useTranslation('common');
  const router = useRouter();
  useEffect(() => { appLogger.warn('[MasariNavigation] route_not_found'); }, []);

  return (
    <ScreenContainer
      keyboardAvoiding={false}
      backgroundColor={masariColors.background}>
      <View style={styles.centered}>
        <EmptyState
          icon="compass-outline"
          title={t('foundation.notFoundTitle')}
          description={t('foundation.notFoundDescription')}
          actionLabel={t('profile.backToHome')}
          onAction={() => router.replace('/')}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
  },
});
