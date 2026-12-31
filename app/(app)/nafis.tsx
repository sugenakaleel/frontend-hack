import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, TextInput, View } from 'react-native';

import {
  AppHeader,
  AppText,
  ErrorState,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
  TouchTarget,
} from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { homepageApi } from '@/services/homepageApi';
import { NafisProgrammes, UniversityScholarships } from '@/features/home/OpportunityTools';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii, masariShadows, resolveSansFontFamily } from '@/styles/tokens';

const SHOW_JOB_FIT_TOOL = false;

export default function NafisNavigatorScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const profile = useStudentWorkspaceStore((s) => s.profile);
  const openExploreDestination = useStudentWorkspaceStore((s) => s.openExploreDestination);

  const [jdText, setJdText] = useState('');
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyzeJob = async () => {
    const trimmed = jdText.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await homepageApi.askCareerAssistant({
        profile,
        message: `Nafis Job Description Preparation:\nExtract key required skills from this UAE job description, compare against the student's saved profile, and outline truthful preparation steps. Do not invent eligibility rules or government benefits.\n\nJob Description:\n${trimmed}`,
        history: [],
      });
      setAnalysis(res.reply);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : t('errors.unexpected'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('mustaqbali.nafis.title')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(app)'))}
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <View style={[styles.card, masariShadows.card]}>
          <NafisProgrammes />
        </View>
        <View style={[styles.card, masariShadows.card]}>
          <UniversityScholarships
            onBrowseExplore={() => {
              openExploreDestination({ savedOnly: false });
              router.replace('/(app)');
            }}
          />
        </View>
        <View style={[styles.heroCard, masariShadows.elevated]}>
          <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
            <StatusBadge tone="primary" icon="shield-checkmark-outline" label={t('mustaqbali.nafis.title')} />
          </View>
          <AppText variant="bodySmall" style={{ color: masariColors.white, textAlign: locale.textAlignStart }}>
            {t('mustaqbali.nafis.subtitle')}
          </AppText>
          <AppText variant="caption" style={{ color: 'rgba(255,255,255,0.82)', textAlign: locale.textAlignStart }}>
            {t('mustaqbali.nafis.disclaimer')}
          </AppText>
          <TouchTarget
            accessibilityRole="link"
            accessibilityLabel={t('mustaqbali.nafis.visitPortal')}
            onPress={() => {
              void Linking.openURL('https://nafis.gov.ae/');
            }}
            style={[styles.goldBtn, { flexDirection: locale.rowDirection }]}>
            <Ionicons name="open-outline" size={16} color="#102A43" />
            <AppText variant="bodySmall" weight="700" style={{ color: '#102A43' }}>
              {t('mustaqbali.nafis.visitPortal')}
            </AppText>
          </TouchTarget>
        </View>

        {SHOW_JOB_FIT_TOOL ? (
          <>
            <View style={[styles.card, masariShadows.card]}>
              <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
                {t('mustaqbali.nafis.jdTitle')}
              </AppText>
              <TextInput
                value={jdText}
                onChangeText={setJdText}
                multiline
                maxLength={4000}
                placeholder={t('mustaqbali.nafis.jdPlaceholder')}
                placeholderTextColor={masariColors.textSecondary}
                style={[
                  styles.textArea,
                  {
                    textAlign: locale.textAlignStart,
                    fontFamily: resolveSansFontFamily('400', locale.isRTL),
                  },
                ]}
              />
              <PrimaryButton
                icon="sparkles-outline"
                label={t('mustaqbali.nafis.analyzeBtn')}
                loading={loading}
                disabled={!jdText.trim() || loading}
                onPress={() => {
                  void analyzeJob();
                }}
              />
              <SecondaryButton
                compact
                icon="compass-outline"
                label={t('mustaqbali.nafis.exploreUae')}
                onPress={() => {
                  openExploreDestination({ savedOnly: false });
                  router.replace('/(app)');
                }}
              />
            </View>

            {error ? (
              <ErrorState
                title={t('mustaqbali.nafis.jdTitle')}
                message={error}
                retryLabel={t('study.retry')}
                onRetry={() => {
                  void analyzeJob();
                }}
              />
            ) : null}

            {analysis ? (
              <View style={[styles.feedbackCard, masariShadows.card]}>
                <StatusBadge tone="violet" icon="sparkles-outline" label="AI" />
                <AppText selectable variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
                  {analysis}
                </AppText>
              </View>
            ) : null}
          </>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 0, paddingVertical: 0, maxWidth: '100%' },
  body: { padding: 20, gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  heroCard: {
    backgroundColor: '#102A43',
    borderRadius: masariRadii.xl,
    padding: 18,
    gap: 10,
  },
  rowBetween: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  goldBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#D4AF67',
    borderRadius: masariRadii.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 12,
  },
  textArea: {
    minHeight: 130,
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
