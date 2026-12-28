import { Ionicons } from '@expo/vector-icons';
import { MasariLiveAudio } from '@/modules/masari-live-audio';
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
import { useAppLocale } from '@/hooks/useAppLocale';
import { homepageApi } from '@/services/homepageApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii, masariShadows, resolveSansFontFamily } from '@/styles/tokens';

const SCENARIO_KEYS = ['email', 'intro', 'presentation', 'update'] as const;

export default function CommunicationStudioScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const profile = useStudentWorkspaceStore((s) => s.profile);

  const [scenario, setScenario] = useState<(typeof SCENARIO_KEYS)[number]>('email');
  const [draft, setDraft] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const evaluateDraft = async () => {
    const trimmed = draft.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    try {
      const scenarioLabel = t(`mustaqbali.communication.scenarios.${scenario}`);
      const res = await homepageApi.askCareerAssistant({
        profile,
        message: `Communication Studio Evaluation (${scenarioLabel}):\nEvaluate the following workplace draft on clarity, structure, professional tone, grammar, and relevance. Provide actionable suggestions without inventing qualifications.\n\nDraft:\n${trimmed}`,
        history: [],
      });
      setFeedback(res.reply);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : t('errors.unexpected'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('mustaqbali.communication.title')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(app)'))}
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <View style={[styles.card, masariShadows.card]}>
          <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
            {t('mustaqbali.communication.subtitle')}
          </AppText>

          <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
            {t('mustaqbali.communication.scenarioLabel')}
          </AppText>
          <View style={[styles.chipsWrap, { flexDirection: locale.rowDirection }]}>
            {SCENARIO_KEYS.map((key) => (
              <FilterChip
                key={key}
                label={t(`mustaqbali.communication.scenarios.${key}`)}
                selected={scenario === key}
                onPress={() => setScenario(key)}
              />
            ))}
          </View>

          <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
            {t('mustaqbali.communication.draftLabel')}
          </AppText>
          <TextInput
            accessibilityLabel={t('mustaqbali.communication.draftLabel')}
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={3000}
            placeholder={t('mustaqbali.communication.draftPlaceholder')}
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
            label={t('mustaqbali.communication.evaluateBtn')}
            loading={loading}
            disabled={!draft.trim() || loading}
            onPress={() => {
              void evaluateDraft();
            }}
          />

          {MasariLiveAudio.isAvailable() && <SecondaryButton
            compact
            icon="mic-outline"
            label={t('mustaqbali.communication.voicePracticeBtn')}
            onPress={() => router.push({ pathname: '/(app)/guidance', params: { mode: 'voice' } })}
          />}
        </View>

        {error ? (
          <ErrorState
            title={t('mustaqbali.communication.feedbackTitle')}
            message={error}
            retryLabel={t('study.retry')}
            onRetry={() => {
              void evaluateDraft();
            }}
          />
        ) : null}

        {feedback ? (
          <View style={[styles.feedbackCard, masariShadows.card]}>
            <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
              <View style={[styles.rowCenter, { flexDirection: locale.rowDirection }]}>
                <Ionicons name="sparkles" size={18} color={masariColors.violet} />
                <AppText variant="subtitle" weight="700" style={{ color: masariColors.violet }}>
                  {t('mustaqbali.communication.feedbackTitle')}
                </AppText>
              </View>
              <StatusBadge tone="violet" label="AI" />
            </View>
            <AppText selectable variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              {feedback}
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
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 12,
  },
  chipsWrap: { flexWrap: 'wrap', gap: 8 },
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
  rowBetween: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowCenter: { alignItems: 'center', gap: 8 },
});
