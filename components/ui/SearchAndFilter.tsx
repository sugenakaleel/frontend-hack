import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { TouchTarget } from '@/components/ui/TouchTarget';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  masariLayout,
  masariRadii,
  resolveSansFontFamily,
} from '@/styles/tokens';

export interface SearchBarProps {
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly placeholder: string;
  readonly clearLabel?: string;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  clearLabel = 'Clear',
}: SearchBarProps): React.JSX.Element {
  const locale = useAppLocale();
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.searchContainer,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          flexDirection: locale.rowDirection,
        },
      ]}>
      <Ionicons
        name="search-outline"
        size={18}
        color={theme.colors.textSecondary}
      />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textSecondary}
        returnKeyType="search"
        accessibilityLabel={placeholder}
        style={[
          styles.input,
          {
            color: theme.colors.textPrimary,
            textAlign: locale.textAlignStart,
            writingDirection: locale.direction,
            fontFamily: resolveSansFontFamily('400', locale.isRTL),
          },
        ]}
      />
      {value.length > 0 ? (
        <TouchTarget
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          onPress={() => onChangeText('')}
          style={styles.clearBtn}>
          <Ionicons
            name="close-circle"
            size={18}
            color={theme.colors.textSecondary}
          />
        </TouchTarget>
      ) : null}
    </View>
  );
}

export interface FilterChipProps {
  readonly label: string;
  readonly selected: boolean;
  readonly onPress: () => void;
}

export function FilterChip({
  label,
  selected,
  onPress,
}: FilterChipProps): React.JSX.Element {
  const theme = useAppTheme();
  return (
    <TouchTarget
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected
            ? theme.colors.accent
            : theme.colors.surface,
          borderColor: selected ? theme.colors.accent : theme.colors.border,
        },
      ]}>
      <AppText
        variant="caption"
        weight="600"
        numberOfLines={1}
        style={{
          color: selected
            ? theme.colors.accentForeground
            : theme.colors.textPrimary,
        }}>
        {label}
      </AppText>
    </TouchTarget>
  );
}

const styles = StyleSheet.create({
  searchContainer: {
    minHeight: masariLayout.inputHeight,
    borderRadius: masariRadii.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  clearBtn: {
    width: 32,
    height: 32,
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: masariRadii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
