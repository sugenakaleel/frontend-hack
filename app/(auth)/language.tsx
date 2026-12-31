import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import MascotLogoSource from '@/assets/Mascot_logo_isolated_on_background_ba9d9731.png';
import { AppText, StatusBadge, TouchTarget } from '@/components/ui';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import type { AppLanguage } from '@/types/i18n';

export default function StartupLanguageSelectionScreen(): React.JSX.Element {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const currentLang = usePreferencesStore((s) => s.appLanguage);
  const setAppLanguage = usePreferencesStore((s) => s.setAppLanguage);

  const [selected, setSelected] = useState<AppLanguage>(currentLang || 'en');
  const [isApplying, setIsApplying] = useState(false);

  const isArabicPreview = selected === 'ar';
  const isCompact = height < 700 || width < 360;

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
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: width < 360 ? 18 : 24 },
        ]}>
        <View style={styles.column}>
          <View style={[styles.topSpacer, { minHeight: isCompact ? 12 : 24 }]} />

          {/* Welcoming Masari Mascot & Branding */}
          <View style={styles.brandHeader}>
            <View style={[styles.brandBadge, masariShadows.card]}>
              <Image
                source={MascotLogoSource}
                accessibilityLabel="TawteenPro"
                resizeMode="contain"
                style={styles.brandIcon}
              />
            </View>
            <StatusBadge
              tone="primary"
              icon="sparkles-outline"
              label={isArabicPreview ? 'TawteenPro للطلبة والخريجين' : 'TawteenPro · UAE Student Companion'}
            />
          </View>

          {/* Welcoming Title & Purpose */}
          <View style={styles.titleBlock}>
            <AppText
              variant="heading"
              weight="700"
              accessibilityRole="header"
              style={styles.titleText}>
              {isArabicPreview ? 'مرحباً بك في TawteenPro' : 'Welcome to TawteenPro'}
            </AppText>
            <AppText variant="body" style={styles.subtitleText}>
              {isArabicPreview
                ? 'منصتك الذكية للتوجيه المهني، خطط التعلّم المخصصة، وبناء جاهزيتك لسوق العمل.'
                : 'Your AI companion for career guidance, personalized learning plans, and job readiness.'}
            </AppText>
            <AppText variant="caption" style={styles.promptText}>
              {isArabicPreview
                ? 'اختر لغتك المفضلة للمتابعة'
                : 'Choose your preferred language to continue'}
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
                masariShadows.card,
                selected === 'en' ? styles.optionCardSelected : null,
              ]}>
              <View style={styles.langPill}>
                <AppText variant="bodySmall" weight="700" style={styles.langPillText}>
                  EN
                </AppText>
              </View>
              <View style={styles.optionTextCol}>
                <AppText variant="subtitle" weight="700" style={styles.optionTitle}>
                  English
                </AppText>
                <AppText variant="caption" style={styles.optionSub}>
                  Use TawteenPro in English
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
                masariShadows.card,
                selected === 'ar' ? styles.optionCardSelected : null,
              ]}>
              <View style={styles.langPill}>
                <AppText variant="bodySmall" weight="700" style={styles.langPillText}>
                  ع
                </AppText>
              </View>
              <View style={styles.optionTextCol}>
                <AppText variant="subtitle" weight="700" style={styles.optionTitle}>
                  العربية
                </AppText>
                <AppText variant="caption" style={styles.optionSub}>
                  استخدم TawteenPro باللغة العربية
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
            style={[styles.continueButton, masariShadows.elevated]}>
            {isApplying ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <View style={styles.continueInner}>
                <AppText variant="body" weight="700" style={styles.continueText}>
                  {isArabicPreview ? 'المتابعة' : 'Continue'}
                </AppText>
                <Ionicons
                  name={isArabicPreview ? 'arrow-back' : 'arrow-forward'}
                  size={18}
                  color="#FFFFFF"
                />
              </View>
            )}
          </TouchTarget>

          {Platform.OS === 'web' && (
            <TouchTarget accessibilityRole="link" accessibilityLabel={isArabicPreview ? 'درس تجريبي' : 'Try a sample lesson'} style={styles.sampleLink} onPress={async () => {
              await setAppLanguage(selected, { syncBackend: false });
              router.push('../sample-lesson');
            }}>
              <AppText>{isArabicPreview ? 'جرّب درسًا دون تسجيل الدخول' : 'Try a lesson without signing in'}</AppText>
            </TouchTarget>
          )}
          <View style={styles.bottomSpacer} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  sampleLink: { alignSelf: 'center', padding: 12 },
  safeArea: {
    flex: 1,
    backgroundColor: masariColors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingVertical: 16,
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  topSpacer: {
    flex: 0.7,
  },
  bottomSpacer: {
    flex: 1,
    minHeight: 24,
  },
  brandHeader: {
    alignItems: 'center',
    gap: 12,
  },
  brandBadge: {
    width: 88,
    height: 88,
    borderRadius: 24,
    backgroundColor: masariColors.surface,
    borderWidth: 1,
    borderColor: masariColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandIcon: {
    width: 68,
    height: 68,
  },
  titleBlock: {
    marginTop: 20,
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
    maxWidth: 340,
  },
  promptText: {
    marginTop: 4,
    color: masariColors.primary,
    fontWeight: '600',
    textAlign: 'center',
  },
  optionsList: {
    marginTop: 24,
    gap: 12,
  },
  optionCard: {
    minHeight: 74,
    borderRadius: masariRadii.lg,
    paddingHorizontal: 16,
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
    backgroundColor: masariColors.softSage,
  },
  langPill: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: masariColors.surfaceSubtle,
    borderWidth: 1,
    borderColor: masariColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langPillText: {
    color: masariColors.primary,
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
    marginTop: 26,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: masariColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  continueInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  continueText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
});
