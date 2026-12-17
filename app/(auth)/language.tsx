import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AppIconSource from '@/assets/icon.png';
import { AppText, TouchTarget } from '@/components/ui';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { masariColors } from '@/styles/tokens';
import type { AppLanguage } from '@/types/i18n';

export default function StartupLanguageSelectionScreen(): React.JSX.Element {
  const router = useRouter();
  const currentLang = usePreferencesStore((s) => s.appLanguage);
  const setAppLanguage = usePreferencesStore((s) => s.setAppLanguage);

  const [selected, setSelected] = useState<AppLanguage>(currentLang || 'en');
  const [isApplying, setIsApplying] = useState(false);

  const isArabicPreview = selected === 'ar';

  const handleContinue = async () => {
    if (isApplying) {
      return;
    }
    setIsApplying(true);
    try {
      await setAppLanguage(selected, { syncBackend: false });
      router.replace('/(auth)/login');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <View style={styles.column}>
          <View style={styles.topSpacer} />

          {/* Compact Masari Branding (no oversized mascot) */}
          <View style={styles.brandHeader}>
            <View style={styles.brandBadge}>
              <Image
                source={AppIconSource}
                accessibilityLabel="Masari"
                resizeMode="contain"
                style={styles.brandIcon}
              />
            </View>
            <AppText variant="subtitle" weight="700" style={styles.brandWordmark}>
              {isArabicPreview ? 'مساري' : 'Masari'}
            </AppText>
          </View>

          {/* Welcoming Title & Subtitle */}
          <View style={styles.titleBlock}>
            <AppText
              variant="heading"
              weight="700"
              accessibilityRole="header"
              style={styles.titleText}>
              {isArabicPreview ? 'مرحباً بك في مساري' : 'Welcome to Masari'}
            </AppText>
            <AppText variant="body" style={styles.subtitleText}>
              {isArabicPreview
                ? 'اختر لغتك المفضلة للبدء.'
                : 'Choose your preferred language to get started.'}
            </AppText>
          </View>

          {/* Language Choices: English & العربية */}
          <View style={styles.optionsList}>
            <TouchTarget
              accessibilityRole="radio"
              accessibilityState={{ selected: selected === 'en' }}
              accessibilityLabel="English"
              disabled={isApplying}
              onPress={() => setSelected('en')}
              style={[
                styles.optionCard,
                selected === 'en' ? styles.optionCardSelected : null,
              ]}>
              <View style={styles.optionTextCol}>
                <AppText variant="subtitle" weight="700" style={styles.optionTitle}>
                  English
                </AppText>
                <AppText variant="caption" style={styles.optionSub}>
                  Continue in English
                </AppText>
              </View>
              <View
                style={[
                  styles.radioOuter,
                  selected === 'en' ? styles.radioOuterSelected : null,
                ]}>
                {selected === 'en' ? (
                  <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                ) : null}
              </View>
            </TouchTarget>

            <TouchTarget
              accessibilityRole="radio"
              accessibilityState={{ selected: selected === 'ar' }}
              accessibilityLabel="العربية"
              disabled={isApplying}
              onPress={() => setSelected('ar')}
              style={[
                styles.optionCard,
                selected === 'ar' ? styles.optionCardSelected : null,
              ]}>
              <View style={styles.optionTextCol}>
                <AppText variant="subtitle" weight="700" style={styles.optionTitle}>
                  العربية
                </AppText>
                <AppText variant="caption" style={styles.optionSub}>
                  المتابعة باللغة العربية
                </AppText>
              </View>
              <View
                style={[
                  styles.radioOuter,
                  selected === 'ar' ? styles.radioOuterSelected : null,
                ]}>
                {selected === 'ar' ? (
                  <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                ) : null}
              </View>
            </TouchTarget>
          </View>

          {/* Continue Button */}
          <TouchTarget
            accessibilityRole="button"
            accessibilityLabel={isArabicPreview ? 'المتابعة' : 'Continue'}
            disabled={isApplying}
            onPress={() => {
              void handleContinue();
            }}
            style={styles.continueButton}>
            {isApplying ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <AppText variant="body" weight="700" style={styles.continueText}>
                {isArabicPreview ? 'المتابعة' : 'Continue'}
              </AppText>
            )}
          </TouchTarget>

          <View style={styles.bottomSpacer} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: masariColors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  topSpacer: {
    flex: 0.85,
    minHeight: 20,
  },
  bottomSpacer: {
    flex: 1.15,
    minHeight: 28,
  },
  brandHeader: {
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: masariColors.surface,
    borderWidth: 1,
    borderColor: masariColors.softLavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandIcon: {
    width: 36,
    height: 36,
  },
  brandWordmark: {
    color: masariColors.primary,
    letterSpacing: 0.2,
  },
  titleBlock: {
    marginTop: 22,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
  },
  titleText: {
    fontSize: 27,
    lineHeight: 34,
    color: masariColors.textPrimary,
    textAlign: 'center',
  },
  subtitleText: {
    fontSize: 15,
    lineHeight: 22,
    color: masariColors.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  optionsList: {
    marginTop: 28,
    gap: 12,
  },
  optionCard: {
    minHeight: 68,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: masariColors.surface,
    borderWidth: 1.5,
    borderColor: masariColors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  optionCardSelected: {
    borderColor: masariColors.primary,
    backgroundColor: masariColors.softLavender,
  },
  optionTextCol: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    color: masariColors.textPrimary,
  },
  optionSub: {
    color: masariColors.textSecondary,
  },
  radioOuter: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: masariColors.borderStrong,
    backgroundColor: masariColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: masariColors.primary,
    backgroundColor: masariColors.primary,
  },
  continueButton: {
    marginTop: 28,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: masariColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  continueText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
});
