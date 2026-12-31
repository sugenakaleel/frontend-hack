import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, TextInput, View } from 'react-native';

import {
  AppHeader,
  AppText,
  FilterChip,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
} from '@/components/ui';
import {
  checkDemoParentConsentStatus,
  parseNumericAge,
  studentRegistrationRepository,
  validateStudentRegistration,
  type StudentPreRegistration,
} from '@/features/auth/studentRegistration';
import {
  buildDemoStudentSnapshot,
  generateInviteCode,
  parentPortalRepository,
} from '@/features/parent/parentPortalRepository';
import type { ParentRelationship } from '@/features/parent/parentTypes';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows, resolveSansFontFamily } from '@/styles/tokens';
import type { EducationLevelCode } from '@/types/onboarding';

const regRepo = studentRegistrationRepository(AsyncStorage);
const portalRepo = parentPortalRepository(AsyncStorage);

const EDUCATION_LEVELS: readonly {
  readonly code: Exclude<EducationLevelCode, ''>;
  readonly key: string;
}[] = [
  { code: 'secondary_school', key: 'registration.eduSecondary' },
  { code: 'higher_secondary', key: 'registration.eduHigherSecondary' },
  { code: 'diploma', key: 'registration.eduDiploma' },
  { code: 'vocational', key: 'registration.eduVocational' },
  { code: 'undergraduate', key: 'registration.eduUndergraduate' },
  { code: 'graduate', key: 'registration.eduGraduate' },
  { code: 'other', key: 'registration.eduOther' },
];

export default function StudentRegistrationScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const qc = useQueryClient();

  const regQuery = useQuery({
    queryKey: ['student-pre-registration-v1'],
    queryFn: () => regRepo.load(),
  });

  const portalQuery = useQuery({
    queryKey: ['parent-portal-v1'],
    queryFn: () => portalRepo.load(),
  });

  const saved = regQuery.data ?? null;
  const [draft, setDraft] = useState<{
    fullName?: string;
    studentEmail?: string;
    mobileWithCountryCode?: string;
    ageText?: string;
    countryOfResidence?: string;
    educationLevel?: EducationLevelCode;
    adultMonitoringEnabled?: boolean;
    parentName?: string;
    parentRelationship?: ParentRelationship;
    parentEmail?: string;
    parentMobile?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showConsentGate, setShowConsentGate] = useState(false);

  const fullName = draft.fullName ?? saved?.fullName ?? '';
  const studentEmail = draft.studentEmail ?? saved?.studentEmail ?? '';
  const mobileWithCountryCode =
    draft.mobileWithCountryCode ?? saved?.mobileWithCountryCode ?? '+971';
  const ageText = draft.ageText ?? (saved ? String(saved.age) : '');
  const countryOfResidence =
    draft.countryOfResidence ?? saved?.countryOfResidence ?? 'United Arab Emirates';
  const educationLevel = draft.educationLevel ?? saved?.educationLevel ?? '';
  const adultMonitoringEnabled =
    draft.adultMonitoringEnabled ?? saved?.adultMonitoringEnabled ?? false;
  const parentName = draft.parentName ?? saved?.parentName ?? '';
  const parentRelationship =
    draft.parentRelationship ?? saved?.parentRelationship ?? 'mother';
  const parentEmail = draft.parentEmail ?? saved?.parentEmail ?? '';
  const parentMobile = draft.parentMobile ?? saved?.parentMobile ?? '+971';

  const parsedAge = parseNumericAge(ageText);
  const isMinor = parsedAge !== null && parsedAge < 18;
  const isAdult = parsedAge !== null && parsedAge >= 18;

  const saveMutation = useMutation({
    mutationFn: async () => {
      const validation = validateStudentRegistration({
        fullName,
        studentEmail,
        mobileWithCountryCode,
        ageText,
        countryOfResidence,
        educationLevel,
        adultMonitoringEnabled: isMinor ? true : adultMonitoringEnabled,
        parentName,
        parentRelationship,
        parentEmail,
        parentMobile,
      });

      if (!validation.valid || validation.normalizedAge === undefined) {
        const msgKey = validation.errorCode
          ? `registration.errors.${validation.errorCode}`
          : 'errors.unexpected';
        throw new Error(t(msgKey));
      }

      const age = validation.normalizedAge;
      const requiresParentConsent = age < 18;
      const registrationId = saved?.registrationId ?? `reg-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const inviteCode =
        saved?.linkedInviteCode ?? generateInviteCode(studentEmail.trim());

      const nextReg: StudentPreRegistration = {
        registrationId,
        fullName: fullName.trim(),
        studentEmail: studentEmail.trim().toLowerCase(),
        mobileWithCountryCode: mobileWithCountryCode.trim(),
        age,
        ageGroup: requiresParentConsent ? '15_17' : '18_plus',
        countryOfResidence: countryOfResidence.trim(),
        educationLevel,
        requiresParentConsent,
        adultMonitoringEnabled: requiresParentConsent ? true : adultMonitoringEnabled,
        parentName:
          requiresParentConsent || adultMonitoringEnabled
            ? parentName.trim()
            : undefined,
        parentRelationship:
          requiresParentConsent || adultMonitoringEnabled
            ? parentRelationship
            : undefined,
        parentEmail:
          requiresParentConsent || adultMonitoringEnabled
            ? parentEmail.trim().toLowerCase()
            : undefined,
        parentMobile:
          requiresParentConsent || adultMonitoringEnabled
            ? parentMobile.trim()
            : undefined,
        linkedInviteCode:
          requiresParentConsent || adultMonitoringEnabled ? inviteCode : undefined,
        createdAt: saved?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };

      await regRepo.save(nextReg);

      if (requiresParentConsent || adultMonitoringEnabled) {
        const nextPortal = await portalRepo.save({
          type: 'upsertStudentInvitation',
          studentUid: registrationId,
          studentName: nextReg.fullName,
          ageGroup: nextReg.ageGroup,
          adultMonitoringEnabled: nextReg.adultMonitoringEnabled,
          parentName: parentName.trim(),
          relationship: parentRelationship,
          parentEmail: parentEmail.trim().toLowerCase(),
          parentMobile: parentMobile.trim(),
          inviteCode,
          snapshot: buildDemoStudentSnapshot({
            studentUid: registrationId,
            studentName: nextReg.fullName,
            educationLevelLabel: educationLevel,
            profileCompletionPct: 25,
          }),
          nowIso,
        });
        qc.setQueryData(['parent-portal-v1'], nextPortal);
      } else if (saved?.linkedInviteCode) {
        const nextPortal = await portalRepo.save({
          type: 'setAdultMonitoringPermission',
          studentUid: registrationId,
          enabled: false,
          nowIso,
        });
        qc.setQueryData(['parent-portal-v1'], nextPortal);
      }

      return nextReg;
    },
    onSuccess: (nextReg) => {
      setFormError(null);
      qc.setQueryData(['student-pre-registration-v1'], nextReg);
      if (nextReg.requiresParentConsent) {
        setShowConsentGate(true);
      } else {
        router.replace('/(auth)/login');
      }
    },
    onError: (err: unknown) => {
      setFormError(err instanceof Error ? err.message : t('errors.unexpected'));
    },
  });

  const activeReg = saved;
  const gateStatus = checkDemoParentConsentStatus(
    activeReg,
    portalQuery.data ?? null,
  );
  const activeInvite = activeReg?.linkedInviteCode
    ? portalQuery.data?.invitations.find(
        (i) => i.inviteCode === activeReg.linkedInviteCode,
      ) ?? null
    : null;

  return (
    <ScreenContainer
      scrollable
      edges={['top', 'bottom', 'left', 'right']}
      contentStyle={styles.container}>
      <AppHeader
        title={t('registration.title')}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(auth)/login')
        }
        backLabel={locale.isRTL ? 'رجوع' : 'Back'}
      />

      <View style={styles.body}>
        <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
          {t('registration.subtitle')}
        </AppText>

        {showConsentGate && activeReg?.requiresParentConsent ? (
          <View style={[styles.card, masariShadows.card]}>
            <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
              <AppText variant="subtitle" weight="700" style={{ flex: 1, textAlign: locale.textAlignStart }}>
                {t('registration.pendingTitle')}
              </AppText>
              <StatusBadge
                tone={
                  gateStatus.consentStatus === 'approved'
                    ? 'success'
                    : gateStatus.consentStatus === 'declined'
                      ? 'error'
                      : 'warning'
                }
                label={
                  gateStatus.consentStatus === 'approved'
                    ? t('parentPortal.statusApproved')
                    : gateStatus.consentStatus === 'declined'
                      ? t('parentPortal.statusDeclined')
                      : t('parentPortal.statusPending')
                }
              />
            </View>

            <View style={styles.infoBox}>
              <Ionicons name="shield-checkmark-outline" size={20} color={masariColors.primary} />
              <AppText variant="bodySmall" style={{ flex: 1, textAlign: locale.textAlignStart }}>
                {gateStatus.consentStatus === 'approved'
                  ? t('registration.approvedBody')
                  : gateStatus.consentStatus === 'declined'
                    ? t('registration.declinedBody')
                    : t('registration.pendingBody')}
              </AppText>
            </View>

            {activeInvite ? (
              <View style={styles.inviteCodeBox}>
                <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                  {t('parentPortal.inviteCodeLabel')}
                </AppText>
                <AppText variant="title" weight="700" selectable style={{ color: masariColors.primary }}>
                  {activeInvite.inviteCode}
                </AppText>
              </View>
            ) : null}

            <PrimaryButton
              icon="logo-google"
              disabled={!gateStatus.allowed}
              label={t('registration.continueToGoogleBtn')}
              onPress={() => router.replace('/(auth)/login')}
            />
            <SecondaryButton
              icon="people-outline"
              label={t('registration.openParentPortalBtn')}
              onPress={() => router.push('/(parent)/auth' as Href)}
            />
            <SecondaryButton
              compact
              icon="create-outline"
              label={t('registration.editRegistrationCta')}
              onPress={() => setShowConsentGate(false)}
            />
          </View>
        ) : (
          <View style={[styles.card, masariShadows.card]}>
            <AppText variant="caption" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('registration.fullName')}
            </AppText>
            <TextInput
              value={fullName}
              onChangeText={(v) => setDraft((d) => ({ ...d, fullName: v }))}
              placeholder={t('registration.fullName')}
              placeholderTextColor={masariColors.textSecondary}
              style={[
                styles.input,
                {
                  textAlign: locale.textAlignStart,
                  fontFamily: resolveSansFontFamily('400', locale.isRTL),
                },
              ]}
            />

            <AppText variant="caption" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('registration.studentEmail')}
            </AppText>
            <TextInput
              value={studentEmail}
              onChangeText={(v) => setDraft((d) => ({ ...d, studentEmail: v }))}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder={t('registration.studentEmail')}
              placeholderTextColor={masariColors.textSecondary}
              style={[
                styles.input,
                {
                  textAlign: locale.textAlignStart,
                  fontFamily: resolveSansFontFamily('400', locale.isRTL),
                },
              ]}
            />
            <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
              {t('registration.studentEmailHint')}
            </AppText>

            <AppText variant="caption" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('registration.mobileWithCode')}
            </AppText>
            <TextInput
              value={mobileWithCountryCode}
              onChangeText={(v) =>
                setDraft((d) => ({ ...d, mobileWithCountryCode: v }))
              }
              keyboardType="phone-pad"
              placeholder="+971501234567"
              placeholderTextColor={masariColors.textSecondary}
              style={[
                styles.input,
                {
                  textAlign: locale.textAlignStart,
                  fontFamily: resolveSansFontFamily('400', locale.isRTL),
                },
              ]}
            />

            <AppText variant="caption" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('registration.ageLabel')}
            </AppText>
            <TextInput
              value={ageText}
              onChangeText={(v) => setDraft((d) => ({ ...d, ageText: v }))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder={t('registration.agePlaceholder')}
              placeholderTextColor={masariColors.textSecondary}
              style={[
                styles.input,
                {
                  textAlign: locale.textAlignStart,
                  fontFamily: resolveSansFontFamily('600', locale.isRTL),
                },
              ]}
            />

            <AppText variant="caption" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('registration.countryLabel')}
            </AppText>
            <TextInput
              value={countryOfResidence}
              onChangeText={(v) =>
                setDraft((d) => ({ ...d, countryOfResidence: v }))
              }
              placeholder={t('registration.countryLabel')}
              placeholderTextColor={masariColors.textSecondary}
              style={[
                styles.input,
                {
                  textAlign: locale.textAlignStart,
                  fontFamily: resolveSansFontFamily('400', locale.isRTL),
                },
              ]}
            />

            <AppText variant="caption" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('registration.educationLevelLabel')}
            </AppText>
            <View style={[styles.chipsRow, { flexDirection: locale.rowDirection }]}>
              {EDUCATION_LEVELS.map((item) => (
                <FilterChip
                  key={item.code}
                  label={t(item.key)}
                  selected={educationLevel === item.code}
                  onPress={() =>
                    setDraft((d) => ({ ...d, educationLevel: item.code }))
                  }
                />
              ))}
            </View>

            {/* Age-Based Consent Section */}
            {isMinor ? (
              <View style={styles.minorBanner}>
                <Ionicons name="shield-checkmark-outline" size={20} color={masariColors.primary} />
                <View style={{ flex: 1, gap: 4 }}>
                  <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
                    {t('registration.minorConsentTitle')}
                  </AppText>
                  <AppText variant="caption" style={{ textAlign: locale.textAlignStart }}>
                    {t('registration.minorConsentExplain')}
                  </AppText>
                </View>
              </View>
            ) : null}

            {isAdult ? (
              <View style={styles.adultCard}>
                <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
                      {t('registration.adultMonitoringTitle')}
                    </AppText>
                    <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                      {t('registration.adultMonitoringExplain')}
                    </AppText>
                  </View>
                  <Switch
                    value={adultMonitoringEnabled}
                    onValueChange={(val) =>
                      setDraft((d) => ({ ...d, adultMonitoringEnabled: val }))
                    }
                    trackColor={{
                      false: masariColors.borderStrong,
                      true: masariColors.primary,
                    }}
                  />
                </View>
              </View>
            ) : null}

            {isMinor || (isAdult && adultMonitoringEnabled) ? (
              <View style={styles.parentBlock}>
                <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
                  {t('registration.parentDetailsTitle')}
                </AppText>
                <TextInput
                  value={parentName}
                  onChangeText={(v) => setDraft((d) => ({ ...d, parentName: v }))}
                  placeholder={t('parentPortal.parentName')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={[
                    styles.input,
                    {
                      textAlign: locale.textAlignStart,
                      fontFamily: resolveSansFontFamily('400', locale.isRTL),
                    },
                  ]}
                />

                <View style={[styles.chipsRow, { flexDirection: locale.rowDirection }]}>
                  {(
                    [
                      ['mother', t('parentPortal.relMother')],
                      ['father', t('parentPortal.relFather')],
                      ['guardian', t('parentPortal.relGuardian')],
                    ] as const
                  ).map(([rel, label]) => (
                    <FilterChip
                      key={rel}
                      label={label}
                      selected={parentRelationship === rel}
                      onPress={() =>
                        setDraft((d) => ({ ...d, parentRelationship: rel }))
                      }
                    />
                  ))}
                </View>

                <TextInput
                  value={parentEmail}
                  onChangeText={(v) => setDraft((d) => ({ ...d, parentEmail: v }))}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder={t('parentPortal.parentEmail')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={[
                    styles.input,
                    {
                      textAlign: locale.textAlignStart,
                      fontFamily: resolveSansFontFamily('400', locale.isRTL),
                    },
                  ]}
                />
                <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                  {t('registration.parentEmailHint')}
                </AppText>

                <TextInput
                  value={parentMobile}
                  onChangeText={(v) => setDraft((d) => ({ ...d, parentMobile: v }))}
                  keyboardType="phone-pad"
                  placeholder={t('parentPortal.parentMobile')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={[
                    styles.input,
                    {
                      textAlign: locale.textAlignStart,
                      fontFamily: resolveSansFontFamily('400', locale.isRTL),
                    },
                  ]}
                />
              </View>
            ) : null}

            {formError ? (
              <AppText
                variant="caption"
                accessibilityRole="alert"
                style={{ color: masariColors.error, textAlign: locale.textAlignStart }}>
                {formError}
              </AppText>
            ) : null}

            <PrimaryButton
              icon="checkmark-circle-outline"
              loading={saveMutation.isPending}
              label={t('registration.submitBtn')}
              onPress={() => {
                saveMutation.mutate();
              }}
            />
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 0, paddingVertical: 0, maxWidth: '100%' },
  body: {
    padding: 20,
    gap: 14,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: 36,
  },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 10,
  },
  input: {
    padding: 12,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.borderStrong,
    backgroundColor: masariColors.surfaceSubtle,
    color: masariColors.textPrimary,
  },
  chipsRow: { flexWrap: 'wrap', gap: 8 },
  rowBetween: { justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  minorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: masariColors.softSage,
    borderRadius: masariRadii.md,
    padding: 12,
    marginTop: 4,
  },
  adultCard: {
    backgroundColor: masariColors.surfaceSubtle,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 12,
    marginTop: 4,
  },
  parentBlock: {
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: masariColors.border,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: masariColors.softSage,
    borderRadius: masariRadii.md,
    padding: 12,
  },
  inviteCodeBox: {
    backgroundColor: masariColors.surfaceSubtle,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 12,
    gap: 4,
  },
});
