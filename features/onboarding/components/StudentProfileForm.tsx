import { Ionicons } from '@expo/vector-icons';
import { ResumeDocumentsCard } from './ResumeDocumentsCard';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';

import { AppText, TouchTarget } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { onboardingApi } from '@/services/onboardingApi';
import { changedProfileFields, validGraduationYear } from '@/services/profileEditing';
import { loginScreenPalette, masariColors, resolveSansFontFamily } from '@/styles/tokens';
import type {
  EducationLevelCode,
  MasariStudentProfile,
  MasariStudentProfilePatch,
  PreferredJobTypeCode,
  StudentExperienceItem,
  UploadedCvSummary,
} from '@/types/onboarding';

const EDUCATION_OPTIONS: readonly EducationLevelCode[] = [
  'secondary_school',
  'higher_secondary',
  'diploma',
  'vocational',
  'undergraduate',
  'graduate',
  'other',
];

const JOB_TYPE_OPTIONS: readonly PreferredJobTypeCode[] = [
  'full_time',
  'internship',
  'graduate_trainee',
  'hybrid',
  'remote',
  'part_time',
  'flexible',
];

const SUGGESTED_COUNTRIES = [
  'United Arab Emirates',
  'Saudi Arabia',
  'Qatar',
  'Oman',
  'Kuwait',
  'Bahrain',
] as const;

const SUGGESTED_CAREER_DIRECTIONS = [
  'AI & Machine Learning',
  'Software Engineering',
  'Data Science & Analytics',
  'Cybersecurity',
  'Business & Finance',
  'Healthcare & Biotech',
  'Clean Energy & Sustainability',
  'Product & UX Design',
] as const;

function parseCommaList(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,،\n]/)) {
    const clean = part.trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export interface StudentProfileFormProps {
  readonly profile: MasariStudentProfile;
  readonly uploadedCvs: readonly UploadedCvSummary[];
  readonly isOnboardingMode: boolean;
  readonly aboutMeSection?: React.ReactNode;
  readonly onResumeVoiceCall?: () => void;
  readonly onProfileSaved: (updated: MasariStudentProfile) => void;
  readonly onOnboardingCompleted?: (completed: MasariStudentProfile) => void;
  readonly onSaveStateChange?: (state: { dirty: boolean; saving: boolean }) => void;
}

export function StudentProfileForm({
  profile,
  uploadedCvs,
  isOnboardingMode,
  aboutMeSection,
  onResumeVoiceCall,
  onProfileSaved,
  onOnboardingCompleted,
  onSaveStateChange,
}: StudentProfileFormProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const rowDir = locale.rowDirection;

  const [fullName, setFullName] = useState(profile.full_name);
  const [phoneNumber, setPhoneNumber] = useState(profile.phone_number);
  const [country, setCountry] = useState(profile.country_of_residence);
  const [currentOccupation, setCurrentOccupation] = useState(
    profile.current_occupation ?? '',
  );
  const [educationLevel, setEducationLevel] = useState<EducationLevelCode>(
    profile.education_level,
  );
  const [institution, setInstitution] = useState(profile.institution);
  const [degree, setDegree] = useState(profile.degree ?? '');
  const [fieldOfStudy, setFieldOfStudy] = useState(
    profile.field_of_study ?? profile.major_or_course ?? '',
  );
  const [graduationYearRaw, setGraduationYearRaw] = useState(
    profile.graduation_year ? String(profile.graduation_year) : '',
  );

  const [careerInterestsRaw, setCareerInterestsRaw] = useState(
    profile.career_interests.join(', '),
  );
  const [preferredRolesRaw, setPreferredRolesRaw] = useState(
    (profile.preferred_roles ?? []).join(', '),
  );
  const [careerGoalsRaw, setCareerGoalsRaw] = useState(
    profile.career_goals.join(', '),
  );
  const [preferredLocation, setPreferredLocation] = useState(
    profile.preferred_job_location,
  );
  const [preferredJobType, setPreferredJobType] = useState<PreferredJobTypeCode>(
    profile.preferred_job_type,
  );

  const [noInternship, setNoInternship] = useState(
    profile.has_no_internship_experience,
  );
  const [internships, setInternships] = useState<StudentExperienceItem[]>(() => [
    ...profile.internship_experience,
  ]);
  const [noEmployment, setNoEmployment] = useState(
    profile.has_no_employment_experience,
  );
  const [employments, setEmployments] = useState<StudentExperienceItem[]>(() => [
    ...profile.employment_experience,
  ]);
  const [projectsRaw, setProjectsRaw] = useState(profile.projects.join(', '));

  const [skillsRaw, setSkillsRaw] = useState(profile.skills.join(', '));
  const [certificationsRaw, setCertificationsRaw] = useState(
    profile.certifications.join(', '),
  );
  const [languagesSpokenRaw, setLanguagesSpokenRaw] = useState(
    profile.languages_spoken.join(', '),
  );
  const [achievementsRaw, setAchievementsRaw] = useState(
    profile.academic_achievements.join(', '),
  );
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedin_url);
  const [githubUrl, setGithubUrl] = useState(profile.github_url ?? '');
  const [portfolioUrl, setPortfolioUrl] = useState(
    profile.portfolio_url || (profile.portfolio_or_github_url !== profile.github_url ? profile.portfolio_or_github_url : ''),
  );
  const [localUpload, setLocalUpload] = useState<{
    source: readonly UploadedCvSummary[];
    documents: readonly UploadedCvSummary[];
  } | null>(null);
  const cvList = localUpload?.source === uploadedCvs ? localUpload.documents : uploadedCvs;

  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');
  const [isCompleting, setIsCompleting] = useState(false);
  const [isUploadingCv, setIsUploadingCv] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [dirty, setDirty] = useState(false);
  const revisionRef = useRef(0);
  const saveInFlightRef = useRef<Promise<void> | null>(null);
  const onSavedRef = useRef(onProfileSaved);
  useLayoutEffect(() => { onSavedRef.current = onProfileSaved; }, [onProfileSaved]);
  const markEdited = useCallback(() => {
    revisionRef.current += 1;
    setDirty(true);
    setFeedbackBanner(null);
    setErrorBanner(null);
    setAutosaveStatus('idle');
  }, []);

  useEffect(() => {
    onSaveStateChange?.({ dirty, saving: autosaveStatus === 'saving' || isUploadingCv || isCompleting });
  }, [dirty, autosaveStatus, isUploadingCv, isCompleting, onSaveStateChange]);

  const missingSet = useMemo(
    () => new Set(profile.missing_mandatory_fields),
    [profile.missing_mandatory_fields],
  );

  const missingReasonsMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const detail of profile.missing_field_details) {
      map.set(
        detail.field,
        locale.language === 'ar' ? detail.reason_ar : detail.reason_en,
      );
    }
    return map;
  }, [locale.language, profile.missing_field_details]);

  const payload = useMemo((): MasariStudentProfilePatch => {
    const parsedYear = graduationYearRaw.trim()
      ? Number.parseInt(graduationYearRaw.trim(), 10)
      : null;
    const validInternships = noInternship
      ? []
      : internships.filter(
          (item) => item.organization.trim() && item.role_title.trim(),
        );
    const validEmployments = noEmployment
      ? []
      : employments.filter(
          (item) => item.organization.trim() && item.role_title.trim(),
        );

    return {
      full_name: fullName.trim(),
      phone_number: phoneNumber.trim(),
      country_of_residence: country.trim(),
      current_occupation: currentOccupation.trim(),
      preferred_language: locale.language,
      education_level: educationLevel,
      career_interests: parseCommaList(careerInterestsRaw),
      preferred_roles: parseCommaList(preferredRolesRaw),
      institution: institution.trim(),
      degree: degree.trim(),
      field_of_study: fieldOfStudy.trim(),
      major_or_course: fieldOfStudy.trim(),
      graduation_year:
        parsedYear !== null &&
        Number.isFinite(parsedYear) &&
        parsedYear >= 1990 &&
        parsedYear <= 2040
          ? parsedYear
          : null,
      academic_achievements: parseCommaList(achievementsRaw),
      internship_experience: validInternships,
      has_no_internship_experience: noInternship,
      employment_experience: validEmployments,
      has_no_employment_experience: noEmployment,
      skills: parseCommaList(skillsRaw),
      projects: parseCommaList(projectsRaw),
      certifications: parseCommaList(certificationsRaw),
      languages_spoken: parseCommaList(languagesSpokenRaw),
      career_goals: parseCommaList(careerGoalsRaw),
      preferred_job_location: preferredLocation.trim(),
      preferred_job_type: preferredJobType,
      linkedin_url: linkedinUrl.trim(),
      github_url: githubUrl.trim(),
      portfolio_url: portfolioUrl.trim(),
    };
  }, [
    achievementsRaw,
    careerGoalsRaw,
    careerInterestsRaw,
    certificationsRaw,
    country,
    currentOccupation,
    degree,
    educationLevel,
    employments,
    fieldOfStudy,
    fullName,
    githubUrl,
    graduationYearRaw,
    institution,
    internships,
    languagesSpokenRaw,
    linkedinUrl,
    noEmployment,
    noInternship,
    phoneNumber,
    portfolioUrl,
    preferredJobType,
    locale.language,
    preferredLocation,
    preferredRolesRaw,
    projectsRaw,
    skillsRaw,
  ]);

  const savedPayloadRef = useRef(payload);
  const payloadRef = useRef(payload);
  const validYearRef = useRef(true);
  const validExperienceRef = useRef(true);
  useLayoutEffect(() => {
    payloadRef.current = payload;
    validYearRef.current = validGraduationYear(graduationYearRaw);
    validExperienceRef.current = [...(noInternship ? [] : internships), ...(noEmployment ? [] : employments)]
      .every((item) => item.organization.trim() && item.role_title.trim());
  }, [payload, graduationYearRaw, noInternship, internships, noEmployment, employments]);

  const saveLatest = useCallback(async () => {
    while (saveInFlightRef.current) {
      try { await saveInFlightRef.current; } catch { /* Retry the latest draft after an earlier failed save. */ }
    }
    if (!validYearRef.current) throw new Error(t('profileEditor.invalidYear'));
    if (!validExperienceRef.current) throw new Error(t('profileEditor.invalidExperience'));
    const payload = payloadRef.current;
    const patch = changedProfileFields(savedPayloadRef.current ?? {}, payload);
    if (Object.keys(patch).length === 0) {
      setDirty(false);
      return;
    }
    const revision = revisionRef.current;
    const operation = (async () => {
      setAutosaveStatus('saving');
      try {
        const res = await onboardingApi.updateProfile(patch);
        savedPayloadRef.current = payload;
        onSavedRef.current(res.profile);
        if (revisionRef.current === revision) {
          setDirty(false);
          setAutosaveStatus('saved');
        } else {
          setAutosaveStatus('idle');
        }
      } catch (error) {
        setAutosaveStatus('error');
        throw error;
      }
    })();
    saveInFlightRef.current = operation;
    try {
      await operation;
    } finally {
      if (saveInFlightRef.current === operation) saveInFlightRef.current = null;
    }
  }, [t]);

  useEffect(() => {
    if (!dirty || isCompleting || isSavingDraft || isUploadingCv) return;
    const timer = setTimeout(() => {
      void saveLatest().catch(() => setAutosaveStatus('error'));
    }, 1800);
    return () => clearTimeout(timer);
  }, [payload, dirty, isCompleting, isSavingDraft, isUploadingCv, saveLatest]);

  const toggleCareerInterestChip = useCallback(
    (chip: string) => {
      markEdited();
      const current = parseCommaList(careerInterestsRaw);
      const exists = current.some((x) => x.toLowerCase() === chip.toLowerCase());
      const next = exists
        ? current.filter((x) => x.toLowerCase() !== chip.toLowerCase())
        : [...current, chip];
      setCareerInterestsRaw(next.join(', '));
    },
    [careerInterestsRaw, markEdited],
  );

  const flushDraft = useCallback(async () => {
    let revision: number;
    do {
      revision = revisionRef.current;
      await saveLatest();
    } while (revision !== revisionRef.current);
  }, [saveLatest]);

  const handleSaveDraft = useCallback(async (afterSave?: () => void) => {
    setErrorBanner(null);
    setFeedbackBanner(null);
    setIsSavingDraft(true);
    try {
      await flushDraft();
      setFeedbackBanner(t('onboarding.draftSavedBanner'));
      afterSave?.();
    } catch (error) {
      setErrorBanner(
        error instanceof Error ? error.message : t('errors.unexpected'),
      );
    } finally {
      setIsSavingDraft(false);
    }
  }, [flushDraft, t]);

  const handlePrimarySubmit = useCallback(async () => {
    setErrorBanner(null);
    setFeedbackBanner(null);
    setIsCompleting(true);
    try {
      await flushDraft();
      if (isOnboardingMode) {
        const res = await onboardingApi.completeOnboarding();
        onProfileSaved(res.profile);
        if (onOnboardingCompleted) {
          onOnboardingCompleted(res.profile);
        }
      } else {
        setFeedbackBanner(t('onboarding.draftSavedBanner'));
      }
    } catch (error) {
      setErrorBanner(
        error instanceof Error ? error.message : t('errors.unexpected'),
      );
    } finally {
      setIsCompleting(false);
    }
  }, [
    flushDraft,
    isOnboardingMode,
    onOnboardingCompleted,
    onProfileSaved,
    t,
  ]);

  const inputStyle = useMemo(
    () => [
      styles.textInput,
      {
        textAlign: locale.textAlignStart,
        writingDirection: locale.direction,
        fontFamily: resolveSansFontFamily('400', locale.isRTL),
      },
    ],
    [locale.direction, locale.isRTL, locale.textAlignStart],
  );

  const selectedInterestsLower = useMemo(
    () => new Set(parseCommaList(careerInterestsRaw).map((x) => x.toLowerCase())),
    [careerInterestsRaw],
  );

  return (
    <View style={styles.container}>
      {/* Resume AI Voice Call Action */}
      {onResumeVoiceCall ? (
        <TouchTarget
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.resumeVoiceButton')}
          disabled={isSavingDraft || isCompleting || isUploadingCv}
          onPress={() => { void handleSaveDraft(onResumeVoiceCall); }}
          style={[styles.voiceResumeBanner, { flexDirection: rowDir }]}>
          <Ionicons name="mic-circle" size={26} color={loginScreenPalette.primaryGreen} />
          <View style={styles.voiceResumeTextWrap}>
            <AppText variant="bodySmall" weight="700" style={styles.voiceResumeTitle}>
              {t('onboarding.resumeVoiceButton')}
            </AppText>
            <AppText variant="caption" style={styles.voiceResumeSub}>
              {profile.missing_mandatory_fields.length === 0
                ? t('onboarding.allRequiredReady')
                : t('onboarding.remainingRequiredCount', {
                    count: profile.missing_mandatory_fields.length,
                  })}
            </AppText>
          </View>
          <Ionicons
            name={locale.isRTL ? 'chevron-back' : 'chevron-forward'}
            size={18}
            color={loginScreenPalette.primaryGreen}
          />
        </TouchTarget>
      ) : null}

      {errorBanner ? (
        <View accessibilityRole="alert" style={styles.errorBox}>
          <AppText variant="bodySmall" style={styles.errorBoxText}>
            {errorBanner}
          </AppText>
        </View>
      ) : null}

      {feedbackBanner ? (
        <View style={styles.successBox}>
          <AppText accessibilityLiveRegion="polite" variant="bodySmall" weight="600" style={styles.successBoxText}>
            {feedbackBanner}
          </AppText>
        </View>
      ) : null}

      {/* Remaining Mandatory Fields & Progressive Autosave Status Bar */}
      <View style={[styles.statusSummaryBar, { flexDirection: rowDir }]}>
        <View style={[styles.statusLeftRow, { flexDirection: rowDir }]}>
          <Ionicons
            name={
              profile.missing_mandatory_fields.length === 0
                ? 'checkmark-circle'
                : 'alert-circle-outline'
            }
            size={18}
            color={
              profile.missing_mandatory_fields.length === 0
                ? '#15803D'
                : '#B45309'
            }
          />
          <AppText variant="caption" weight="600" style={styles.statusSummaryText}>
            {profile.missing_mandatory_fields.length === 0
              ? t('onboarding.allRequiredReady')
              : `${t('onboarding.remainingRequiredCount', {
                  count: profile.missing_mandatory_fields.length,
                })}: ${profile.missing_field_details
                  .map((d) => (locale.language === 'ar' ? d.label_ar : d.label_en))
                  .join(' • ')}`}
          </AppText>
        </View>

        {autosaveStatus !== 'idle' ? (
          <AppText
            variant="caption"
            weight="600"
            style={
              autosaveStatus === 'error'
                ? styles.autosaveErrText
                : styles.autosaveOkText
            }>
            {autosaveStatus === 'saving'
              ? t('aboutMe.saving')
              : autosaveStatus === 'saved'
                ? t('aboutMe.saved')
                : t('aboutMe.saveError')}
          </AppText>
        ) : null}
      </View>

      {/* SECTION 1: PERSONAL INFORMATION */}
      <View style={styles.sectionCard}>
        <AppText variant="subtitle" weight="700" style={styles.sectionHeading}>
          {t('onboarding.personalSectionTitle')}
        </AppText>

        {/* Full Name */}
        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.fullNameLabel')} *
          </AppText>
          <TextInput
            value={fullName}
            onChangeText={(v) => {
              markEdited();
              setFullName(v);
            }}
            placeholder={t('onboarding.fullNamePlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={[
              ...inputStyle,
              missingSet.has('full_name') && !fullName.trim()
                ? styles.missingInputBorder
                : null,
            ]}
          />
          {missingSet.has('full_name') && missingReasonsMap.get('full_name') ? (
            <AppText variant="caption" style={styles.missingReasonText}>
              {missingReasonsMap.get('full_name')}
            </AppText>
          ) : null}
        </View>

        {/* Email (Read-only from Google Auth) */}
        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.emailLabel')}
          </AppText>
          <View style={[styles.readOnlyBox, { flexDirection: rowDir }]}>
            <Ionicons name="lock-closed-outline" size={16} color="#64748B" />
            <AppText variant="bodySmall" style={styles.readOnlyText}>
              {profile.email || '—'}
            </AppText>
          </View>
          <AppText variant="caption" style={styles.helperText}>
            {t('onboarding.emailReadOnlyHint')}
          </AppText>
        </View>

        {/* Phone Number */}
        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.phoneLabel')} *
          </AppText>
          <TextInput
            value={phoneNumber}
            onChangeText={(v) => {
              markEdited();
              setPhoneNumber(v);
            }}
            keyboardType="phone-pad"
            placeholder={t('onboarding.phonePlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={[
              ...inputStyle,
              missingSet.has('phone_number') && !phoneNumber.trim()
                ? styles.missingInputBorder
                : null,
            ]}
          />
          {missingSet.has('phone_number') && missingReasonsMap.get('phone_number') ? (
            <AppText variant="caption" style={styles.missingReasonText}>
              {missingReasonsMap.get('phone_number')}
            </AppText>
          ) : null}
        </View>

        {/* Country of Residence */}
        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.countryLabel')} *
          </AppText>
          <TextInput
            value={country}
            onChangeText={(v) => {
              markEdited();
              setCountry(v);
            }}
            placeholder={t('onboarding.countryPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={[
              ...inputStyle,
              missingSet.has('country_of_residence') && !country.trim()
                ? styles.missingInputBorder
                : null,
            ]}
          />
          <View style={[styles.chipsWrap, { flexDirection: rowDir }]}>
            {SUGGESTED_COUNTRIES.map((c) => {
              const active = country.trim().toLowerCase() === c.toLowerCase();
              return (
                <TouchTarget
                  key={c}
                  accessibilityLabel={c}
                  onPress={() => {
                    markEdited();
                    setCountry(c);
                  }}
                  style={[styles.chip, active ? styles.chipActive : null]}>
                  <AppText
                    variant="caption"
                    weight="600"
                    style={active ? styles.chipTextActive : styles.chipText}>
                    {c}
                  </AppText>
                </TouchTarget>
              );
            })}
          </View>
          {missingSet.has('country_of_residence') &&
          missingReasonsMap.get('country_of_residence') ? (
            <AppText variant="caption" style={styles.missingReasonText}>
              {missingReasonsMap.get('country_of_residence')}
            </AppText>
          ) : null}
        </View>
      </View>

      {/* SECTION 2: EDUCATION */}
      <View style={styles.sectionCard}>
        <AppText variant="subtitle" weight="700" style={styles.sectionHeading}>
          {t('onboarding.educationSectionTitle')}
        </AppText>

        {/* Education Level */}
        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.educationLevelLabel')} *
          </AppText>
          <View style={[styles.chipsWrap, { flexDirection: rowDir }]}>
            {EDUCATION_OPTIONS.map((opt) => {
              const selected = educationLevel === opt;
              const eduLabel = t(`onboarding.edu_${opt}`);
              return (
                <TouchTarget
                  key={opt}
                  accessibilityLabel={eduLabel}
                  onPress={() => {
                    markEdited();
                    setEducationLevel(opt);
                  }}
                  style={[styles.chip, selected ? styles.chipActive : null]}>
                  <AppText
                    variant="caption"
                    weight="600"
                    style={selected ? styles.chipTextActive : styles.chipText}>
                    {eduLabel}
                  </AppText>
                </TouchTarget>
              );
            })}
          </View>
          {missingSet.has('education_level') &&
          !educationLevel &&
          missingReasonsMap.get('education_level') ? (
            <AppText variant="caption" style={styles.missingReasonText}>
              {missingReasonsMap.get('education_level')}
            </AppText>
          ) : null}
        </View>

        {!isOnboardingMode && <>
        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.institutionLabel')}
          </AppText>
          <TextInput
            value={institution}
            onChangeText={(v) => {
              markEdited();
              setInstitution(v);
            }}
            placeholder={t('onboarding.institutionPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.degreeLabel')}
          </AppText>
          <TextInput
            value={degree}
            onChangeText={(v) => {
              markEdited();
              setDegree(v);
            }}
            placeholder={t('onboarding.degreePlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.fieldOfStudyLabel')}
          </AppText>
          <TextInput
            value={fieldOfStudy}
            onChangeText={(v) => {
              markEdited();
              setFieldOfStudy(v);
            }}
            placeholder={t('onboarding.majorPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.graduationYearLabel')}
          </AppText>
          <TextInput
            value={graduationYearRaw}
            onChangeText={(v) => {
              markEdited();
              setGraduationYearRaw(v);
            }}
            keyboardType="number-pad"
            maxLength={4}
            placeholder={t('onboarding.graduationYearPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.achievementsLabel')}
          </AppText>
          <TextInput
            value={achievementsRaw}
            onChangeText={(v) => {
              markEdited();
              setAchievementsRaw(v);
            }}
            placeholder={t('onboarding.achievementsPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>
        </>}
      </View>

      {/* SECTION 3: CAREER INTERESTS */}
      <View style={styles.sectionCard}>
        <AppText variant="subtitle" weight="700" style={styles.sectionHeading}>
          {t('onboarding.careerSectionTitle')}
        </AppText>

        {/* Desired Career Fields (Mandatory) */}
        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.careerInterestsLabel')} *
          </AppText>
          <TextInput
            value={careerInterestsRaw}
            onChangeText={(v) => {
              markEdited();
              setCareerInterestsRaw(v);
            }}
            placeholder={t('onboarding.careerInterestsPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={[
              ...inputStyle,
              missingSet.has('career_interests') && !careerInterestsRaw.trim()
                ? styles.missingInputBorder
                : null,
            ]}
          />
          <View style={[styles.chipsWrap, { flexDirection: rowDir }]}>
            {SUGGESTED_CAREER_DIRECTIONS.map((dir) => {
              const active = selectedInterestsLower.has(dir.toLowerCase());
              return (
                <TouchTarget
                  key={dir}
                  accessibilityLabel={dir}
                  onPress={() => toggleCareerInterestChip(dir)}
                  style={[styles.chip, active ? styles.chipActive : null]}>
                  <AppText
                    variant="caption"
                    weight="600"
                    style={active ? styles.chipTextActive : styles.chipText}>
                    {dir}
                  </AppText>
                </TouchTarget>
              );
            })}
          </View>
          {missingSet.has('career_interests') &&
          !careerInterestsRaw.trim() &&
          missingReasonsMap.get('career_interests') ? (
            <AppText variant="caption" style={styles.missingReasonText}>
              {missingReasonsMap.get('career_interests')}
            </AppText>
          ) : (
            <AppText variant="caption" style={styles.helperText}>
              {t('onboarding.commaSeparatedHint')}
            </AppText>
          )}
        </View>

        {!isOnboardingMode && <>
        {/* Preferred Roles */}
        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.preferredRolesLabel')}
          </AppText>
          <TextInput
            value={preferredRolesRaw}
            onChangeText={(v) => {
              markEdited();
              setPreferredRolesRaw(v);
            }}
            placeholder={t('onboarding.preferredRolesPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        {/* Career Goals */}
        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.careerGoalsLabel')}
          </AppText>
          <TextInput
            value={careerGoalsRaw}
            onChangeText={(v) => {
              markEdited();
              setCareerGoalsRaw(v);
            }}
            placeholder={t('onboarding.careerGoalsPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.preferredLocationLabel')}
          </AppText>
          <TextInput
            value={preferredLocation}
            onChangeText={(v) => {
              markEdited();
              setPreferredLocation(v);
            }}
            placeholder={t('onboarding.preferredLocationPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.preferredJobTypeLabel')}
          </AppText>
          <View style={[styles.chipsWrap, { flexDirection: rowDir }]}>
            {JOB_TYPE_OPTIONS.map((jt) => {
              const active = preferredJobType === jt;
              const jtLabel = t(`onboarding.job_${jt}`);
              return (
                <TouchTarget
                  key={jt}
                  accessibilityLabel={jtLabel}
                  onPress={() => {
                    markEdited();
                    setPreferredJobType(active ? '' : jt);
                  }}
                  style={[styles.chip, active ? styles.chipActive : null]}>
                  <AppText
                    variant="caption"
                    weight="600"
                    style={active ? styles.chipTextActive : styles.chipText}>
                    {jtLabel}
                  </AppText>
                </TouchTarget>
              );
            })}
          </View>
        </View>
        </>}
      </View>

      {!isOnboardingMode && <>
      {/* SECTION 4: EXPERIENCE (INTERNSHIPS, WORK EXPERIENCE, CURRENT OCCUPATION, PROJECTS) */}
      <View style={styles.sectionCard}>
        <AppText variant="subtitle" weight="700" style={styles.sectionHeading}>
          {t('onboarding.experienceSectionTitle')}
        </AppText>
        <AppText variant="bodySmall" style={styles.reassuranceText}>
          {t('onboarding.noExperienceReassurance')}
        </AppText>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.currentOccupationLabel')}
          </AppText>
          <TextInput
            value={currentOccupation}
            onChangeText={(v) => {
              markEdited();
              setCurrentOccupation(v);
            }}
            placeholder={t('onboarding.currentOccupationPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        {/* Internship Experience (Optional) */}
        <View style={[styles.switchRow, { flexDirection: rowDir }]}>
          <AppText variant="bodySmall" weight="500" style={styles.switchLabel}>
            {t('onboarding.noInternshipToggle')}
          </AppText>
          <Switch
            value={noInternship}
            onValueChange={(val) => {
              markEdited();
              setNoInternship(val);
              if (val) {
                setInternships([]);
              }
            }}
            trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
            thumbColor={noInternship ? loginScreenPalette.primaryGreen : '#FFFFFF'}
          />
        </View>

        {!noInternship ? (
          <View style={styles.entriesContainer}>
            {internships.map((entry, idx) => (
              <View key={`intern-${idx}`} style={styles.experienceBox}>
                <TextInput
                  value={entry.organization}
                  onChangeText={(v) => {
                    markEdited();
                    const copy = [...internships];
                    copy[idx] = { ...entry, organization: v };
                    setInternships(copy);
                  }}
                  placeholder={t('onboarding.expOrganizationPlaceholder')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={inputStyle}
                />
                <TextInput
                  value={entry.role_title}
                  onChangeText={(v) => {
                    markEdited();
                    const copy = [...internships];
                    copy[idx] = { ...entry, role_title: v };
                    setInternships(copy);
                  }}
                  placeholder={t('onboarding.expRolePlaceholder')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={inputStyle}
                />
                <TextInput
                  value={entry.period}
                  onChangeText={(v) => {
                    markEdited();
                    const copy = [...internships];
                    copy[idx] = { ...entry, period: v };
                    setInternships(copy);
                  }}
                  placeholder={t('onboarding.expPeriodPlaceholder')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={inputStyle}
                />
                <TextInput
                  value={entry.description}
                  onChangeText={(v) => {
                    markEdited();
                    const copy = [...internships];
                    copy[idx] = { ...entry, description: v };
                    setInternships(copy);
                  }}
                  placeholder={t('onboarding.expDescriptionPlaceholder')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={inputStyle}
                />
                <TouchTarget
                  accessibilityLabel={t('onboarding.removeEntry')}
                  onPress={() => {
                    markEdited();
                    setInternships(internships.filter((_, i) => i !== idx));
                  }}
                  style={styles.removeEntryBtn}>
                  <AppText variant="caption" weight="600" style={styles.removeEntryText}>
                    {t('onboarding.removeEntry')}
                  </AppText>
                </TouchTarget>
              </View>
            ))}
            <TouchTarget
              accessibilityLabel={t('onboarding.addInternshipButton')}
              onPress={() =>
                setInternships([
                  ...internships,
                  { organization: '', role_title: '', period: '', description: '' },
                ])
              }
              style={styles.addOutlineBtn}>
              <AppText variant="bodySmall" weight="600" style={styles.optionalToggleText}>
                {t('onboarding.addInternshipButton')}
              </AppText>
            </TouchTarget>
          </View>
        ) : null}

        {/* Work / Employment Experience (Optional) */}
        <View style={[styles.switchRow, { flexDirection: rowDir }]}>
          <AppText variant="bodySmall" weight="500" style={styles.switchLabel}>
            {t('onboarding.noEmploymentToggle')}
          </AppText>
          <Switch
            value={noEmployment}
            onValueChange={(val) => {
              markEdited();
              setNoEmployment(val);
              if (val) {
                setEmployments([]);
              }
            }}
            trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
            thumbColor={noEmployment ? loginScreenPalette.primaryGreen : '#FFFFFF'}
          />
        </View>

        {!noEmployment ? (
          <View style={styles.entriesContainer}>
            {employments.map((entry, idx) => (
              <View key={`emp-${idx}`} style={styles.experienceBox}>
                <TextInput
                  value={entry.organization}
                  onChangeText={(v) => {
                    markEdited();
                    const copy = [...employments];
                    copy[idx] = { ...entry, organization: v };
                    setEmployments(copy);
                  }}
                  placeholder={t('onboarding.expOrganizationPlaceholder')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={inputStyle}
                />
                <TextInput
                  value={entry.role_title}
                  onChangeText={(v) => {
                    markEdited();
                    const copy = [...employments];
                    copy[idx] = { ...entry, role_title: v };
                    setEmployments(copy);
                  }}
                  placeholder={t('onboarding.expRolePlaceholder')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={inputStyle}
                />
                <TextInput
                  value={entry.period}
                  onChangeText={(v) => {
                    markEdited();
                    const copy = [...employments];
                    copy[idx] = { ...entry, period: v };
                    setEmployments(copy);
                  }}
                  placeholder={t('onboarding.expPeriodPlaceholder')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={inputStyle}
                />
                <TextInput
                  value={entry.description}
                  onChangeText={(v) => {
                    markEdited();
                    const copy = [...employments];
                    copy[idx] = { ...entry, description: v };
                    setEmployments(copy);
                  }}
                  placeholder={t('onboarding.expDescriptionPlaceholder')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={inputStyle}
                />
                <TouchTarget
                  accessibilityLabel={t('onboarding.removeEntry')}
                  onPress={() => {
                    markEdited();
                    setEmployments(employments.filter((_, i) => i !== idx));
                  }}
                  style={styles.removeEntryBtn}>
                  <AppText variant="caption" weight="600" style={styles.removeEntryText}>
                    {t('onboarding.removeEntry')}
                  </AppText>
                </TouchTarget>
              </View>
            ))}
            <TouchTarget
              accessibilityLabel={t('onboarding.addEmploymentButton')}
              onPress={() =>
                setEmployments([
                  ...employments,
                  { organization: '', role_title: '', period: '', description: '' },
                ])
              }
              style={styles.addOutlineBtn}>
              <AppText variant="bodySmall" weight="600" style={styles.optionalToggleText}>
                {t('onboarding.addEmploymentButton')}
              </AppText>
            </TouchTarget>
          </View>
        ) : null}

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.projectsLabel')}
          </AppText>
          <TextInput
            value={projectsRaw}
            onChangeText={(v) => {
              markEdited();
              setProjectsRaw(v);
            }}
            placeholder={t('onboarding.projectsPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>
      </View>

      {/* SECTION 5: SKILLS AND ACHIEVEMENTS */}
      <View style={styles.sectionCard}>
        <AppText variant="subtitle" weight="700" style={styles.sectionHeading}>
          {t('onboarding.skillsAchievementsSectionTitle')}
        </AppText>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.skillsLabel')}
          </AppText>
          <TextInput
            value={skillsRaw}
            onChangeText={(v) => {
              markEdited();
              setSkillsRaw(v);
            }}
            placeholder={t('onboarding.skillsPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.certificationsLabel')}
          </AppText>
          <TextInput
            value={certificationsRaw}
            onChangeText={(v) => {
              markEdited();
              setCertificationsRaw(v);
            }}
            placeholder={t('onboarding.certificationsPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.languagesSpokenLabel')}
          </AppText>
          <TextInput
            value={languagesSpokenRaw}
            onChangeText={(v) => {
              markEdited();
              setLanguagesSpokenRaw(v);
            }}
            placeholder={t('onboarding.languagesSpokenPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.linkedinLabel')}
          </AppText>
          <TextInput
            value={linkedinUrl}
            onChangeText={(v) => {
              markEdited();
              setLinkedinUrl(v);
            }}
            autoCapitalize="none"
            keyboardType="url"
            placeholder={t('onboarding.linkedinPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.githubLabel')}
          </AppText>
          <TextInput
            value={githubUrl}
            onChangeText={(v) => {
              markEdited();
              setGithubUrl(v);
            }}
            autoCapitalize="none"
            keyboardType="url"
            placeholder={t('onboarding.githubPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.fieldGroup}>
          <AppText variant="bodySmall" weight="600" style={styles.fieldLabel}>
            {t('onboarding.portfolioOnlyLabel')}
          </AppText>
          <TextInput
            value={portfolioUrl}
            onChangeText={(v) => {
              markEdited();
              setPortfolioUrl(v);
            }}
            autoCapitalize="none"
            keyboardType="url"
            placeholder={t('onboarding.portfolioPlaceholder')}
            placeholderTextColor={masariColors.textSecondary}
            style={inputStyle}
          />
        </View>

      </View>

      <ResumeDocumentsCard documents={cvList} attachedIds={profile.cv_document_ids} onBusyChange={setIsUploadingCv} onProfileSaved={(updated, next) => {
        setLocalUpload({ source: uploadedCvs, documents: next });
        onProfileSaved(updated);
      }} />

      {/* SECTION 6: ABOUT ME (FREE-TEXT AUTOSAVE SECTION) */}
      {aboutMeSection ?? null}

      </>}
      {/* ACTION BUTTONS */}
      <View style={styles.actionsColumn}>
        {isOnboardingMode ? (
          <TouchTarget
            accessibilityRole="button"
            accessibilityLabel={t('onboarding.saveDraftButton')}
            disabled={isSavingDraft || isCompleting || isUploadingCv}
            onPress={() => {
              void handleSaveDraft();
            }}
            style={styles.saveDraftButton}>
            {isSavingDraft ? (
              <ActivityIndicator size="small" color={loginScreenPalette.primaryGreen} />
            ) : null}
            <AppText variant="body" weight="600" style={styles.saveDraftText}>
              {isSavingDraft
                ? t('onboarding.savingDraft')
                : t('onboarding.saveDraftButton')}
            </AppText>
          </TouchTarget>
        ) : null}

        <TouchTarget
          accessibilityRole="button"
          accessibilityLabel={
            isOnboardingMode
              ? t('onboarding.completeOnboardingButton')
              : t('onboarding.saveProfileChangesButton')
          }
          disabled={isCompleting || isSavingDraft || isUploadingCv}
          onPress={() => {
            void handlePrimarySubmit();
          }}
          style={styles.completePrimaryButton}>
          {isCompleting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : null}
          <AppText variant="body" weight="700" style={styles.completePrimaryText}>
            {isCompleting
              ? t(isOnboardingMode ? 'onboarding.completingOnboarding' : 'onboarding.savingDraft')
              : isOnboardingMode
                ? t('onboarding.completeOnboardingButton')
                : t('onboarding.saveProfileChangesButton')}
          </AppText>
        </TouchTarget>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
    paddingBottom: 28,
  },
  voiceResumeBanner: {
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#EAF4ED',
    borderWidth: 1,
    borderColor: '#C5DEC9',
  },
  voiceResumeTextWrap: {
    flex: 1,
    gap: 2,
  },
  voiceResumeTitle: {
    color: loginScreenPalette.primaryGreen,
  },
  voiceResumeSub: {
    color: masariColors.textSecondary,
  },
  errorBox: {
    padding: 13,
    borderRadius: 12,
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECDCA',
  },
  errorBoxText: {
    color: '#B42318',
  },
  successBox: {
    padding: 13,
    borderRadius: 12,
    backgroundColor: '#ECFDF3',
    borderWidth: 1,
    borderColor: '#ABEFC6',
  },
  successBoxText: {
    color: '#067647',
  },
  statusSummaryBar: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: loginScreenPalette.borderSubtle,
  },
  statusLeftRow: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  statusSummaryText: {
    flex: 1,
    color: loginScreenPalette.textPrimary,
  },
  autosaveOkText: {
    color: '#15803D',
  },
  autosaveErrText: {
    color: '#B45309',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: loginScreenPalette.borderSubtle,
    padding: 16,
    gap: 14,
  },
  sectionHeading: {
    color: loginScreenPalette.textPrimary,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: loginScreenPalette.textPrimary,
  },
  textInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: loginScreenPalette.borderSubtle,
    backgroundColor: '#FAFCFA',
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: loginScreenPalette.textPrimary,
  },
  missingInputBorder: {
    borderColor: '#D97706',
    backgroundColor: '#FFFBEB',
  },
  missingReasonText: {
    color: '#B45309',
  },
  helperText: {
    color: masariColors.textSecondary,
  },
  readOnlyBox: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 8,
  },
  readOnlyText: {
    color: '#475569',
  },
  chipsWrap: {
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: loginScreenPalette.borderSubtle,
    backgroundColor: '#F8FAF8',
  },
  chipActive: {
    backgroundColor: loginScreenPalette.primaryGreen,
    borderColor: loginScreenPalette.primaryGreen,
  },
  chipText: {
    color: loginScreenPalette.textPrimary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  segmentedRow: {
    gap: 10,
  },
  segmentButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: loginScreenPalette.borderSubtle,
    backgroundColor: '#F8FAF8',
  },
  segmentButtonSelected: {
    backgroundColor: loginScreenPalette.primaryGreen,
    borderColor: loginScreenPalette.primaryGreen,
  },
  optionalToggleButton: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: loginScreenPalette.borderSubtle,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  optionalToggleText: {
    color: loginScreenPalette.primaryGreen,
  },
  reassuranceText: {
    color: masariColors.textSecondary,
    lineHeight: 20,
  },
  switchRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    gap: 12,
  },
  switchLabel: {
    flex: 1,
    color: loginScreenPalette.textPrimary,
  },
  entriesContainer: {
    gap: 10,
  },
  experienceBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: loginScreenPalette.borderSubtle,
    backgroundColor: '#F8FAF8',
    gap: 8,
  },
  removeEntryBtn: {
    alignSelf: 'flex-end',
    minHeight: 36,
    paddingHorizontal: 10,
  },
  removeEntryText: {
    color: '#B42318',
  },
  addOutlineBtn: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#98B8A3',
    backgroundColor: '#F6FAF7',
    gap: 8,
    paddingHorizontal: 14,
  },
  uploadedDocRow: {
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F1F7F3',
  },
  uploadedDocName: {
    flex: 1,
    color: loginScreenPalette.textPrimary,
  },
  actionsColumn: {
    gap: 10,
    marginTop: 4,
  },
  saveDraftButton: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: loginScreenPalette.primaryGreen,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    gap: 8,
  },
  saveDraftText: {
    color: loginScreenPalette.primaryGreen,
  },
  completePrimaryButton: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: loginScreenPalette.primaryGreen,
    flexDirection: 'row',
    gap: 8,
  },
  completePrimaryText: {
    color: '#FFFFFF',
  },
});
