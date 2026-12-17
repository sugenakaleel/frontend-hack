import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppIconSource from '@/assets/icon.png';
import { AppText, PrimaryButton, SecondaryButton, TouchTarget } from '@/components/ui';
import { useAuth } from '@/features';
import { FluidIridescentBackdrop } from '@/features/onboarding/components/FluidIridescentBackdrop';
import { GeminiLiveCallView } from '@/features/onboarding/components/GeminiLiveCallView';
import { useAppLocale } from '@/hooks/useAppLocale';
import { onboardingApi } from '@/services/onboardingApi';
import { loginScreenPalette } from '@/styles/tokens';
import type { MasariStudentProfile } from '@/types/onboarding';

export default function OnboardingSetupScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const { session, syncOnboardingProgress, signOut, isSigningOut } = useAuth();

  const [profile, setProfile] = useState<MasariStudentProfile | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(() =>
    Boolean(session && !session.onboardingCompleted),
  );
  const [statusLoadError, setStatusLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [voiceStarted, setVoiceStarted] = useState(false);

  const handleProfileStateUpdate = useCallback(
    (nextProfile: MasariStudentProfile) => {
      setProfile(nextProfile);
      syncOnboardingProgress({
        onboardingStatus: nextProfile.onboarding_status,
        onboardingCompleted: nextProfile.onboarding_completed,
        missingMandatoryFields: nextProfile.missing_mandatory_fields,
        profilePhotoStatus: nextProfile.profile_photo_status,
        photoStepCompleted: nextProfile.photo_step_completed,
      });
    },
    [syncOnboardingProgress],
  );

  const fetchedKeyRef = useRef<string | null>(null);
  const userUid = session?.uid ?? null;

  useEffect(() => {
    if (!userUid) {
      return;
    }
    const requestKey = `${userUid}:${reloadNonce}`;
    if (fetchedKeyRef.current === requestKey) {
      return;
    }
    let active = true;
    onboardingApi
      .getProfile()
      .then((res) => {
        if (!active) return;
        fetchedKeyRef.current = requestKey;
        handleProfileStateUpdate(res.profile);
        if (res.profile.onboarding_completed) {
          router.replace(
            res.profile.photo_step_completed === false
              ? '/(onboarding)/photo'
              : '/(app)',
          );
          return;
        }
        setStatusLoadError(null);
        setIsCheckingStatus(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        fetchedKeyRef.current = requestKey;
        setStatusLoadError(
          error instanceof Error && error.message
            ? error.message
            : '__PROFILE_LOAD_ERROR__',
        );
        setIsCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [handleProfileStateUpdate, reloadNonce, router, userUid]);

  const handleRetryStatusLoad = useCallback(() => {
    setStatusLoadError(null);
    setIsCheckingStatus(true);
    setReloadNonce((n) => n + 1);
  }, []);

  const rowDir = locale.rowDirection;

  const topBar = (
    <View style={[styles.topBar, { flexDirection: rowDir }]}>
      <View style={[styles.brandPill, { flexDirection: rowDir }]}>
        <Image
          source={AppIconSource}
          resizeMode="contain"
          style={styles.brandIcon}
        />
        <AppText variant="bodySmall" weight="700" style={styles.brandWordmark}>
          {t('onboarding.brandName')}
        </AppText>
      </View>

      <View style={[styles.topActionsGroup, { flexDirection: rowDir }]}>
        <TouchTarget
          accessibilityRole="button"
          accessibilityLabel={t('auth.signOut')}
          disabled={isSigningOut}
          onPress={() => {
            void signOut();
          }}
          style={styles.topPillButton}>
          <AppText variant="caption" weight="600" style={styles.topPillText}>
            {isSigningOut ? t('auth.signingOut') : t('auth.signOut')}
          </AppText>
        </TouchTarget>
      </View>
    </View>
  );

  if (isCheckingStatus || statusLoadError !== null) {
    return (
      <SafeAreaView
        edges={['top', 'bottom', 'left', 'right']}
        style={styles.gateSafeRoot}>
        <FluidIridescentBackdrop />
        <View style={styles.gateRoot}>
          {topBar}

          <View style={styles.gateCenterWrap}>
            {statusLoadError !== null ? (
              <View style={styles.errorCard}>
                <AppText
                  variant="heading"
                  weight="700"
                  style={styles.gateTitle}>
                  {t('onboarding.statusError')}
                </AppText>
                <AppText variant="bodySmall" style={styles.errorBodyText}>
                  {statusLoadError === '__PROFILE_LOAD_ERROR__'
                    ? t('onboarding.profileLoadError')
                    : statusLoadError}
                </AppText>
                <View style={[styles.errorButtonRow, { flexDirection: rowDir }]}>
                  <TouchTarget
                    accessibilityRole="button"
                    accessibilityLabel={t('onboarding.completeManuallyButton')}
                    onPress={() => {
                      router.replace('/(onboarding)/manual');
                    }}
                    style={styles.manualFallbackBtn}>
                    <AppText
                      variant="bodySmall"
                      weight="600"
                      style={styles.manualFallbackText}>
                      {t('onboarding.completeManuallyButton')}
                    </AppText>
                  </TouchTarget>

                  <TouchTarget
                    accessibilityRole="button"
                    accessibilityLabel={t('onboarding.retryCall')}
                    onPress={handleRetryStatusLoad}
                    style={styles.retryPrimaryBtn}>
                    <AppText
                      variant="bodySmall"
                      weight="700"
                      style={styles.retryPrimaryText}>
                      {t('onboarding.retryCall')}
                    </AppText>
                  </TouchTarget>
                </View>
              </View>
            ) : (
              <View style={styles.loadingCard}>
                <ActivityIndicator
                  size="small"
                  color={loginScreenPalette.primaryGreen}
                />
                <AppText
                  variant="bodySmall"
                  weight="600"
                  style={styles.loadingText}>
                  {t('onboarding.statusCheckingProfile')}
                </AppText>
              </View>
            )}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!voiceStarted) return <SafeAreaView style={[styles.gateSafeRoot, { backgroundColor: loginScreenPalette.background }]}><View style={styles.gateRoot}>
    {topBar}<View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
      <AppText variant="heading" accessibilityRole="header">{locale.isRTL ? 'لنتعرف عليك' : 'Let’s set up your profile'}</AppText>
      <AppText muted>{locale.isRTL ? 'يسألك مساري سؤالاً قصيراً في كل مرة. يمكنك الانتقال إلى الكتابة متى شئت.' : 'Masari asks one short question at a time. You can switch to typing whenever you like.'}</AppText>
      <PrimaryButton icon="mic-outline" label={locale.isRTL ? 'ابدأ الإعداد الصوتي' : 'Start voice setup'} onPress={() => setVoiceStarted(true)} />
      <SecondaryButton icon="create-outline" label={locale.isRTL ? 'الإعداد يدوياً' : 'Set up manually'} onPress={() => router.replace('/(onboarding)/manual')} />
    </View></View></SafeAreaView>;

  return (
    <GeminiLiveCallView
      mode="onboarding"
      autoStart
      initialProfile={profile}
      topBarSlot={topBar}
      onProfileUpdated={handleProfileStateUpdate}
      onEndToManualOrClose={(latest) => {
        if (latest) {
          handleProfileStateUpdate(latest);
        }
        if (latest?.onboarding_completed) {
          router.replace(
            latest.photo_step_completed === false
              ? '/(onboarding)/photo'
              : '/(app)',
          );
        } else {
          router.replace('/(onboarding)/manual');
        }
      }}
      onOnboardingCompleted={(completedProf) => {
        handleProfileStateUpdate(completedProf);
        router.replace(
          completedProf.photo_step_completed === false
            ? '/(onboarding)/photo'
            : '/(app)',
        );
      }}
      onPhotoActionRequested={(evt) => {
        if (evt.profile) {
          handleProfileStateUpdate(evt.profile);
        }
        router.replace('/(onboarding)/photo?autoCamera=1');
      }}
    />
  );
}

const styles = StyleSheet.create({
  gateSafeRoot: {
    flex: 1,
    backgroundColor: '#EEF5FF',
  },
  gateRoot: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  brandPill: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
  },
  brandIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
  },
  brandWordmark: {
    color: loginScreenPalette.textPrimary,
  },
  topActionsGroup: {
    alignItems: 'center',
    gap: 8,
  },
  topPillButton: {
    minHeight: 36,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
  },
  topPillText: {
    color: loginScreenPalette.textPrimary,
  },
  gateCenterWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
  },
  loadingText: {
    color: loginScreenPalette.textPrimary,
  },
  errorCard: {
    width: '100%',
    padding: 20,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: '#FECDD3',
    gap: 12,
  },
  gateTitle: {
    fontSize: 19,
    lineHeight: 25,
    color: loginScreenPalette.textPrimary,
  },
  errorBodyText: {
    color: loginScreenPalette.textSecondary,
    lineHeight: 20,
  },
  errorButtonRow: {
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  manualFallbackBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(203, 213, 225, 0.95)',
    backgroundColor: '#FFFFFF',
  },
  manualFallbackText: {
    color: loginScreenPalette.textPrimary,
  },
  retryPrimaryBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: loginScreenPalette.primaryGreen,
  },
  retryPrimaryText: {
    color: '#FFFFFF',
  },
});
