import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { getCalendars } from 'expo-localization';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AppText,
  FilterChip,
  PrimaryButton,
  SecondaryButton,
} from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { learningApi, type Detail, type Prefs } from '@/services/learningApi';
import { ApiClientError } from '@/services/apiClient';
import { focusOptions, specializationOptions } from './passportModel';
import { studyValidationMessage } from './studyValidation';
import { studyTimeZone } from './studyTimeZone';
import { JourneyGenerate, rememberResources } from './JourneyResources';
import type { Tool } from './courseStudioModel';

export function StudyInput({
  label,
  value,
  change,
  multiline = false,
  numeric = false,
  editable = true,
}: {
  label: string;
  value: string;
  change: (s: string) => void;
  multiline?: boolean;
  numeric?: boolean;
  editable?: boolean;
}) {
  const theme = useAppTheme();
  const locale = useAppLocale();
  return (
    <View style={{ gap: 5 }}>
      <AppText weight="600">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={change}
        editable={editable}
        multiline={multiline}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        style={{
          color: theme.colors.textPrimary,
          borderColor: theme.colors.border,
          backgroundColor: editable
            ? theme.colors.surface
            : theme.colors.surfaceMuted,
          borderWidth: 1,
          borderRadius: 12,
          padding: 12,
          textAlign: locale.textAlignStart,
          minHeight: multiline ? 92 : 48,
        }}
      />
    </View>
  );
}
export function StudySetup({
  owner,
  onOpen,
  initial,
  suggestedGoal,
  suggestedInstructions,
}: {
  suggestedGoal?: string;
  suggestedInstructions?: string;
  owner: string;
  onOpen: (id: string) => void;
  initial?: Detail;
}) {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const theme = useAppTheme();
  const client = useQueryClient();
  const initialSoftware = /software|programming|برمج|حاسو/i.test(
    initial?.career_goal ?? '',
  );
  const savedPreferences = initial?.preferences.preferences ?? [];
  const knownSpecializations = specializationOptions(
    initial?.career_goal ?? '',
  ).map((option) => option.value);
  const initialPrimaryLanguage =
    initialSoftware && knownSpecializations.includes(savedPreferences[0] ?? '')
      ? savedPreferences[0]
      : '';
  const initialAdditionalLanguages = initialSoftware
    ? savedPreferences.filter(
        (value) => value !== initialPrimaryLanguage && knownSpecializations.includes(value),
      )
    : [];
  const initialSpecializations = initialSoftware
    ? []
    : savedPreferences.filter((value) => knownSpecializations.includes(value));
  const initialCustomTools = savedPreferences
    .filter((value) =>
      initialSoftware
        ? value !== initialPrimaryLanguage &&
          !initialAdditionalLanguages.includes(value)
        : !initialSpecializations.includes(value),
    )
    .join(', ');
  const [key, setKey] = useState(randomUUID);
  const timezone = React.useMemo(
    () => studyTimeZone(initial?.preferences.timezone, () => getCalendars()[0]?.timeZone),
    [initial?.preferences.timezone],
  );
  const [customize, setCustomize] = useState(false);
  const [step, setStep] = useState(0);
  const [goal, goalSet] = useState(initial?.career_goal ?? suggestedGoal ?? '');
  const [level, setLevel] = useState(
    initial?.preferences.proficiency ?? 'beginner',
  );
  const [primaryLanguage, setPrimaryLanguage] = useState(
    initialPrimaryLanguage,
  );
  const [additionalLanguages, setAdditionalLanguages] = useState<string[]>(
    initialAdditionalLanguages,
  );
  const [specializations, setSpecializations] = useState<string[]>(
    initialSpecializations,
  );
  const [customTools, setCustomTools] = useState(initialCustomTools);
  const [focus, setFocus] = useState<string[]>(() => {
    if (!initial) return [];
    return focusOptions(initial.career_goal).filter(
      (key) =>
        initial.preferences.focus_areas.includes(key) ||
        initial.preferences.focus_areas.includes(String(t(`study.${key}`))),
    );
  });
  const [custom, setCustom] = useState(() => {
    if (!initial) return '';
    const known = focusOptions(initial.career_goal).flatMap((key) => [
      key,
      String(t(`study.${key}`)),
    ]);
    return initial.preferences.focus_areas
      .filter((value) => !known.includes(value))
      .join(', ');
  });
  const [hours, setHours] = useState(
    String(initial?.preferences.daily_hours ?? 1),
  );
  const [instructions, setInstructions] = useState(
    initial?.preferences.instructions ?? suggestedInstructions ?? '',
  );
  const split = (s: string) =>
    s
      .split(/[,،\n]/)
      .map((v) => v.trim())
      .filter(Boolean);
  const software = /software|programming|برمج|حاسو/i.test(goal);
  const options = specializationOptions(goal);
  const preferences = software
    ? [
        ...(primaryLanguage ? [primaryLanguage] : []),
        ...additionalLanguages.filter((value) => value !== primaryLanguage),
        ...split(customTools),
      ]
    : [...specializations, ...split(customTools)];
  const prefs: Prefs = {
    career_goal: goal.trim(),
    proficiency: level,
    preferences: [...new Set(preferences)],
    focus_areas: [...new Set([...focus, ...split(custom)])],
    daily_hours: Number(hours),
    instructions: instructions.trim(),
    timezone,
    language: initial?.preferences.language ?? locale.language,
  };
  const generate = useMutation({
    mutationFn: (_selection: readonly Tool[] | undefined) =>
      initial
        ? learningApi.patch(initial.journey_id, {
            proficiency: prefs.proficiency,
            preferences: prefs.preferences,
            focus_areas: prefs.focus_areas,
            daily_hours: prefs.daily_hours,
            instructions: prefs.instructions,
            timezone: prefs.timezone,
            language: prefs.language,
          })
        : learningApi.create(prefs, key),
    onSuccess: (result, selection) => {
      if (!initial && selection) rememberResources(owner, result.journey_id, selection);
      client.setQueryData(['study', owner, result.journey_id], result);
      void client.invalidateQueries({ queryKey: ['study-journeys', owner] });
      onOpen(result.journey_id);
    },
  });
  const chooseGoal = (v: string) => {
    if (v !== goal) {
      setFocus([]);
      setCustom('');
      setPrimaryLanguage('');
      setAdditionalLanguages([]);
      setSpecializations([]);
      setCustomTools('');
    }
    goalSet(v);
  };
  return (
    <>
      <View style={{ gap: 6 }}>
        <AppText variant="caption" muted weight="600">
          {t('study.setupEyebrow')}
        </AppText>
        <AppText variant="heading">
          {t(initial ? 'study.editPreferences' : 'study.setup')}
        </AppText>
        <AppText muted>
          {t('study.setupStep', { current: step + 1, total: 3 })}
        </AppText>
      </View>
      <View style={{ flexDirection: locale.rowDirection, gap: 8 }}>
        {[0, 1, 2].map((item) => (
          <View
            key={item}
            style={{
              flex: 1,
              height: 5,
              borderRadius: 3,
              backgroundColor:
                item <= step ? theme.colors.accent : theme.colors.border,
            }}
          />
        ))}
      </View>
      <View
        style={{
          padding: 18,
          gap: 16,
          borderRadius: 20,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
      {step === 0 ? (
        <>
          <StudyInput
            label={t('study.goal')}
            value={goal}
            change={chooseGoal}
            editable={!initial}
          />
          {!initial ? (
            <View
              style={{
                flexDirection: locale.rowDirection,
                flexWrap: 'wrap',
                gap: 6,
              }}
            >
              {[
                'software',
                'data',
                'ai',
                'cybersecurity',
                'cloudEngineering',
                'civil',
                'mechanical',
                'electrical',
                'finance',
                'marketing',
                'business',
              ].map((k) => (
                <FilterChip
                  key={k}
                  label={t(`study.${k}`)}
                  selected={goal === t(`study.${k}`)}
                  onPress={() => chooseGoal(t(`study.${k}`))}
                />
              ))}
            </View>
          ) : null}
          <AppText weight="600">{t('study.level')}</AppText>
          <View
            style={{
              flexDirection: locale.rowDirection,
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            {[
              'complete_beginner',
              'beginner',
              'intermediate',
              'advanced',
              'professional',
            ].map((k) => (
              <FilterChip
                key={k}
                selected={level === k}
                label={t(`study.${k}`)}
                onPress={() => setLevel(k)}
              />
            ))}
          </View>
        </>
      ) : null}
      {step === 1 ? (
        <>
          <SecondaryButton compact icon="options-outline" label={locale.isRTL ? 'تخصيص الأدوات واللغات (اختياري)' : 'Customize tools and languages (optional)'} onPress={()=>setCustomize(v=>!v)} />
          {customize && <>
          {software ? (
            <>
              <AppText weight="600">{t('study.primaryLanguage')}</AppText>
              <View
                style={{
                  flexDirection: locale.rowDirection,
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                {options.map((option) => (
                  <FilterChip
                    key={option.value}
                    label={t(`study.${option.labelKey}`)}
                    selected={primaryLanguage === option.value}
                    onPress={() => setPrimaryLanguage(option.value)}
                  />
                ))}
              </View>
              <AppText weight="600">{t('study.additionalLanguages')}</AppText>
              <View
                style={{
                  flexDirection: locale.rowDirection,
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                {options
                  .filter((option) => option.value !== primaryLanguage)
                  .map((option) => (
                    <FilterChip
                      key={option.value}
                      label={t(`study.${option.labelKey}`)}
                      selected={additionalLanguages.includes(option.value)}
                      onPress={() =>
                        setAdditionalLanguages((values) =>
                          values.includes(option.value)
                            ? values.filter((value) => value !== option.value)
                            : [...values, option.value],
                        )
                      }
                    />
                  ))}
              </View>
            </>
          ) : options.length ? (
            <>
              <AppText weight="600">{t('study.specializations')}</AppText>
              <View
                style={{
                  flexDirection: locale.rowDirection,
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                {options.map((option) => (
                  <FilterChip
                    key={option.value}
                    label={t(`study.${option.labelKey}`)}
                    selected={specializations.includes(option.value)}
                    onPress={() =>
                      setSpecializations((values) =>
                        values.includes(option.value)
                          ? values.filter((value) => value !== option.value)
                          : [...values, option.value],
                      )
                    }
                  />
                ))}
              </View>
            </>
          ) : null}
          <StudyInput
            label={t('study.otherTools')}
            value={customTools}
            change={setCustomTools}
          />
          </>}
          <AppText weight="600">{t('study.focus')}</AppText>
          <View
            style={{
              flexDirection: locale.rowDirection,
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            {focusOptions(goal).map((k) => {
              const label = t(`study.${k}`);
              return (
                <FilterChip
                  key={k}
                  label={label}
                  selected={focus.includes(k)}
                  onPress={() =>
                    setFocus((v) =>
                      v.includes(k)
                        ? v.filter((f) => f !== k)
                        : [...v, k],
                    )
                  }
                />
              );
            })}
          </View>
          <StudyInput
            label={t('study.custom')}
            value={custom}
            change={setCustom}
          />
          <AppText weight="600">{t('study.hoursPresets')}</AppText>
          <View
            style={{
              flexDirection: locale.rowDirection,
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            {[0.5, 1, 1.5, 2, 3, 4].map((value) => (
              <FilterChip
                key={value}
                label={`${value} ${t(value === 1 ? 'study.hourUnit' : 'study.hoursUnit')}`}
                selected={Number(hours) === value}
                onPress={() => setHours(String(value))}
              />
            ))}
          </View>
          <StudyInput
            numeric
            label={t('study.customHours')}
            value={hours}
            change={setHours}
          />
          <StudyInput
            multiline
            label={t('study.instructions')}
            value={instructions}
            change={setInstructions}
          />
        </>
      ) : null}
      {step === 2 ? (
        <>
          <AppText variant="subtitle">{t('study.review')}</AppText>
          {[
            [t('study.goal'), goal],
            [t('study.level'), t(`study.${level}`)],
            [t(software ? 'study.languages' : 'study.tools'), preferences.join(' · ')],
            [
              t('study.focus'),
              [
                ...focus.map((value) => t(`study.${value}`)),
                ...split(custom),
              ].join(' · '),
            ],
            [t('study.hours'), hours],
            [t('study.instructions'), instructions],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <View
                key={k}
                style={{
                  padding: 12,
                  gap: 4,
                  borderRadius: 12,
                  backgroundColor: theme.colors.surfaceMuted,
                }}
              >
                <AppText variant="caption">{k}</AppText>
                <AppText>{v}</AppText>
              </View>
            ))}
        </>
      ) : null}
      </View>
      {generate.isError ? (
        <View
          accessibilityRole="alert"
          style={{
            padding: 14,
            borderRadius: 14,
            backgroundColor: theme.colors.statusDangerBg,
            borderWidth: 1,
            borderColor: theme.colors.statusDanger,
          }}
        >
          <AppText style={{ color: theme.colors.statusDanger }}>
            {(generate.error instanceof ApiClientError &&
              studyValidationMessage(generate.error.status, generate.error.payload, t)) ||
              t(initial ? 'study.updateFailed' : 'study.generateStartFailed')}
          </AppText>
        </View>
      ) : null}
      {step < 2 ? (
        <View style={{ flexDirection: locale.rowDirection, gap: 10 }}>
          {step > 0 ? (
            <View style={{ flex: 1 }}>
              <SecondaryButton
                icon={locale.isRTL ? 'arrow-forward' : 'arrow-back'}
                label={t('study.edit')}
                disabled={generate.isPending}
                onPress={() => {
                  setKey(randomUUID());
                  setStep(step - 1);
                }}
              />
            </View>
          ) : null}
          <View style={{ flex: 1.4 }}>
            <PrimaryButton
              icon={locale.isRTL ? 'arrow-back' : 'arrow-forward'}
              label={t('study.next')}
              disabled={
                goal.trim().length < 2 ||
                !(prefs.daily_hours >= 0.25 && prefs.daily_hours <= 12)
              }
              onPress={() => setStep(step + 1)}
            />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: locale.rowDirection, gap: 10 }}>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              icon={locale.isRTL ? 'arrow-forward' : 'arrow-back'}
              label={t('study.edit')}
              disabled={generate.isPending}
              onPress={() => {
                setKey(randomUUID());
                setStep(step - 1);
              }}
            />
          </View>
          <View style={{ flex: 1.6 }}>
            {initial ? <PrimaryButton icon="sparkles-outline" label={t('study.savePreferences')} loading={generate.isPending} onPress={() => generate.mutate(undefined)} />
              : <JourneyGenerate label={t('study.generate')} busy={generate.isPending} submit={selection=>generate.mutate(selection)} />}
          </View>
        </View>
      )}
      {initial ? (
        <SecondaryButton
          label={t('study.cancel')}
          disabled={generate.isPending}
          onPress={() => onOpen(initial.journey_id)}
        />
      ) : null}
    </>
  );
}
