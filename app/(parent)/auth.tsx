import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';

import {
  AppHeader,
  AppText,
  FilterChip,
  PrimaryButton,
  ScreenContainer,
  StatusBadge,
} from '@/components/ui';
import { MasariBrandArtwork } from '@/features';
import {
  canAccessParentDashboard,
  parentPortalRepository,
  type ParentPortalAction,
} from '@/features/parent/parentPortalRepository';
import type { OtpChannel } from '@/features/parent/parentTypes';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows, resolveSansFontFamily } from '@/styles/tokens';

const portalRepo = parentPortalRepository(AsyncStorage);

export default function ParentAuthScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const qc = useQueryClient();

  const portalQuery = useQuery({
    queryKey: ['parent-portal-v1'],
    queryFn: () => portalRepo.load(),
  });

  const [inviteCode, setInviteCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [otpChannel, setOtpChannel] = useState<OtpChannel>('email');
  const [otpInput, setOtpInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (action: ParentPortalAction) => portalRepo.save(action),
    onSuccess: (nextState) => {
      qc.setQueryData(['parent-portal-v1'], nextState);
    },
  });

  const activeParent = portalQuery.data?.activeParent ?? null;

  const handleRegister = async () => {
    setErrorMsg(null);
    const code = inviteCode.trim().toUpperCase();
    const state = portalQuery.data;
    const matched = state?.invitations.find(
      (i) => i.inviteCode.toUpperCase() === code,
    );
    if (!matched) {
      setErrorMsg(
        locale.isRTL
          ? 'رمز الدعوة غير صحيح. اطلب الرمز الفريد من الطالب.'
          : 'Invitation code not found. Ask the student for their unique code.',
      );
      return;
    }
    if (matched.ageGroup === '18_plus' && !matched.adultMonitoringEnabled) {
      setErrorMsg(t('parentPortal.adultToggleDesc'));
      return;
    }
    if (!fullName.trim() || (!email.trim() && !mobile.trim())) {
      setErrorMsg(
        locale.isRTL
          ? 'يرجى إدخال الاسم الكامل والبريد الإلكتروني أو رقم الجوال.'
          : 'Enter your full name and email or mobile number.',
      );
      return;
    }

    await mutation.mutateAsync({
      type: 'registerParent',
      inviteCode: code,
      fullName,
      email,
      mobile,
      otpChannel,
    });
  };

  const handleVerifyOtp = async () => {
    setErrorMsg(null);
    if (!activeParent) return;
    if (otpInput.trim() !== activeParent.demoOtpCode) {
      setErrorMsg(
        locale.isRTL
          ? 'رمز التحقق غير مطابق للرمز التجريبي المعروض.'
          : 'OTP does not match the Demo Mode code shown above.',
      );
      return;
    }
    const nextState = await mutation.mutateAsync({
      type: 'verifyDemoOtp',
      otpCode: otpInput.trim(),
    });
    const access = canAccessParentDashboard(nextState);
    if (access.allowed) {
      router.replace('/(parent)/dashboard' as Href);
    } else {
      router.replace('/(parent)/consent' as Href);
    }
  };

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('parentPortal.authTitle')}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(auth)/login')
        }
        backLabel={locale.isRTL ? 'رجوع' : 'Back'}
      />

      <View style={styles.body}>
        <View style={styles.hero}>
          <MasariBrandArtwork accessibilityLabel="TawteenPro Parent Portal" />
          <StatusBadge
            tone="violet"
            icon="shield-checkmark-outline"
            label={t('parentPortal.demoBadge')}
          />
          <AppText variant="bodySmall" muted style={styles.centerText}>
            {t('parentPortal.authSubtitle')}
          </AppText>
        </View>

        {!activeParent ? (
          <View style={[styles.card, masariShadows.card]}>
            <TextInput
              value={inviteCode}
              onChangeText={setInviteCode}
              autoCapitalize="characters"
              placeholder={t('parentPortal.inviteCodeInput')}
              placeholderTextColor={masariColors.textSecondary}
              style={[
                styles.input,
                {
                  textAlign: locale.textAlignStart,
                  fontFamily: resolveSansFontFamily('600', locale.isRTL),
                },
              ]}
            />
            <TextInput
              value={fullName}
              onChangeText={setFullName}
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
            <TextInput
              value={email}
              onChangeText={setEmail}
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
            <TextInput
              value={mobile}
              onChangeText={setMobile}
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

            <AppText variant="caption" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('parentPortal.otpChannel')}
            </AppText>
            <View style={[styles.chipsRow, { flexDirection: locale.rowDirection }]}>
              <FilterChip
                label={t('parentPortal.channelEmail')}
                selected={otpChannel === 'email'}
                onPress={() => setOtpChannel('email')}
              />
              <FilterChip
                label={t('parentPortal.channelMobile')}
                selected={otpChannel === 'mobile'}
                onPress={() => setOtpChannel('mobile')}
              />
            </View>

            {errorMsg ? (
              <AppText variant="caption" accessibilityRole="alert" style={{ color: masariColors.error }}>
                {errorMsg}
              </AppText>
            ) : null}

            <PrimaryButton
              icon="arrow-forward-circle-outline"
              loading={mutation.isPending}
              label={t('parentPortal.registerBtn')}
              onPress={() => {
                void handleRegister();
              }}
            />
          </View>
        ) : (
          <View style={[styles.card, masariShadows.card]}>
            <View style={[styles.demoOtpBanner, { flexDirection: locale.rowDirection }]}>
              <Ionicons name="information-circle-outline" size={20} color={masariColors.violet} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
                  {t('parentPortal.otpTitle')}
                </AppText>
                <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                  {t('parentPortal.otpDemoHint')}
                </AppText>
                <AppText variant="title" weight="700" style={{ color: masariColors.violet }}>
                  {activeParent.demoOtpCode}
                </AppText>
              </View>
            </View>

            <TextInput
              value={otpInput}
              onChangeText={setOtpInput}
              keyboardType="number-pad"
              maxLength={6}
              placeholder={t('parentPortal.otpInput')}
              placeholderTextColor={masariColors.textSecondary}
              style={[
                styles.input,
                {
                  textAlign: 'center',
                  fontFamily: resolveSansFontFamily('700', locale.isRTL),
                },
              ]}
            />

            {errorMsg ? (
              <AppText variant="caption" accessibilityRole="alert" style={{ color: masariColors.error }}>
                {errorMsg}
              </AppText>
            ) : null}

            <PrimaryButton
              icon="checkmark-circle-outline"
              loading={mutation.isPending}
              label={t('parentPortal.verifyOtpBtn')}
              onPress={() => {
                void handleVerifyOtp();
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
  body: { padding: 20, gap: 16, maxWidth: 520, width: '100%', alignSelf: 'center' },
  hero: { alignItems: 'center', gap: 10 },
  centerText: { textAlign: 'center' },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 12,
  },
  chipsRow: { flexWrap: 'wrap', gap: 8 },
  input: {
    padding: 12,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: masariColors.borderStrong,
    backgroundColor: masariColors.surfaceSubtle,
    color: masariColors.textPrimary,
  },
  demoOtpBanner: {
    gap: 10,
    backgroundColor: masariColors.softLavender,
    borderRadius: masariRadii.md,
    padding: 12,
    alignItems: 'flex-start',
  },
});
