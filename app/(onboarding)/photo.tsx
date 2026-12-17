import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/ui';
import { useAuth } from '@/features';
import { ProfilePhotoCaptureFlow } from '@/features/onboarding/components/ProfilePhotoCaptureFlow';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors } from '@/styles/tokens';
import type { MasariStudentProfile } from '@/types/onboarding';

export default function OnboardingPhotoSetupScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const router = useRouter();
  const params = useLocalSearchParams<{ autoCamera?: string }>();
  const { session, syncOnboardingProgress } = useAuth();
  const sessionUid = session?.uid ?? null;
  const bindUser = useStudentWorkspaceStore((s) => s.bindUser);
  const syncStoreProfile = useStudentWorkspaceStore((s) => s.syncProfile);

  const finalizeAndEnterHome = useCallback(
    (updatedProfile?: MasariStudentProfile) => {
      if (updatedProfile) {
        if (sessionUid) {
          bindUser(sessionUid);
          syncStoreProfile(updatedProfile);
        }
        syncOnboardingProgress({
          onboardingStatus: updatedProfile.onboarding_status,
          onboardingCompleted: updatedProfile.onboarding_completed,
          missingMandatoryFields: updatedProfile.missing_mandatory_fields,
          profilePhotoStatus: updatedProfile.profile_photo_status ?? 'skipped',
          photoStepCompleted: updatedProfile.photo_step_completed ?? true,
        });
      } else {
        syncOnboardingProgress({
          onboardingStatus: 'completed',
          onboardingCompleted: true,
          missingMandatoryFields: [],
          profilePhotoStatus: 'skipped',
          photoStepCompleted: true,
        });
      }
      router.replace('/(app)');
    },
    [bindUser, router, sessionUid, syncOnboardingProgress, syncStoreProfile],
  );

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.safeArea}>
      <AppHeader
        title={t('photo.cameraTitle')}
        showBrandMark
        onBack={() => finalizeAndEnterHome()}
        backLabel={t('photo.skipForNowButton')}
      />
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <View style={styles.inner}>
          <ProfilePhotoCaptureFlow
            isOnboardingStep
            autoOpenCamera={params.autoCamera === '1'}
            onPhotoCompleted={finalizeAndEnterHome}
            onSkipOrClose={finalizeAndEnterHome}
          />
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
