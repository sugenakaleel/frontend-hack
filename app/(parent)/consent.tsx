import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter, type Href } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppHeader,
  AppText,
  LoadingSkeleton,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  StatusBadge,
} from '@/components/ui';
import {
  findInvitationForParent,
  parentPortalRepository,
  type ParentPortalAction,
} from '@/features/parent/parentPortalRepository';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

const portalRepo = parentPortalRepository(AsyncStorage);

export default function ParentConsentScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const qc = useQueryClient();

  const portalQuery = useQuery({
    queryKey: ['parent-portal-v1'],
    queryFn: () => portalRepo.load(),
  });

  const mutation = useMutation({
    mutationFn: (action: ParentPortalAction) => portalRepo.save(action),
    onSuccess: (nextState) => {
      qc.setQueryData(['parent-portal-v1'], nextState);
    },
  });

  if (portalQuery.isPending) {
    return (
      <ScreenContainer scrollable>
        <LoadingSkeleton rows={4} />
      </ScreenContainer>
    );
  }

  const state = portalQuery.data;
  const parent = state?.activeParent ?? null;
  const invite = state ? findInvitationForParent(state, parent) : null;

  if (!parent || !parent.otpVerified || !invite) {
    return <Redirect href={'/(parent)/auth' as Href} />;
  }

  const adultBlocked =
    invite.ageGroup === '18_plus' && !invite.adultMonitoringEnabled;

  const handleDecision = async (decision: 'approved' | 'declined') => {
    await mutation.mutateAsync({ type: 'submitConsent', decision });
    if (decision === 'approved') {
      router.replace('/(parent)/dashboard' as Href);
    }
  };

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('parentPortal.consentTitle')}
        onBack={() => router.replace('/(parent)/auth' as Href)}
        backLabel={locale.isRTL ? 'رجوع' : 'Back'}
      />

      <View style={styles.body}>
        <View style={[styles.card, masariShadows.card]}>
          <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
            <AppText variant="subtitle" weight="700">
              {invite.studentName}
            </AppText>
            <StatusBadge
              tone={invite.ageGroup === '15_17' ? 'primary' : 'violet'}
              label={
                invite.ageGroup === '15_17'
                  ? t('parentPortal.age15_17')
                  : t('parentPortal.age18Plus')
              }
            />
          </View>

          <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
            {t('parentPortal.inviteCodeLabel')}: {invite.inviteCode}
          </AppText>

          <View style={styles.noticeBox}>
            <Ionicons name="eye-outline" size={20} color={masariColors.primary} />
            <AppText variant="bodySmall" style={{ flex: 1, textAlign: locale.textAlignStart }}>
              {t('parentPortal.consentReadOnlyNotice')}
            </AppText>
          </View>

          {adultBlocked ? (
            <View style={styles.declinedBox}>
              <AppText variant="bodySmall" weight="600" style={{ color: masariColors.error }}>
                {t('parentPortal.adultToggleDesc')}
              </AppText>
            </View>
          ) : invite.consentStatus === 'declined' ? (
            <View style={styles.declinedBox}>
              <AppText variant="bodySmall" weight="600" style={{ color: masariColors.error }}>
                {t('parentPortal.declinedNotice')}
              </AppText>
            </View>
          ) : (
            <View style={styles.actions}>
              <PrimaryButton
                icon="checkmark-circle-outline"
                loading={mutation.isPending}
                label={t('parentPortal.approveBtn')}
                onPress={() => {
                  void handleDecision('approved');
                }}
              />
              <SecondaryButton
                destructive
                icon="close-circle-outline"
                disabled={mutation.isPending}
                label={t('parentPortal.declineBtn')}
                onPress={() => {
                  void handleDecision('declined');
                }}
              />
            </View>
          )}

          <SecondaryButton
            compact
            icon="log-out-outline"
            label={t('parentPortal.signOutParent')}
            onPress={() => {
              void mutation.mutateAsync({ type: 'signOutParent' }).then(() => {
                router.replace('/(auth)/login');
              });
            }}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 0, paddingVertical: 0, maxWidth: '100%' },
  body: { padding: 20, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 18,
    gap: 14,
  },
  rowBetween: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: masariColors.softSage,
    borderRadius: masariRadii.md,
    padding: 12,
  },
  declinedBox: {
    backgroundColor: masariColors.errorBg,
    borderWidth: 1,
    borderColor: masariColors.errorBorder,
    borderRadius: masariRadii.md,
    padding: 12,
  },
  actions: {
    gap: 10,
  },
});
