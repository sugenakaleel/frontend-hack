import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
} from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import {
  MARIAM_DEMO_PROFILE,
  mariamDemoRepository,
} from './mariamDemo';

const demoRepo = mariamDemoRepository(AsyncStorage);

export function MariamDemoCard(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const qc = useQueryClient();
  const [resetNotice, setResetNotice] = useState(false);

  const demoQuery = useQuery({
    queryKey: ['mariam-demo-v1'],
    queryFn: () => demoRepo.load(),
  });

  const startMutation = useMutation({
    mutationFn: () => demoRepo.start(),
    onSuccess: (next) => {
      setResetNotice(false);
      qc.setQueryData(['mariam-demo-v1'], next);
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => demoRepo.reset(),
    onSuccess: (next) => {
      setResetNotice(true);
      qc.setQueryData(['mariam-demo-v1'], next);
    },
  });

  const isActive = demoQuery.data?.active === true;
  const busy = startMutation.isPending || resetMutation.isPending;

  const confirmReset = () => {
    Alert.alert(
      t('mariamDemo.resetConfirmTitle'),
      t('mariamDemo.resetConfirmBody'),
      [
        { text: t('mariamDemo.cancel'), style: 'cancel' },
        {
          text: t('mariamDemo.resetBtn'),
          style: 'destructive',
          onPress: () => {
            resetMutation.mutate();
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.card, masariShadows.card]}>
      <View style={[styles.headerRow, { flexDirection: locale.rowDirection }]}>
        <View style={[styles.titleRow, { flexDirection: locale.rowDirection }]}>
          <Ionicons name="person-circle-outline" size={20} color={masariColors.primary} />
          <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
            {t('mariamDemo.title')}
          </AppText>
        </View>
        <StatusBadge
          tone={isActive ? 'success' : 'violet'}
          label={isActive ? t('mariamDemo.statusActive') : t('mariamDemo.statusPreview')}
        />
      </View>

      {resetNotice && !isActive ? (
        <View style={[styles.noticeBox, { flexDirection: locale.rowDirection }]}>
          <Ionicons name="checkmark-circle-outline" size={16} color={masariColors.success} />
          <AppText variant="caption" weight="600" style={{ flex: 1, textAlign: locale.textAlignStart }}>
            {t('mariamDemo.resetDone')}
          </AppText>
        </View>
      ) : null}

      {!isActive ? (
        <>
          <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
            {t('mariamDemo.summary')}
          </AppText>
          <PrimaryButton
            icon="play-outline"
            loading={startMutation.isPending}
            disabled={busy}
            label={t('mariamDemo.startBtn')}
            onPress={() => {
              startMutation.mutate();
            }}
          />
        </>
      ) : (
        <>
          <View style={styles.detailsGrid}>
            <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              <AppText variant="bodySmall" weight="700">{t('mariamDemo.fields.name')}: </AppText>
              {MARIAM_DEMO_PROFILE.name} ({MARIAM_DEMO_PROFILE.age})
            </AppText>
            <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              <AppText variant="bodySmall" weight="700">{t('mariamDemo.fields.education')}: </AppText>
              {MARIAM_DEMO_PROFILE.education} · {MARIAM_DEMO_PROFILE.emirate}
            </AppText>
            <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              <AppText variant="bodySmall" weight="700">{t('mariamDemo.fields.interests')}: </AppText>
              {MARIAM_DEMO_PROFILE.interests.join(', ')}
            </AppText>
            <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              <AppText variant="bodySmall" weight="700">{t('mariamDemo.fields.family')}: </AppText>
              {MARIAM_DEMO_PROFILE.familyExpectation}
            </AppText>
            <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              <AppText variant="bodySmall" weight="700">{t('mariamDemo.fields.commute')}: </AppText>
              {MARIAM_DEMO_PROFILE.maxCommuteMinutes} {t('mariamDemo.minutes')}
            </AppText>
            <AppText variant="bodySmall" style={{ textAlign: locale.textAlignStart }}>
              <AppText variant="bodySmall" weight="700">{t('mariamDemo.fields.career')}: </AppText>
              {MARIAM_DEMO_PROFILE.careerPreference}
            </AppText>
          </View>

          <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
            {t('mariamDemo.backendNotice')}
          </AppText>

          <View style={[styles.actionsRow, { flexDirection: locale.rowDirection }]}>
            <SecondaryButton
              compact
              icon="sparkles-outline"
              label={t('mustaqbali.nav.aiCoach')}
              onPress={() => router.push('/(app)/guidance')}
              style={styles.flexOne}
            />
            <SecondaryButton
              compact
              destructive
              icon="refresh-outline"
              disabled={busy}
              label={t('mariamDemo.resetBtn')}
              onPress={confirmReset}
              style={styles.flexOne}
            />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 10,
  },
  headerRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  titleRow: {
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  noticeBox: {
    alignItems: 'center',
    gap: 6,
    backgroundColor: masariColors.successBg,
    borderRadius: masariRadii.md,
    padding: 10,
  },
  detailsGrid: {
    backgroundColor: masariColors.surfaceSubtle,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 12,
    gap: 4,
  },
  actionsRow: {
    gap: 10,
  },
  flexOne: {
    flex: 1,
  },
});
