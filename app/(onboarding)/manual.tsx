import AsyncStorage from '@react-native-async-storage/async-storage';
import { MasariLiveAudio } from '@/modules/masari-live-audio';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppHeader,
  AppText,
  ErrorState,
  LoadingSkeleton,
} from '@/components/ui';
import { useAuth } from '@/features';
import {
  mergeRegistrationIntoEmptyProfileFields,
  studentRegistrationRepository,
} from '@/features/auth/studentRegistration';
import { AboutMeSectionCard } from '@/features/onboarding/components/AboutMeSectionCard';
import { StudentProfileForm } from '@/features/onboarding/components/StudentProfileForm';
import { onboardingApi } from '@/services/onboardingApi';
import { masariColors, masariLayout } from '@/styles/tokens';
import type {
  MasariStudentProfile,
  UploadedCvSummary,
} from '@/types/onboarding';

const regRepo = studentRegistrationRepository(AsyncStorage);

export default function ManualOnboardingScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const router = useRouter();
  const { session, syncOnboardingProgress } = useAuth();

  const [profile, setProfile] = useState<MasariStudentProfile | null>(null);
  const [cvs, setCvs] = useState<readonly UploadedCvSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleProfileUpdate = useCallback(
    (updated: MasariStudentProfile) => {
      setProfile(updated);
      syncOnboardingProgress({
        onboardingStatus: updated.onboarding_status,
        onboardingCompleted: updated.onboarding_completed,
        missingMandatoryFields: updated.missing_mandatory_fields,
        profilePhotoStatus: updated.profile_photo_status,
        photoStepCompleted: updated.photo_step_completed,
      });
    },
    [syncOnboardingProgress],
  );

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await onboardingApi.getProfile();
      const reg = await regRepo.loadForEmail(res.profile.email).catch(() => null);
      setCvs(res.cv_documents);
      handleProfileUpdate(mergeRegistrationIntoEmptyProfileFields(res.profile, reg));
    } catch (error) {
      setErrorMsg(
        error instanceof Error && error.message
          ? error.message
          : '__UNEXPECTED__',
      );
    } finally {
      setLoading(false);
    }
  }, [handleProfileUpdate]);

  const fetchedUidRef = useRef<string | null>(null);
  const userUid = session?.uid ?? null;

  useEffect(() => {
    if (!userUid || fetchedUidRef.current === userUid) {
      return;
    }
    let active = true;
    onboardingApi
      .getProfile()
      .then(async (res) => {
        const reg = await regRepo.loadForEmail(res.profile.email).catch(() => null);
        if (!active) return;
        fetchedUidRef.current = userUid;
        setErrorMsg(null);
        setCvs(res.cv_documents);
        handleProfileUpdate(mergeRegistrationIntoEmptyProfileFields(res.profile, reg));
      })
      .catch((error: unknown) => {
        if (!active) return;
        fetchedUidRef.current = userUid;
        setErrorMsg(
          error instanceof Error && error.message
            ? error.message
            : '__UNEXPECTED__',
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [handleProfileUpdate, userUid]);

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.safeArea}>
      <AppHeader
        title={t('onboarding.manualHeaderTitle')}
        showBrandMark
        onBack={MasariLiveAudio.isAvailable() ? () => router.replace('/(onboarding)/setup') : undefined}
        backLabel={t('onboarding.resumeVoiceButton')}
      />
      <ScrollView
        style={styles.flexOne}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.container}>
        <AppText variant="bodySmall" style={styles.headerSubtitle}>
          {t('onboarding.manualHeaderSubtitle')}
        </AppText>

        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : errorMsg || !profile ? (
          <ErrorState
            title={t('onboarding.manualHeaderTitle')}
            message={
              errorMsg && errorMsg !== '__UNEXPECTED__'
                ? errorMsg
                : t('errors.unexpected')
            }
            retryLabel={t('auth.retryInitialization')}
            onRetry={() => {
              void fetchProfile();
            }}
          />
        ) : (
          <StudentProfileForm
            profile={profile}
            uploadedCvs={cvs}
            isOnboardingMode
            aboutMeSection={
              <AboutMeSectionCard
                initialText={profile.additional_information}
                initialSavedAt={profile.additional_information_updated_at}
                onProfileSynced={handleProfileUpdate}
              />
            }
            onResumeVoiceCall={MasariLiveAudio.isAvailable() ? () => router.replace('/(onboarding)/setup?autoCall=1') : undefined}
            onProfileSaved={handleProfileUpdate}
            onOnboardingCompleted={(completedProfile) => {
              handleProfileUpdate(completedProfile);
              router.replace(
                completedProfile.photo_step_completed === false
                  ? '/(onboarding)/photo'
                  : '/(app)',
              );
            }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: masariColors.background,
  },
  flexOne: {
    flex: 1,
  },
  container: {
    paddingHorizontal: masariLayout.screenPaddingX,
    paddingVertical: 16,
    gap: 16,
  },
  headerSubtitle: {
    color: masariColors.textSecondary,
    lineHeight: 20,
  },
});
