import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui';
import {
  GoogleSignInButton,
  MasariBrandArtwork,
  useAuth,
} from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { loginScreenPalette } from '@/styles/tokens';

export default function MasariLoginScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const { width, height } = useWindowDimensions();
  const { actionError, isSigningIn, signInWithGoogle } = useAuth();

  const isCompactWidth = width < 360;
  const isShortHeight = height < 700;
  const horizontalMargin = isCompactWidth ? 20 : 24;

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: horizontalMargin },
        ]}>
        <View style={styles.column}>
          <View
            style={[
              styles.topSpacer,
              { minHeight: isShortHeight ? 14 : 24 },
            ]}
          />

          <View style={styles.heroCluster}>
            <MasariBrandArtwork accessibilityLabel="Masari mascot and logo" />

            <View
              style={[
                styles.copySection,
                { marginTop: isShortHeight ? 10 : 16 },
              ]}>
              <AppText
                variant="heading"
                accessibilityRole="header"
                maxFontSizeMultiplier={1.3}
                style={[
                  styles.headingText,
                  {
                    fontSize: isCompactWidth || isShortHeight ? 25 : 28,
                    lineHeight: isCompactWidth || isShortHeight ? 32 : 36,
                    letterSpacing: locale.isRTL ? 0 : -0.4,
                  },
                ]}>
                {t('auth.welcomeTitle')}
              </AppText>

              <AppText
                variant="body"
                maxFontSizeMultiplier={1.3}
                style={[
                  styles.subtitleText,
                  {
                    fontSize: isCompactWidth || isShortHeight ? 15 : 16,
                    lineHeight: isCompactWidth || isShortHeight ? 22 : 24,
                  },
                ]}>
                {t('auth.welcomeSubtitle')}
              </AppText>
            </View>

            <View
              style={[
                styles.actionSection,
                { marginTop: isShortHeight ? 26 : 36 },
              ]}>
              {actionError !== null ? (
                <View
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={styles.errorBanner}>
                  <AppText variant="bodySmall" style={styles.errorText}>
                    {t(actionError.messageKey, {
                      defaultValue: actionError.fallbackMessage,
                    })}
                  </AppText>
                </View>
              ) : null}

              <GoogleSignInButton
                label={t('auth.continueWithGoogle')}
                loadingLabel={t('auth.signingIn')}
                loading={isSigningIn}
                onPress={() => {
                  void signInWithGoogle();
                }}
              />
            </View>
          </View>

          <View
            style={[
              styles.bottomSpacer,
              { minHeight: isShortHeight ? 20 : 32 },
            ]}
          />

          <View
            style={[
              styles.footerSection,
              { paddingBottom: isShortHeight ? 8 : 14 },
            ]}>
            <AppText
              variant="caption"
              maxFontSizeMultiplier={1.25}
              style={styles.legalText}>
              {t('auth.legalNotice')}
            </AppText>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: loginScreenPalette.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  topSpacer: {
    flex: 0.9,
  },
  bottomSpacer: {
    flex: 1.1,
  },
  heroCluster: {
    width: '100%',
    alignItems: 'center',
  },
  copySection: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  headingText: {
    color: loginScreenPalette.textPrimary,
    fontWeight: '700',
    textAlign: 'center',
    includeFontPadding: false,
  },
  subtitleText: {
    marginTop: 10,
    maxWidth: 316,
    color: loginScreenPalette.textSecondary,
    fontWeight: '400',
    textAlign: 'center',
    includeFontPadding: false,
  },
  actionSection: {
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
    gap: 12,
  },
  errorBanner: {
    backgroundColor: loginScreenPalette.dangerBg,
    borderColor: loginScreenPalette.dangerBorder,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorText: {
    color: loginScreenPalette.dangerText,
    textAlign: 'center',
    fontWeight: '500',
  },
  footerSection: {
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  legalText: {
    maxWidth: 336,
    color: loginScreenPalette.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '400',
    textAlign: 'center',
    includeFontPadding: false,
  },
});
