import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppIconSource from '@/assets/icon.png';
import {
  AppHeader,
  AppText,
  ErrorState,
  IconButton,
  LoadingSkeleton,
  PrimaryButton,
  ProfileHero,
  ProfileSection,
  SecondaryButton,
  TouchTarget,
  type BottomNavDestination,
} from '@/components/ui';
import { useAuth } from '@/features';
import { WorkspaceNavigation } from '@/features/home/WorkspaceNavigation';
import { AboutMeSectionCard } from '@/features/onboarding/components/AboutMeSectionCard';
import { GeminiLiveCallView } from '@/features/onboarding/components/GeminiLiveCallView';
import { ResumeDocumentsCard } from '@/features/onboarding/components/ResumeDocumentsCard';
import { StudentProfileForm } from '@/features/onboarding/components/StudentProfileForm';
import { useAppLocale } from '@/hooks/useAppLocale';
import { onboardingApi } from '@/services/onboardingApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariLayout, masariRadii } from '@/styles/tokens';
import type { MasariStudentProfile } from '@/types/onboarding';

export interface StudentProfilePaneProps {
  readonly embeddedInWorkspace?: boolean;
}

export function StudentProfilePane({
  embeddedInWorkspace = false,
}: StudentProfilePaneProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const params = useLocalSearchParams<{
    voice?: string;
    edit?: string;
  }>();
  const { session, syncOnboardingProgress, signOut, isSigningOut } = useAuth();
  const userUid = session?.uid ?? null;

  const profile = useStudentWorkspaceStore((s) => s.profile);
  const cvs = useStudentWorkspaceStore((s) => s.cvDocuments);
  const loading = useStudentWorkspaceStore((s) => s.loadingProfile);
  const refreshing = useStudentWorkspaceStore((s) => s.refreshingProfile);
  const errorMsg = useStudentWorkspaceStore((s) => s.profileError);
  const loadInitialProfile = useStudentWorkspaceStore(
    (s) => s.loadInitialProfile,
  );
  const refreshProfile = useStudentWorkspaceStore((s) => s.refreshProfile);
  const syncStoreProfile = useStudentWorkspaceStore((s) => s.syncProfile);
  const setActiveTab = useStudentWorkspaceStore((s) => s.setActiveTab);
  const profileEditMode = useStudentWorkspaceStore((s) => s.profileEditMode);
  const setProfileEditMode = useStudentWorkspaceStore(
    (s) => s.setProfileEditMode,
  );
  const profileVoiceModalOpen = useStudentWorkspaceStore(
    (s) => s.profileVoiceModalOpen,
  );
  const setProfileVoiceModalOpen = useStudentWorkspaceStore(
    (s) => s.setProfileVoiceModalOpen,
  );

  const isEditing = profileEditMode || params.edit === '1';
  const isVoiceModalVisible = profileVoiceModalOpen || params.voice === '1';

  const section = useStudentWorkspaceStore((s) => s.profileSection);
  const setSection = useStudentWorkspaceStore((s) => s.setProfileSection);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [photoModalStep, setPhotoModalStep] = useState<
    'options' | 'confirm_remove'
  >('options');
  const [photoMutationBusy, setPhotoMutationBusy] = useState(false);
  const [photoActionError, setPhotoActionError] = useState<string | null>(null);

  const [formResetVersion, setFormResetVersion] = useState(0);
  const [formSaveState, setFormSaveState] = useState({ dirty: false, saving: false });
  const [aboutSaveState, setAboutSaveState] = useState({ dirty: false, saving: false });
  const [documentsBusy, setDocumentsBusy] = useState(false);
  const hasUnsavedEdits = formSaveState.dirty || formSaveState.saving || aboutSaveState.dirty || aboutSaveState.saving || documentsBusy;

  const closeVoiceModal = useCallback(() => {
    setProfileVoiceModalOpen(false);
    if (params.voice === '1') {
      router.setParams({ voice: undefined });
    }
  }, [params.voice, router, setProfileVoiceModalOpen]);

  const closePhotoModal = useCallback(() => {
    if (photoMutationBusy) return;
    setPhotoModalOpen(false);
    setPhotoModalStep('options');
    setPhotoActionError(null);
  }, [photoMutationBusy]);

  const toggleEditing = useCallback(
    (next: boolean) => {
      if ((!next && hasUnsavedEdits) || documentsBusy) {
        Alert.alert(t('profileEditor.unsavedTitle'), t('profileEditor.unsavedBody'));
        return;
      }
      if (next && refreshing) return;
      setProfileEditMode(next);
      if (!next && params.edit === '1') {
        router.setParams({ edit: undefined });
      }
    },
    [params.edit, router, setProfileEditMode, hasUnsavedEdits, documentsBusy, refreshing, t],
  );

  const syncAuthProgressOnly = useCallback(
    (updated: MasariStudentProfile) => {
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

  const handleProfileSynced = useCallback(
    (updated: MasariStudentProfile, bumpFormKey = false) => {
      syncStoreProfile(updated);
      if (bumpFormKey) {
        setFormResetVersion((v) => v + 1);
      }
      syncAuthProgressOnly(updated);
    },
    [syncAuthProgressOnly, syncStoreProfile],
  );

  // Load initial profile once if not already hydrated in workspace store — never on page switches
  useEffect(() => {
    if (!userUid) {
      return;
    }
    void loadInitialProfile(userUid, syncAuthProgressOnly);
  }, [loadInitialProfile, syncAuthProgressOnly, userUid]);

  // Explicit full reload triggered strictly by user pull-to-refresh or retry CTA
  const handleManualRefresh = useCallback(() => {
    if (!userUid || (profile && isEditing) || hasUnsavedEdits) return;
    void refreshProfile(userUid, syncAuthProgressOnly);
  }, [hasUnsavedEdits, isEditing, profile, refreshProfile, syncAuthProgressOnly, userUid]);

  const openCanonicalPhotoScreen = useCallback(
    (options?: {
      readonly autoCamera?: boolean;
      readonly enhanceCurrent?: boolean;
    }) => {
      setPhotoActionError(null);
      setPhotoModalOpen(false);
      setPhotoModalStep('options');
      if (options?.enhanceCurrent) {
        router.push('/(app)/photo?enhanceCurrent=1');
        return;
      }
      if (options?.autoCamera) {
        router.push('/(app)/photo?autoCamera=1');
        return;
      }
      router.push('/(app)/photo');
    },
    [router],
  );

  const updateSavedPhoto = useCallback(async (action: 'remove' | 'restore') => {
    if (photoMutationBusy) return;
    setPhotoMutationBusy(true);
    setPhotoActionError(null);
    try {
      const res = action === 'restore'
        ? await onboardingApi.useStoredOriginalPhoto()
        : await onboardingApi.removeProfilePhoto();
      handleProfileSynced(res.profile, false);
      setPhotoModalOpen(false);
      setPhotoModalStep('options');
    } catch (error) {
      setPhotoActionError(
        error instanceof Error ? error.message : t('errors.unexpected'),
      );
    } finally {
      setPhotoMutationBusy(false);
    }
  }, [handleProfileSynced, photoMutationBusy, t]);

  const handleBottomNavSelect = useCallback(
    (dest: BottomNavDestination) => {
      if (dest === 'profile') return;
      if (!embeddedInWorkspace && hasUnsavedEdits) {
        Alert.alert(t('profileEditor.unsavedTitle'), t('profileEditor.unsavedBody'));
        return;
      }
      setActiveTab(dest);
      if (!embeddedInWorkspace) {
        router.replace('/(app)');
      }
    },
    [embeddedInWorkspace, hasUnsavedEdits, router, setActiveTab, t],
  );

  const rowDir = locale.rowDirection;

  const avatarInitials = useMemo(() => {
    const name = profile?.full_name.trim() || '';
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'M';
    if (parts.length === 1) return (parts[0]?.[0] ?? 'M').toUpperCase();
    return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
  }, [profile?.full_name]);

  const educationSummary = useMemo(() => {
    if (!profile) return '';
    const parts: string[] = [];
    if (profile.education_level) {
      parts.push(t(`onboarding.edu_${profile.education_level}`));
    }
    if (profile.institution) {
      parts.push(profile.institution);
    }
    return parts.join(' • ');
  }, [profile, t]);

  const primaryField = profile?.field_of_study || profile?.major_or_course || '';

  const socialLinks = useMemo(() => {
    if (!profile) return [];
    const list: {
      readonly label: string;
      readonly url: string;
      readonly icon: keyof typeof Ionicons.glyphMap;
    }[] = [];
    if (profile.linkedin_url) {
      list.push({
        label: 'LinkedIn',
        url: profile.linkedin_url,
        icon: 'logo-linkedin',
      });
    }
    if (profile.github_url) {
      list.push({
        label: 'GitHub',
        url: profile.github_url,
        icon: 'logo-github',
      });
    }
    const portfolio =
      profile.portfolio_url ||
      (profile.portfolio_or_github_url &&
      profile.portfolio_or_github_url !== profile.github_url
        ? profile.portfolio_or_github_url
        : '');
    if (portfolio) {
      list.push({
        label: 'Portfolio',
        url: portfolio,
        icon: 'globe-outline',
      });
    }
    return list;
  }, [profile]);

  const hasApprovedPhoto = Boolean(
    profile?.has_approved_profile_photo && profile.profile_photo_url,
  );

  const RootContainer = embeddedInWorkspace ? View : SafeAreaView;
  const rootProps = embeddedInWorkspace
    ? { style: styles.safeArea }
    : {
        edges: ['top', 'bottom', 'left', 'right'] as const,
        style: styles.safeArea,
      };

  return (
    <RootContainer {...rootProps}>
      {!embeddedInWorkspace ? (
        <AppHeader
          title={
            isEditing
              ? t('onboarding.manualEditTitle')
              : t('profileView.pageTitle')
          }
          onBack={() => {
            if (isEditing) {
              toggleEditing(false);
            } else {
              setActiveTab('home');
              router.replace('/(app)');
            }
          }}
          backLabel={t('profile.backToHome')}
        />
      ) : null}

      <ScrollView
        style={styles.flexOne}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={
          <RefreshControl
            enabled={!profile || (!isEditing && !hasUnsavedEdits)}
            refreshing={refreshing}
            onRefresh={handleManualRefresh}
            tintColor={masariColors.primary}
            colors={[masariColors.primary]}
          />
        }
        contentContainerStyle={styles.scrollContent}>
        {loading && !profile ? (
          <LoadingSkeleton rows={3} />
        ) : !profile ? (
          <ErrorState
            title={t('profileView.pageTitle')}
            message={
              errorMsg && errorMsg !== '__UNEXPECTED__'
                ? errorMsg
                : t('errors.unexpected')
            }
            retryLabel={t('auth.retryInitialization')}
            onRetry={handleManualRefresh}
          />
        ) : (
          <>
            <ProfileHero
              fullName={profile.full_name}
              email={profile.email}
              educationSummary={educationSummary}
              fieldOfStudy={primaryField}
              photoUrl={hasApprovedPhoto ? profile.profile_photo_url : null}
              initials={avatarInitials}
              completionPercentage={
                profile.profile_strength?.enrichment_percentage ??
                profile.completion_percentage
              }
              completionLabel={t('profileView.strengthTitle')}
              profileStrength={profile.profile_strength}
              strengthNote={
                (profile.profile_strength?.enrichment_percentage ??
                  profile.completion_percentage) >= 100
                  ? t('profileView.strengthFullNote')
                  : t('profileView.strengthReadyNote')
              }
              strengthCompletedBadge={
                profile.profile_strength
                  ? t('profileView.strengthCompletedBadge', {
                      done: profile.profile_strength.completed_sections.length,
                      total: profile.profile_strength.section_breakdown.length,
                    })
                  : undefined
              }
              isEditing={isEditing}
              editLabel={t('profileView.editProfileButton')}
              doneEditingLabel={t('profileView.doneEditingButton')}
              voiceLabel={t('home.voiceUpdateShort')}
              photoActionLabel={
                hasApprovedPhoto
                  ? t('photo.viewPhotoAction')
                  : t('photo.addPhotoAction')
              }
              onAvatarPress={() => {
                if (hasApprovedPhoto) {
                  setPhotoActionError(null);
                  setPhotoModalStep('options');
                  setPhotoModalOpen(true);
                } else {
                  openCanonicalPhotoScreen();
                }
              }}
              onEditToggle={() => toggleEditing(!isEditing)}
              onVoicePress={() => {
                if (hasUnsavedEdits) {
                  Alert.alert(t('profileEditor.unsavedTitle'), t('profileEditor.unsavedBody'));
                  return;
                }
                setProfileVoiceModalOpen(true);
              }}
            />

            {isEditing ? (
              <StudentProfileForm
                key={`${profile.user_id}-profile-form-v${formResetVersion}`}
                profile={profile}
                uploadedCvs={cvs}
                isOnboardingMode={false}
                onSaveStateChange={setFormSaveState}
                aboutMeSection={
                  <AboutMeSectionCard
                    initialText={profile.additional_information}
                    initialSavedAt={profile.additional_information_updated_at}
                    onSaveStateChange={setAboutSaveState}
                    onProfileSynced={(updated) =>
                      handleProfileSynced(updated, false)
                    }
                  />
                }
                onProfileSaved={(updated) => handleProfileSynced(updated, false)}
              />
            ) : (
              <View style={styles.sectionsStack}>
                <View style={[styles.sectionTabs, { flexDirection: rowDir }]} accessibilityRole="tablist">
                  {(['overview', 'career', 'documents'] as const).map((item) => (
                    <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: section === item }}
                      onPress={() => { if (!documentsBusy) setSection(item); }} disabled={documentsBusy}
                      style={[styles.sectionTab, section === item && styles.sectionTabActive]}>
                      <AppText variant="bodySmall" weight="600" style={{ color: section === item ? masariColors.white : masariColors.textSecondary }}>
                        {t(`profileEditor.${item}`)}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
                {section === 'documents' ? <ResumeDocumentsCard documents={cvs} attachedIds={profile.cv_document_ids} onBusyChange={setDocumentsBusy} onProfileSaved={syncAuthProgressOnly} /> : null}
                {section === 'overview' ? <>
                {/* 1. Personal & Contact / Residence */}
                <ProfileSection
                  title={t('profileView.secPersonal')}
                  icon="person-outline">
                  <View style={styles.kvRow}>
                    <AppText variant="caption" style={styles.kvLabel}>
                      {t('onboarding.phoneLabel')}
                    </AppText>
                    <AppText variant="bodySmall" weight="600" style={styles.kvValue}>
                      {profile.phone_number || '—'}
                    </AppText>
                  </View>
                  <View style={styles.kvRow}>
                    <AppText variant="caption" style={styles.kvLabel}>
                      {t('onboarding.countryLabel')}
                    </AppText>
                    <AppText variant="bodySmall" weight="600" style={styles.kvValue}>
                      {profile.country_of_residence || '—'}
                    </AppText>
                  </View>
                  {profile.current_occupation ? (
                    <View style={styles.kvRow}>
                      <AppText variant="caption" style={styles.kvLabel}>
                        {t('onboarding.currentOccupationLabel')}
                      </AppText>
                      <AppText
                        variant="bodySmall"
                        weight="600"
                        style={styles.kvValue}>
                        {profile.current_occupation}
                      </AppText>
                    </View>
                  ) : null}
                </ProfileSection>

                {/* 2. Education & Academic Details */}
                <ProfileSection
                  title={t('profileView.secEducation')}
                  icon="school-outline">
                  <View style={styles.kvRow}>
                    <AppText variant="caption" style={styles.kvLabel}>
                      {t('onboarding.educationLevelLabel')}
                    </AppText>
                    <AppText variant="bodySmall" weight="600" style={styles.kvValue}>
                      {profile.education_level
                        ? t(`onboarding.edu_${profile.education_level}`)
                        : '—'}
                    </AppText>
                  </View>
                  {profile.institution ? (
                    <View style={styles.kvRow}>
                      <AppText variant="caption" style={styles.kvLabel}>
                        {t('onboarding.institutionLabel')}
                      </AppText>
                      <AppText
                        variant="bodySmall"
                        weight="600"
                        style={styles.kvValue}>
                        {profile.institution}
                      </AppText>
                    </View>
                  ) : null}
                  {profile.degree ? (
                    <View style={styles.kvRow}>
                      <AppText variant="caption" style={styles.kvLabel}>
                        {t('onboarding.degreeLabel')}
                      </AppText>
                      <AppText
                        variant="bodySmall"
                        weight="600"
                        style={styles.kvValue}>
                        {profile.degree}
                      </AppText>
                    </View>
                  ) : null}
                  {primaryField ? (
                    <View style={styles.kvRow}>
                      <AppText variant="caption" style={styles.kvLabel}>
                        {t('onboarding.fieldOfStudyLabel')}
                      </AppText>
                      <AppText
                        variant="bodySmall"
                        weight="600"
                        style={styles.kvValue}>
                        {primaryField}
                      </AppText>
                    </View>
                  ) : null}
                  {profile.graduation_year ? (
                    <View style={styles.kvRow}>
                      <AppText variant="caption" style={styles.kvLabel}>
                        {t('onboarding.graduationYearLabel')}
                      </AppText>
                      <AppText
                        variant="bodySmall"
                        weight="600"
                        style={styles.kvValue}>
                        {String(profile.graduation_year)}
                      </AppText>
                    </View>
                  ) : null}
                </ProfileSection>

                </> : null}
                {section === 'career' ? <>
                {/* 3. Career Interests */}
                <ProfileSection
                  title={t('profileView.secCareerInterests')}
                  icon="compass-outline">
                  {profile.career_interests.length > 0 ? (
                    <View style={[styles.tagWrap, { flexDirection: rowDir }]}>
                      {profile.career_interests.map((item) => (
                        <View key={item} style={styles.sagePill}>
                          <AppText
                            variant="caption"
                            weight="600"
                            style={styles.sagePillText}>
                            {item}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {profile.preferred_roles && profile.preferred_roles.length > 0 ? (
                    <View style={styles.kvRow}>
                      <AppText variant="caption" style={styles.kvLabel}>
                        {t('onboarding.preferredRolesLabel')}
                      </AppText>
                      <AppText
                        variant="bodySmall"
                        weight="600"
                        style={styles.kvValue}>
                        {profile.preferred_roles.join(' • ')}
                      </AppText>
                    </View>
                  ) : null}
                  {profile.career_goals.length > 0 ? (
                    <View style={styles.kvRow}>
                      <AppText variant="caption" style={styles.kvLabel}>
                        {t('onboarding.careerGoalsLabel')}
                      </AppText>
                      <AppText
                        variant="bodySmall"
                        weight="600"
                        style={styles.kvValue}>
                        {profile.career_goals.join(' • ')}
                      </AppText>
                    </View>
                  ) : null}
                  {profile.preferred_job_location || profile.preferred_job_type ? (
                    <View style={styles.kvRow}>
                      <AppText variant="caption" style={styles.kvLabel}>
                        {t('onboarding.preferredLocationLabel')}
                      </AppText>
                      <AppText
                        variant="bodySmall"
                        weight="600"
                        style={styles.kvValue}>
                        {[
                          profile.preferred_job_location,
                          profile.preferred_job_type
                            ? t(`onboarding.job_${profile.preferred_job_type}`)
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </AppText>
                    </View>
                  ) : null}
                </ProfileSection>

                {/* 4. Work Experience */}
                {profile.employment_experience.length > 0 ? (
                  <ProfileSection
                    title={t('profileView.secWorkExperience')}
                    icon="briefcase-outline">
                    {profile.employment_experience.map((exp, idx) => (
                      <View key={`work-${idx}`} style={styles.expItem}>
                        <AppText
                          variant="bodySmall"
                          weight="700"
                          style={styles.kvValue}>
                          {exp.role_title} — {exp.organization}
                        </AppText>
                        {exp.period ? (
                          <AppText variant="caption" style={styles.kvLabel}>
                            {exp.period}
                          </AppText>
                        ) : null}
                        {exp.description ? (
                          <AppText variant="bodySmall" style={styles.bodyText}>
                            {exp.description}
                          </AppText>
                        ) : null}
                      </View>
                    ))}
                  </ProfileSection>
                ) : null}

                {/* 5. Internship Experience */}
                {profile.internship_experience.length > 0 ? (
                  <ProfileSection
                    title={t('profileView.secInternshipExperience')}
                    icon="business-outline">
                    {profile.internship_experience.map((exp, idx) => (
                      <View key={`intern-${idx}`} style={styles.expItem}>
                        <AppText
                          variant="bodySmall"
                          weight="700"
                          style={styles.kvValue}>
                          {exp.role_title} — {exp.organization}
                        </AppText>
                        {exp.period ? (
                          <AppText variant="caption" style={styles.kvLabel}>
                            {exp.period}
                          </AppText>
                        ) : null}
                        {exp.description ? (
                          <AppText variant="bodySmall" style={styles.bodyText}>
                            {exp.description}
                          </AppText>
                        ) : null}
                      </View>
                    ))}
                  </ProfileSection>
                ) : null}

                {/* 6. Skills */}
                {profile.skills.length > 0 ? (
                  <ProfileSection
                    title={t('profileView.secSkills')}
                    icon="ribbon-outline">
                    <View style={[styles.tagWrap, { flexDirection: rowDir }]}>
                      {profile.skills.map((skill) => (
                        <View key={skill} style={styles.neutralPill}>
                          <AppText
                            variant="caption"
                            weight="600"
                            style={styles.neutralPillText}>
                            {skill}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  </ProfileSection>
                ) : null}

                {/* 7. Projects */}
                {profile.projects.length > 0 ? (
                  <ProfileSection
                    title={t('profileView.secProjects')}
                    icon="layers-outline">
                    {profile.projects.map((proj) => (
                      <AppText key={proj} variant="bodySmall" style={styles.bullet}>
                        • {proj}
                      </AppText>
                    ))}
                  </ProfileSection>
                ) : null}

                {/* 8. Certifications */}
                {profile.certifications.length > 0 ? (
                  <ProfileSection
                    title={t('profileView.secCertifications')}
                    icon="medal-outline">
                    {profile.certifications.map((cert) => (
                      <AppText key={cert} variant="bodySmall" style={styles.bullet}>
                        • {cert}
                      </AppText>
                    ))}
                  </ProfileSection>
                ) : null}

                {/* 9. Languages */}
                {profile.languages_spoken.length > 0 ? (
                  <ProfileSection
                    title={t('profileView.secLanguages')}
                    icon="chatbubbles-outline">
                    <View style={[styles.tagWrap, { flexDirection: rowDir }]}>
                      {profile.languages_spoken.map((langItem) => (
                        <View key={langItem} style={styles.neutralPill}>
                          <AppText
                            variant="caption"
                            weight="600"
                            style={styles.neutralPillText}>
                            {langItem}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  </ProfileSection>
                ) : null}

                {/* 10. Achievements */}
                {profile.academic_achievements.length > 0 ? (
                  <ProfileSection
                    title={t('profileView.secAchievements')}
                    icon="trophy-outline">
                    {profile.academic_achievements.map((ach) => (
                      <AppText key={ach} variant="bodySmall" style={styles.bullet}>
                        • {ach}
                      </AppText>
                    ))}
                  </ProfileSection>
                ) : null}

                </> : null}
                {section === 'overview' ? <>
                {/* 11. Social & Portfolio Links */}
                {socialLinks.length > 0 ? (
                  <ProfileSection
                    title={t('profileView.secLinks')}
                    icon="link-outline">
                    {socialLinks.map((lnk) => (
                      <TouchTarget
                        key={lnk.label}
                        accessibilityRole="link"
                        accessibilityLabel={lnk.label}
                        onPress={() => {
                          void Linking.openURL(lnk.url);
                        }}
                        style={[styles.linkRow, { flexDirection: rowDir }]}>
                        <Ionicons
                          name={lnk.icon}
                          size={17}
                          color={masariColors.primary}
                        />
                        <View style={styles.flexOne}>
                          <AppText
                            variant="caption"
                            weight="700"
                            style={styles.kvValue}>
                            {lnk.label}
                          </AppText>
                          <AppText
                            variant="caption"
                            numberOfLines={1}
                            style={styles.linkUrl}>
                            {lnk.url}
                          </AppText>
                        </View>
                        <Ionicons
                          name="open-outline"
                          size={15}
                          color={masariColors.textSecondary}
                        />
                      </TouchTarget>
                    ))}
                  </ProfileSection>
                ) : null}

                {/* 12. About Me / Additional Information */}
                <ProfileSection
                  title={t('profileView.secAboutMe')}
                  icon="document-text-outline">
                  {profile.additional_information ? (
                    <AppText variant="bodySmall" style={styles.bodyText}>
                      {profile.additional_information}
                    </AppText>
                  ) : (
                    <AppText variant="caption" style={styles.kvLabel}>
                      {t('profileView.missingSectionEmpty')}
                    </AppText>
                  )}
                </ProfileSection>

                </> : null}

                {/* Sign Out */}
                <SecondaryButton
                  label={isSigningOut ? t('auth.signingOut') : t('auth.signOut')}
                  icon="log-out-outline"
                  loading={isSigningOut}
                  disabled={documentsBusy}
                  onPress={() => {
                    void signOut();
                  }}
                />
              </View>
            )}
          </>
        )}
      </ScrollView>

      {!embeddedInWorkspace ? (
        <WorkspaceNavigation selectedTab="profile" onSelect={handleBottomNavSelect} />
      ) : null}

      {/* REUSABLE VOICE PROFILE ASSISTANT MODAL */}
      <Modal
        visible={isVoiceModalVisible}
        animationType="slide"
        onRequestClose={closeVoiceModal}>
        {isVoiceModalVisible ? (
          <GeminiLiveCallView
            mode="profile_update"
            autoStart
            initialProfile={profile}
            topBarSlot={
              <View style={[styles.voiceTopBar, { flexDirection: rowDir }]}>
                <View style={[styles.voiceBrandPill, { flexDirection: rowDir }]}>
                  <Image
                    source={AppIconSource}
                    resizeMode="contain"
                    style={styles.voiceBrandIcon}
                  />
                  <AppText
                    variant="bodySmall"
                    weight="700"
                    style={styles.kvValue}>
                    {t('onboarding.brandName')}
                  </AppText>
                </View>
              </View>
            }
            onProfileUpdated={(updated) => handleProfileSynced(updated, true)}
            onPhotoActionRequested={(evt) => {
              if (evt.profile) {
                handleProfileSynced(evt.profile, true);
              }
              closeVoiceModal();
              openCanonicalPhotoScreen({
                enhanceCurrent: evt.action === 'enhance_existing_photo',
                autoCamera: evt.action === 'open_photo_capture',
              });
            }}
            onEndToManualOrClose={(latest) => {
              if (latest) {
                handleProfileSynced(latest, true);
              }
              closeVoiceModal();
            }}
          />
        ) : null}
      </Modal>

      {/* PROFILE PHOTO PREVIEW + CHANGE / REMOVE OPTIONS MODAL (shown when photo already exists) */}
      <Modal
        visible={photoModalOpen}
        animationType="fade"
        transparent
        onRequestClose={closePhotoModal}>
        <Pressable style={styles.modalBackdrop} onPress={closePhotoModal}>
          <Pressable
            style={styles.viewerCard}
            onPress={(e) => {
              e.stopPropagation();
            }}>
            <View style={[styles.viewerHeader, { flexDirection: rowDir }]}>
              <AppText variant="subtitle" weight="700" accessibilityRole="header" style={[styles.kvValue, styles.flexOne]}>
                {photoModalStep === 'confirm_remove'
                  ? t('photo.removeConfirmTitle')
                  : t('photo.cameraTitle')}
              </AppText>
              <IconButton
                icon="close"
                accessibilityLabel={t('home.closeModal')}
                disabled={photoMutationBusy}
                onPress={closePhotoModal}
              />
            </View>

            {profile?.profile_photo_url ? (
              <Image
                source={{ uri: profile.profile_photo_url }}
                resizeMode="cover"
                style={
                  photoModalStep === 'confirm_remove'
                    ? styles.confirmPortraitThumb
                    : styles.fullPortraitImage
                }
              />
            ) : null}

            {photoActionError ? (
              <AppText variant="caption" style={styles.errorInline}>
                {photoActionError}
              </AppText>
            ) : null}

            {photoModalStep === 'options' ? (
              <View style={styles.photoModalActions}>
                <PrimaryButton
                  label={t('photo.changePhotoAction')}
                  disabled={photoMutationBusy}
                  icon="camera-outline"
                  onPress={() => openCanonicalPhotoScreen()}
                />
                {profile?.profile_photo_status === 'enhanced_approved' && profile.has_original_photo_backup ? (
                  <SecondaryButton
                    label={t('photo.switchToOriginalAction')}
                    icon="arrow-undo-outline"
                    loading={photoMutationBusy}
                    onPress={() => { void updateSavedPhoto('restore'); }}
                  />
                ) : null}
                <TouchTarget
                  accessibilityRole="button"
                  accessibilityLabel={t('photo.removePhotoAction')}
                  disabled={photoMutationBusy}
                  onPress={() => {
                    setPhotoActionError(null);
                    setPhotoModalStep('confirm_remove');
                  }}
                  style={[styles.photoRemoveModalBtn, { flexDirection: rowDir }]}>
                  <Ionicons
                    name="trash-outline"
                    size={17}
                    color={masariColors.error}
                  />
                  <AppText
                    variant="bodySmall"
                    weight="700"
                    style={styles.photoDangerText}>
                    {t('photo.removePhotoAction')}
                  </AppText>
                </TouchTarget>
              </View>
            ) : (
              <View style={styles.photoModalActions}>
                <AppText variant="bodySmall" style={styles.confirmRemoveCopy}>
                  {t('photo.removeConfirmBody')}
                </AppText>
                <TouchTarget
                  accessibilityRole="button"
                  accessibilityLabel={t('photo.confirmRemoveButton')}
                  disabled={photoMutationBusy}
                  onPress={() => {
                    void updateSavedPhoto('remove');
                  }}
                  style={[
                    styles.photoConfirmDeleteBtn,
                    { flexDirection: rowDir },
                    photoMutationBusy ? styles.photoBtnDisabled : null,
                  ]}>
                  {photoMutationBusy ? (
                    <ActivityIndicator size="small" color={masariColors.white} />
                  ) : (
                    <Ionicons
                      name="trash-outline"
                      size={17}
                      color={masariColors.white}
                    />
                  )}
                  <AppText
                    variant="bodySmall"
                    weight="700"
                    style={styles.confirmDeleteBtnText}>
                    {t('photo.confirmRemoveButton')}
                  </AppText>
                </TouchTarget>
                <SecondaryButton
                  label={t('photo.cancelButton')}
                  disabled={photoMutationBusy}
                  onPress={() => {
                    setPhotoActionError(null);
                    setPhotoModalStep('options');
                  }}
                />
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </RootContainer>
  );
}

export default function StudentProfileScreen(): React.JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{
    voice?: string;
    edit?: string;
  }>();
  const openProfileDestination = useStudentWorkspaceStore(
    (s) => s.openProfileDestination,
  );

  useEffect(() => {
    openProfileDestination({
      edit: params.edit === '1' ? true : undefined,
      voice: params.voice === '1' ? true : undefined,
    });
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)');
    }
  }, [openProfileDestination, params.edit, params.voice, router]);

  return <StudentProfilePane />;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: masariColors.background,
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: masariLayout.screenPaddingX,
    paddingVertical: 20,
    gap: 20,
  },
  sectionTabs: { flexWrap: 'wrap', backgroundColor: masariColors.softSage, borderRadius: 16, padding: 4, gap: 3 },
  sectionTab: { flexGrow: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingHorizontal: 10 },
  sectionTabActive: { backgroundColor: masariColors.primary },
  sectionsStack: {
    gap: 14,
  },
  errorInline: {
    color: masariColors.error,
    textAlign: 'center',
  },
  photoDangerText: {
    color: masariColors.error,
  },
  photoModalActions: {
    width: '100%',
    gap: 10,
  },
  photoRemoveModalBtn: {
    minHeight: 48,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.errorBorder,
    backgroundColor: masariColors.errorBg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  confirmPortraitThumb: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: masariColors.surfaceSubtle,
  },
  confirmRemoveCopy: {
    color: masariColors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  photoConfirmDeleteBtn: {
    minHeight: 48,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.error,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  confirmDeleteBtnText: {
    color: masariColors.white,
  },
  photoBtnDisabled: {
    opacity: 0.65,
  },
  kvRow: {
    gap: 2,
  },
  kvLabel: {
    color: masariColors.textSecondary,
  },
  kvValue: {
    color: masariColors.textPrimary,
  },
  bodyText: {
    color: masariColors.textSecondary,
    lineHeight: 20,
  },
  bullet: {
    color: masariColors.textPrimary,
    lineHeight: 20,
  },
  tagWrap: {
    flexWrap: 'wrap',
    gap: 8,
  },
  sagePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softSage,
  },
  sagePillText: {
    color: masariColors.primary,
  },
  neutralPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.surfaceSubtle,
    borderWidth: 1,
    borderColor: masariColors.border,
  },
  neutralPillText: {
    color: masariColors.textPrimary,
  },
  expItem: {
    padding: 12,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.background,
    borderWidth: 1,
    borderColor: masariColors.border,
    gap: 4,
  },
  linkRow: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  linkUrl: {
    color: masariColors.primary,
  },
  voiceTopBar: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  voiceBrandPill: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: masariRadii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
  },
  voiceBrandIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 37, 29, 0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  viewerCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.xl,
    padding: 16,
    gap: 14,
    alignItems: 'center',
  },
  viewerHeader: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fullPortraitImage: {
    width: '100%',
    maxWidth: 272,
    aspectRatio: 1,
    borderRadius: 136,
    backgroundColor: masariColors.surfaceSubtle,
  },
});
