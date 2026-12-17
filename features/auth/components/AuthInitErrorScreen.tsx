import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, ScreenContainer, TouchTarget } from '@/components/ui';
import { MasariBrandArtwork } from '@/features/auth/components/MasariBrandArtwork';
import { useAppTheme } from '@/hooks/useAppTheme';

export interface AuthInitErrorScreenProps {
  readonly onRetry: () => void;
  readonly onResetToSignIn: () => void;
}

/**
 * Recoverable authentication initialization error screen.
 * Ensures startup verification errors never silently treat the user as authenticated.
 */
export function AuthInitErrorScreen({
  onRetry,
  onResetToSignIn,
}: AuthInitErrorScreenProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const theme = useAppTheme();

  return (
    <ScreenContainer scrollable>
      <View style={styles.container}>
        <MasariBrandArtwork compact />
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <AppText variant="title" style={styles.centeredText}>
            {t('auth.initErrorTitle')}
          </AppText>
          <AppText variant="bodySmall" muted style={[styles.centeredText, styles.description]}>
            {t('auth.initErrorDescription')}
          </AppText>

          <TouchTarget
            accessibilityLabel={t('auth.retryInitialization')}
            onPress={onRetry}
            style={[styles.primaryButton, { backgroundColor: theme.colors.accent }]}>
            <AppText
              variant="body"
              style={[styles.primaryButtonText, { color: theme.colors.accentForeground }]}>
              {t('auth.retryInitialization')}
            </AppText>
          </TouchTarget>

          <TouchTarget
            accessibilityLabel={t('auth.resetToSignIn')}
            onPress={onResetToSignIn}
            style={[styles.secondaryButton, { borderColor: theme.colors.border }]}>
            <AppText variant="bodySmall" style={styles.secondaryButtonText}>
              {t('auth.resetToSignIn')}
            </AppText>
          </TouchTarget>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 20,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
  },
  centeredText: {
    textAlign: 'center',
  },
  description: {
    marginTop: 10,
    marginBottom: 24,
  },
  primaryButton: {
    width: '100%',
    borderRadius: 999,
    paddingVertical: 13,
    paddingHorizontal: 20,
  },
  primaryButtonText: {
    fontWeight: '600',
  },
  secondaryButton: {
    width: '100%',
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 12,
  },
  secondaryButtonText: {
    fontWeight: '600',
  },
});
