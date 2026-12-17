import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { AppText, TouchTarget } from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { onboardingApi } from '@/services/onboardingApi';
import { loginScreenPalette, masariColors, resolveSansFontFamily } from '@/styles/tokens';
import type { MasariStudentProfile } from '@/types/onboarding';

export interface AboutMeSectionCardProps {
  readonly initialText: string;
  readonly initialSavedAt: string | null;
  readonly onProfileSynced?: (profile: MasariStudentProfile) => void;
  readonly onSaveStateChange?: (state: { dirty: boolean; saving: boolean }) => void;
}

type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export function AboutMeSectionCard({
  initialText,
  initialSavedAt,
  onProfileSynced,
  onSaveStateChange,
}: AboutMeSectionCardProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();

  const [text, setText] = useState(initialText);
  const [status, setStatus] = useState<AutosaveStatus>(
    initialSavedAt ? 'saved' : 'idle',
  );
  const lastSavedTextRef = useRef(initialText);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const textRef = useRef(text);
  const inFlightRef = useRef(false);
  const onSyncedRef = useRef(onProfileSynced);
  useEffect(() => {
    onSyncedRef.current = onProfileSynced;
  }, [onProfileSynced]);

  useEffect(() => {
    if (!inFlightRef.current && textRef.current === lastSavedTextRef.current) {
      setText(initialText);
      textRef.current = initialText;
      lastSavedTextRef.current = initialText;
    }
  }, [initialText]);

  useEffect(() => {
    onSaveStateChange?.({ dirty: text !== lastSavedTextRef.current, saving: status === 'saving' });
  }, [text, status, onSaveStateChange]);

  const performSave = useCallback(
    async (valueToSave: string) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setStatus('saving');
      try {
        let pending = valueToSave;
        while (pending !== lastSavedTextRef.current) {
          const res = await onboardingApi.autosaveAboutMe(pending);
          lastSavedTextRef.current = res.additional_information;
          onSyncedRef.current?.(res.profile);
          if (textRef.current === pending) {
            textRef.current = res.additional_information;
            setText(res.additional_information);
          }
          pending = textRef.current;
        }
        setStatus('saved');
      } catch {
        setStatus('error');
      } finally {
        inFlightRef.current = false;
      }
    },
    [],
  );

  const handleChangeText = useCallback(
    (nextValue: string) => {
      setText(nextValue);
      textRef.current = nextValue;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      if (nextValue === lastSavedTextRef.current && !inFlightRef.current) {
        setStatus('saved');
        return;
      }
      setStatus('saving');
      timerRef.current = setTimeout(() => {
        void performSave(textRef.current);
      }, 850);
    },
    [performSave],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const rowDir = locale.rowDirection;

  return (
    <View style={styles.card}>
      <View style={[styles.headerRow, { flexDirection: rowDir }]}>
        <View style={styles.titleBlock}>
          <AppText variant="subtitle" weight="700" style={styles.titleText}>
            {t('profileView.aboutMeLabel')}
          </AppText>
          <AppText variant="bodySmall" style={styles.subtitleText}>
            {t('profileView.aboutMeDescription')}
          </AppText>
        </View>
      </View>

      <TextInput
        multiline
        maxLength={4000}
        value={text}
        onChangeText={handleChangeText}
        placeholder={t('profile.aboutMePlaceholder')}
        placeholderTextColor={masariColors.textSecondary}
        accessibilityLabel={t('profileView.aboutMeLabel')}
        textAlignVertical="top"
        style={[
          styles.multilineInput,
          {
            textAlign: locale.textAlignStart,
            writingDirection: locale.direction,
            fontFamily: resolveSansFontFamily('400', locale.isRTL),
          },
        ]}
      />

      <View style={[styles.footerRow, { flexDirection: rowDir }]}>
        {status === 'saving' ? (
          <View style={[styles.statusBadge, { flexDirection: rowDir }]}>
            <ActivityIndicator size="small" color={loginScreenPalette.primaryGreen} />
            <AppText variant="caption" weight="500" style={styles.statusNeutral}>
              {t('profile.autosaveSaving')}
            </AppText>
          </View>
        ) : status === 'saved' ? (
          <View style={[styles.statusBadge, { flexDirection: rowDir }]}>
            <Ionicons name="checkmark-circle" size={16} color="#15803D" />
            <AppText variant="caption" weight="600" style={styles.statusSaved}>
              {t('profile.autosaveSaved')}
            </AppText>
          </View>
        ) : status === 'error' ? (
          <TouchTarget
            accessibilityLabel={t('profile.autosaveError')}
            onPress={() => {
              void performSave(text);
            }}
            style={[styles.retryButton, { flexDirection: rowDir }]}>
            <Ionicons name="refresh" size={15} color="#B42318" />
            <AppText variant="caption" weight="600" style={styles.statusError}>
              {t('profile.autosaveError')}
            </AppText>
          </TouchTarget>
        ) : (
          <AppText variant="caption" style={styles.statusNeutral}>
            {t('profile.autosaveIdle')}
          </AppText>
        )}

        <AppText variant="caption" style={styles.charCounter}>
          {text.length}/4000
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: loginScreenPalette.borderSubtle,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleBlock: {
    flex: 1,
    gap: 4,
  },
  titleText: {
    color: loginScreenPalette.textPrimary,
  },
  subtitleText: {
    color: masariColors.textSecondary,
    lineHeight: 20,
  },
  multilineInput: {
    minHeight: 116,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: loginScreenPalette.borderSubtle,
    backgroundColor: '#FAFCFA',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    lineHeight: 22,
    color: loginScreenPalette.textPrimary,
  },
  footerRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusBadge: {
    alignItems: 'center',
    gap: 6,
  },
  retryButton: {
    minHeight: 36,
    alignItems: 'center',
    gap: 6,
  },
  statusNeutral: {
    color: masariColors.textSecondary,
  },
  statusSaved: {
    color: '#15803D',
  },
  statusError: {
    color: '#B42318',
  },
  charCounter: {
    color: masariColors.textSecondary,
  },
});
