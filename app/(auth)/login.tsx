import { Ionicons } from '@expo/vector-icons';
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

import { AppText, StatusBadge } from '@/components/ui';
import {
  GoogleSignInButton,
  MasariBrandArtwork,
  useAuth,
} from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import {
  loginScreenPalette,
  masariColors,
  masariRadii,
  masariShadows,
} from '@/styles/tokens';

const VALUE_PROPS: readonly {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly key: string;
}[] = [
  { icon: 'compass-outline', key: 'auth.valuePropCareer' },
  { icon: 'book-outline', key: 'auth.valuePropLearning' },
  { icon: 'mic-outline', key: 'auth.valuePropInterviews' },
];

export default function MasariLoginScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const { width, height } = useWindowDimensions();
  const { actionError, isSigningIn, signInWithGoogle } = useAuth();

  const isCompactWidth = width < 360;
  const isShortHeight = height < 700;
  const horizontalMargin = isCompactWidth ? 18 : 24;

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
              { minHeight: isShortHeight ? 10 : 20 },
            ]}
          />

          <View style={styles.heroCluster}>
            <MasariBrandArtwork accessibilityLabel="TawteenPro mascot and logo" />

            <View style={styles.badgeRow}>
              <StatusBadge
                tone="primary"
                icon="sparkles-outline"
                label={t('auth.badgeUae')}
              />
            </View>

            <View
              style={[
                styles.copySection,
                { marginTop: isShortHeight ? 8 : 12 },
              ]}>
              <AppText
                variant="heading"
                accessibilityRole="header"
                maxFontSizeMultiplier={1.3}
                style={[
                  styles.headingText,
                  {
                    fontSize: isCompactWidth || isShortHeight ? 24 : 28,
                    lineHeight: isCompactWidth || isShortHeight ? 30 : 36,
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
                    fontSize: isCompactWidth || isShortHeight ? 14 : 16,
                    lineHeight: isCompactWidth || isShortHeight ? 20 : 24,
                  },
                ]}>
                {t('auth.welcomeSubtitle')}
              </AppText>
            </View>

            <View style={[styles.highlightsCard, masariShadows.card]}>
              {VALUE_PROPS.map((item) => (
                <View
                  key={item.key}
                  style={[styles.highlightRow, { flexDirection: locale.rowDirection }]}>
                  <View style={styles.highlightIconWrap}>
                    <Ionicons
                      name={item.icon}
                      size={17}
                      color={masariColors.primary}
                    />
                  </View>
                  <AppText
                    variant="bodySmall"
                    weight="500"
                    style={[
                      styles.highlightText,
                      { textAlign: locale.textAlignStart },
                    ]}>
                    {t(item.key)}
                  </AppText>
                </View>
              ))}
            </View>

            <View
              style={[
                styles.actionSection,
                { marginTop: isShortHeight ? 18 : 24 },
              ]}>
              {actionError !== null ? (
                <View
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={[styles.errorBanner, { flexDirection: locale.rowDirection }]}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={18}
                    color={loginScreenPalette.dangerText}
                  />
                  <AppText
                    variant="bodySmall"
                    style={[
                      styles.errorText,
                      { textAlign: locale.textAlignStart },
                    ]}>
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
              { minHeight: isShortHeight ? 14 : 24 },
            ]}
          />

          <View
            style={[
              styles.footerSection,
              { paddingBottom: isShortHeight ? 10 : 16 },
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
    maxWidth: 440,
    alignSelf: 'center',
  },
  topSpacer: {
    flex: 0.6,
  },
  bottomSpacer: {
    flex: 0.8,
  },
  heroCluster: {
    width: '100%',
    alignItems: 'center',
  },
  badgeRow: {
    marginTop: 10,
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
    marginTop: 8,
    maxWidth: 328,
    color: loginScreenPalette.textSecondary,
    fontWeight: '400',
    textAlign: 'center',
    includeFontPadding: false,
  },
  highlightsCard: {
    width: '100%',
    maxWidth: 380,
    marginTop: 18,
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 14,
    gap: 10,
  },
  highlightRow: {
    alignItems: 'center',
    gap: 10,
  },
  highlightIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  highlightText: {
    flex: 1,
    color: masariColors.textPrimary,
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
    alignItems: 'flex-start',
    gap: 10,
  },
  errorText: {
    flex: 1,
    color: loginScreenPalette.dangerText,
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
