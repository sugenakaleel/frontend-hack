import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppHeader,
  AppText,
  FilterChip,
  ScreenContainer,
  SecondaryButton,
} from '@/components/ui';
import { WorkspaceTour } from '@/features/home/WorkspaceTour';
import { ReminderSettings } from '@/components/StudentReminderControls';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useAppLocale } from '@/hooks/useAppLocale';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import type { AppLanguage } from '@/types/i18n';

export default function SettingsScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const { session, signOut, isSigningOut } = useAuth();
  const profile = useStudentWorkspaceStore((s) => s.profile);
  const appLanguage = usePreferencesStore((s) => s.appLanguage);
  const setAppLanguage = usePreferencesStore((s) => s.setAppLanguage);
  const [switching, setSwitching] = useState(false);
  const [tour, setTour] = useState(false);

  const handleLanguageChange = async (nextLang: AppLanguage) => {
    if (switching || appLanguage === nextLang) return;
    setSwitching(true);
    try {
      await setAppLanguage(nextLang, { syncBackend: true, allowNativeReload: true });
    } finally {
      setSwitching(false);
    }
  };

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('mustaqbali.settings.title')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(app)'))}
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
          {t('mustaqbali.settings.subtitle')}
        </AppText>

        <View style={[styles.card, masariShadows.card]}>
          <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
            {t('mustaqbali.settings.languageTitle')}
          </AppText>
          <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
            {t('mustaqbali.settings.languageDesc')}
          </AppText>
          <View style={[styles.chipsRow, { flexDirection: locale.rowDirection }]}>
            <FilterChip
              label="English (LTR)"
              selected={appLanguage === 'en'}
              onPress={() => {
                void handleLanguageChange('en');
              }}
            />
            <FilterChip
              label="العربية (RTL)"
              selected={appLanguage === 'ar'}
              onPress={() => {
                void handleLanguageChange('ar');
              }}
            />
          </View>
        </View>

        <SecondaryButton icon="help-circle-outline" label={locale.isRTL ? 'عرض جولة TawteenPro' : 'Show the TawteenPro guide'} onPress={() => setTour(true)} />
        {tour && session && <WorkspaceTour replay owner={session.uid} onClose={() => setTour(false)} />}
        {session && <View style={[styles.card, masariShadows.card]}><ReminderSettings owner={session.uid} /></View>}

        <View style={[styles.card, masariShadows.card]}>
          <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
            {t('mustaqbali.settings.accountTitle')}
          </AppText>
          {profile?.full_name || profile?.email ? (
            <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
              {t('mustaqbali.settings.signedInAs')}: {profile.full_name || profile.email}
            </AppText>
          ) : null}
          <SecondaryButton
            destructive
            icon="log-out-outline"
            label={isSigningOut ? t('auth.signingOut') : t('mustaqbali.settings.signOutBtn')}
            loading={isSigningOut}
            onPress={() => {
              void signOut();
            }}
          />
        </View>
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
  chipsRow: { flexWrap: 'wrap', gap: 10 },
});
