import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';

import {
  AppHeader,
  AppText,
  ErrorState,
  FilterChip,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features';
import { CvWorkspace } from '@/features/branding/CvWorkspace';
import { PortfolioExport } from '@/features/branding/PortfolioExport';
import { ProfileCvExport } from '@/features/branding/ProfileCvExport';
import { useAppLocale } from '@/hooks/useAppLocale';
import { homepageApi } from '@/services/homepageApi';
import { onboardingApi } from '@/services/onboardingApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii, masariShadows, resolveSansFontFamily } from '@/styles/tokens';

type BrandingTab = 'resume' | 'linkedin' | 'cover' | 'portfolio';

export default function CareerBrandingScreen(): React.JSX.Element {
  const { session } = useAuth();
  return session ? <BrandingContent key={session.uid} owner={session.uid} /> : <View />;
}

function BrandingContent({ owner }: { owner: string }): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const storedProfile = useStudentWorkspaceStore((s) => s.ownerUid === owner ? s.profile : null);
  const saved = useQuery({ queryKey: ['branding', owner, 'profile'], enabled: !storedProfile, queryFn: () => onboardingApi.getProfile(), gcTime: 0, retry: false });
  const profile = storedProfile ?? saved.data?.profile ?? null;
  const openProfileDestination = useStudentWorkspaceStore((s) => s.openProfileDestination);

  const [tab, setTab] = useState<BrandingTab>('resume');
  const [source, setSource] = useState<'profile' | 'upload'>('profile');
  const [targetRole, setTargetRole] = useState(
    profile?.preferred_roles?.[0] || profile?.career_interests?.[0] || '',
  );
  const [companyName, setCompanyName] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [generatedText, setGeneratedText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateDraft = async (kind: 'linkedin' | 'cover') => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const prompt =
        kind === 'linkedin'
          ? `Create a truthful LinkedIn Headline and About section strictly using the student's saved profile. Target role: "${targetRole || 'student target role'}". Do not invent any skills, degrees, or experience not in the profile.`
          : `Write a concise, truthful Cover Letter for "${targetRole || 'the target role'}"${companyName ? ` at "${companyName}"` : ''}. Strictly use the student's saved profile and do not invent qualifications.${jobDescription.trim() ? `\n\nJob Description:\n${jobDescription.trim()}` : ''}`;
      const res = await homepageApi.askCareerAssistant({
        profile,
        message: prompt,
        history: [],
      });
      setGeneratedText(res.reply);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : t('errors.unexpected'));
    } finally {
      setLoading(false);
    }
  };

  const skills = profile?.skills ?? [];
  const experiences = profile?.employment_experience ?? [];
  const projects = profile?.projects ?? [];

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('mustaqbali.branding.title')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(app)'))}
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
          {t('mustaqbali.branding.subtitle')}
        </AppText>

        <View style={[styles.chipsWrap, { flexDirection: locale.rowDirection }]}>
          {(['resume', 'linkedin', 'cover', 'portfolio'] as const).map((key) => (
            <FilterChip
              key={key}
              label={t(`mustaqbali.branding.tabs.${key}`)}
              selected={tab === key}
              onPress={() => {
                setTab(key);
                setError(null);
              }}
            />
          ))}
        </View>

        <View style={styles.noticeBox}>
          <Ionicons name="shield-checkmark-outline" size={16} color={masariColors.primary} />
          <AppText variant="caption" style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
            {t('mustaqbali.branding.truthNotice')}
          </AppText>
        </View>

        {tab === 'resume' && <View style={[styles.card, masariShadows.card]}>
          <View style={[styles.chipsWrap, {flexDirection:locale.rowDirection}]}><FilterChip label={locale.isRTL?'من الملف الشخصي':'From saved profile'} selected={source==='profile'} onPress={()=>setSource('profile')}/><FilterChip label={locale.isRTL?'من سيرة مرفوعة':'Tailor an uploaded CV'} selected={source==='upload'} onPress={()=>setSource('upload')}/></View>
          {source==='upload' ? <CvWorkspace profile={profile} owner={owner} initialRole={targetRole} manage={()=>{openProfileDestination({section:'documents',edit:true}); router.replace('/(app)');}}/> : !profile && saved.isFetching ? <AppText accessibilityLiveRegion="polite">{locale.isRTL ? 'جارٍ تحميل الملف الشخصي…' : 'Loading your profile…'}</AppText>
            : !profile && saved.isError ? <SecondaryButton label={locale.isRTL ? 'إعادة تحميل الملف الشخصي' : 'Retry loading profile'} onPress={() => void saved.refetch()} />
            : <ProfileCvExport profile={profile} />}
        </View>}

        {tab === 'portfolio' && (
          <View style={[styles.card, masariShadows.card]}>
            <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
              <AppText variant="title" weight="700" style={{ textAlign: locale.textAlignStart }}>
                {profile?.full_name || '—'}
              </AppText>
              <StatusBadge tone="primary" label={t(`mustaqbali.branding.tabs.${tab}`)} />
            </View>
            {profile?.institution || profile?.education_level ? (
              <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                {[
                  profile.education_level ? t(`onboarding.edu_${profile.education_level}`) : '',
                  profile.institution,
                  profile.field_of_study,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            ) : null}

            {profile?.additional_information ? (
              <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                {profile.additional_information}
              </AppText>
            ) : null}

            {skills.length > 0 ? (
              <View style={styles.gap6}>
                <AppText variant="caption" weight="700" muted style={{ textAlign: locale.textAlignStart }}>
                  {t('profileView.secSkills')}
                </AppText>
                <View style={[styles.chipsWrap, { flexDirection: locale.rowDirection }]}>
                  {skills.map((s) => (
                    <StatusBadge key={s} tone="neutral" label={s} />
                  ))}
                </View>
              </View>
            ) : null}

            {experiences.length > 0 ? (
              <View style={styles.gap6}>
                <AppText variant="caption" weight="700" muted style={{ textAlign: locale.textAlignStart }}>
                  {t('profileView.secWorkExperience')}
                </AppText>
                {experiences.map((exp, idx) => (
                  <AppText key={idx} variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                    • {exp.role_title}
                    {exp.organization ? ` · ${exp.organization}` : ''}
                  </AppText>
                ))}
              </View>
            ) : null}

            {projects.length > 0 ? (
              <View style={styles.gap6}>
                <AppText variant="caption" weight="700" muted style={{ textAlign: locale.textAlignStart }}>
                  {t('profileView.secProjects')}
                </AppText>
                {projects.map((p, idx) => (
                  <AppText key={idx} variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                    • {p}
                  </AppText>
                ))}
              </View>
            ) : null}

            <SecondaryButton
              compact
              icon="create-outline"
              label={t('mustaqbali.branding.editProfileBtn')}
              onPress={() => {
                openProfileDestination({ section: 'career', edit: true });
                router.replace('/(app)');
              }}
            />

            <PortfolioExport profile={profile} />
          </View>
        )}

        {(tab === 'linkedin' || tab === 'cover') && (
          <View style={[styles.card, masariShadows.card]}>
            <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('mustaqbali.branding.targetRoleLabel')}
            </AppText>
            <TextInput
              value={targetRole}
              onChangeText={setTargetRole}
              placeholder={t('mustaqbali.branding.targetRoleLabel')}
              placeholderTextColor={masariColors.textSecondary}
              style={[
                styles.input,
                {
                  textAlign: locale.textAlignStart,
                  fontFamily: resolveSansFontFamily('400', locale.isRTL),
                },
              ]}
            />

            {tab === 'cover' ? (
              <>
                <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
                  {t('mustaqbali.branding.companyLabel')}
                </AppText>
                <TextInput
                  value={companyName}
                  onChangeText={setCompanyName}
                  placeholder={t('mustaqbali.branding.companyLabel')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={[
                    styles.input,
                    {
                      textAlign: locale.textAlignStart,
                      fontFamily: resolveSansFontFamily('400', locale.isRTL),
                    },
                  ]}
                />
                <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
                  {t('mustaqbali.branding.jdLabel')}
                </AppText>
                <TextInput
                  value={jobDescription}
                  onChangeText={setJobDescription}
                  multiline
                  placeholder={t('mustaqbali.branding.jdLabel')}
                  placeholderTextColor={masariColors.textSecondary}
                  style={[
                    styles.textArea,
                    {
                      textAlign: locale.textAlignStart,
                      fontFamily: resolveSansFontFamily('400', locale.isRTL),
                    },
                  ]}
                />
              </>
            ) : null}

            <PrimaryButton
              icon="sparkles-outline"
              label={t('mustaqbali.branding.generateBtn')}
              loading={loading}
              onPress={() => {
                void generateDraft(tab);
              }}
            />
          </View>
        )}

        {error ? (
          <ErrorState
            title={t('mustaqbali.branding.title')}
            message={error}
            retryLabel={t('study.retry')}
            onRetry={() => {
              if (tab === 'linkedin' || tab === 'cover') void generateDraft(tab);
            }}
          />
        ) : null}

        {generatedText && (tab === 'linkedin' || tab === 'cover') ? (
          <View style={[styles.feedbackCard, masariShadows.card]}>
            <StatusBadge tone="violet" icon="sparkles-outline" label={t(`mustaqbali.branding.tabs.${tab}`)} />
            <AppText selectable variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              {generatedText}
            </AppText>
          </View>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 0, paddingVertical: 0, maxWidth: '100%' },
  body: { padding: 20, gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  chipsWrap: { flexWrap: 'wrap', gap: 8 },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.softSage,
    borderWidth: 1,
    borderColor: masariColors.border,
  },
  flexOne: { flex: 1 },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 12,
  },
  rowBetween: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  gap6: { gap: 6 },
  input: {
    minHeight: 46,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.border,
    backgroundColor: masariColors.background,
    paddingHorizontal: 12,
    color: masariColors.textPrimary,
  },
  textArea: {
    minHeight: 100,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.border,
    backgroundColor: masariColors.background,
    padding: 12,
    color: masariColors.textPrimary,
    textAlignVertical: 'top',
  },
  feedbackCard: {
    backgroundColor: masariColors.softLavender,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: '#DDD3F7',
    padding: 16,
    gap: 10,
  },
});
