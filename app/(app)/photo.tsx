import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader, LoadingSkeleton } from '@/components/ui';
import { useAuth } from '@/features';
import { ProfilePhotoCaptureFlow } from '@/features/onboarding/components/ProfilePhotoCaptureFlow';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors } from '@/styles/tokens';
import type { MasariStudentProfile } from '@/types/onboarding';

/**
 * Canonical authenticated Masari profile-photo management screen.
 * All photo entry points (Profile hero avatar/action, Home next step, and Voice Agent handoff)
 * route here so there is strictly one state machine, one custom camera, and one upload pipeline.
 */
export default function CanonicalAppPhotoScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const router = useRouter();
  const params = useLocalSearchParams<{
    autoCamera?: string;
    enhanceCurrent?: string;
  }>();
  const { session, syncOnboardingProgress } = useAuth();

  const profile = useStudentWorkspaceStore((s) => s.profile);
  const loadingProfile = useStudentWorkspaceStore((s) => s.loadingProfile);
  const loadInitialProfile = useStudentWorkspaceStore(
    (s) => s.loadInitialProfile,
  );
  const syncProfile = useStudentWorkspaceStore((s) => s.syncProfile);
  const setActiveTab = useStudentWorkspaceStore((s) => s.setActiveTab);

  const userUid = session?.uid ?? null;

  useEffect(() => {
    if (!userUid) {
      return;
    }
    void loadInitialProfile(userUid);
  }, [loadInitialProfile, userUid]);

  const existingPhotoUrl =
    profile?.has_approved_profile_photo && profile.profile_photo_url
      ? profile.profile_photo_url
      : null;

  const returnToPreviousScreen = useCallback(
    (updatedProfile?: MasariStudentProfile) => {
      if (updatedProfile) {
        syncProfile(updatedProfile);
        syncOnboardingProgress({
          onboardingStatus: updatedProfile.onboarding_status,
          onboardingCompleted: updatedProfile.onboarding_completed,
          missingMandatoryFields: updatedProfile.missing_mandatory_fields,
          profilePhotoStatus: updatedProfile.profile_photo_status ?? 'skipped',
          photoStepCompleted: updatedProfile.photo_step_completed ?? true,
        });
      }
      if (router.canGoBack()) {
        router.back();
      } else {
        setActiveTab('profile');
        router.replace('/(app)');
      }
    },
    [router, setActiveTab, syncOnboardingProgress, syncProfile],
  );

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.safeArea}>
      <AppHeader
        title={t('photo.cameraTitle')}
        onBack={() => returnToPreviousScreen()}
        backLabel={t('photo.cancelButton')}
      />
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <View style={styles.inner}>
          {params.enhanceCurrent === '1' && loadingProfile && !profile ? (
            <LoadingSkeleton rows={2} />
          ) : (
            <ProfilePhotoCaptureFlow
              isOnboardingStep={false}
              existingProfilePhotoUrl={existingPhotoUrl}
              startWithEnhanceExisting={params.enhanceCurrent === '1'}
              autoOpenCamera={params.autoCamera === '1'}
              onPhotoCompleted={returnToPreviousScreen}
              onSkipOrClose={returnToPreviousScreen}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: masariColors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  inner: {
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },
});
