import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { TouchTarget } from '@/components/ui/TouchTarget';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { masariColors, masariLayout, masariRadii } from '@/styles/tokens';

export interface MasariButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly icon?: keyof typeof Ionicons.glyphMap;
  readonly loading?: boolean;
  readonly disabled?: boolean;
  readonly compact?: boolean;
  readonly destructive?: boolean;
  readonly accessibilityLabel?: string;
  readonly style?: StyleProp<ViewStyle>;
}

export function PrimaryButton({
  label,
  onPress,
  icon,
  loading = false,
  disabled = false,
  compact = false,
  destructive = false,
  accessibilityLabel,
  style,
}: MasariButtonProps): React.JSX.Element {
  const locale = useAppLocale();
  const theme = useAppTheme();
  const isDisabled = disabled || loading;
  const foreground = destructive
    ? masariColors.white
    : theme.colors.accentForeground;

  return (
    <TouchTarget
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.base,
        compact ? styles.compact : styles.regular,
        destructive ? styles.primaryDestructive : styles.primaryBg,
        {
          backgroundColor: destructive
            ? theme.colors.statusDanger
            : theme.colors.accent,
        },
        { flexDirection: locale.rowDirection },
        isDisabled ? styles.disabled : null,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={foreground} />
      ) : (
        <>
          {icon ? (
            <Ionicons name={icon} size={compact ? 16 : 18} color={foreground} />
          ) : null}
          <AppText
            variant={compact ? 'bodySmall' : 'body'}
            weight="600"
            style={[styles.primaryLabel, { color: foreground }]}>
            {label}
          </AppText>
        </>
      )}
    </TouchTarget>
  );
}

export function SecondaryButton({
  label,
  onPress,
  icon,
  loading = false,
  disabled = false,
  compact = false,
  destructive = false,
  accessibilityLabel,
  style,
}: MasariButtonProps): React.JSX.Element {
  const locale = useAppLocale();
  const theme = useAppTheme();
  const isDisabled = disabled || loading;
  const fgColor = destructive
    ? theme.colors.statusDanger
    : theme.colors.accent;

  return (
    <TouchTarget
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.base,
        compact ? styles.compact : styles.regular,
        destructive ? styles.secondaryDestructive : styles.secondaryBg,
        {
          backgroundColor: destructive
            ? theme.colors.statusDangerBg
            : theme.colors.surface,
          borderColor: destructive
            ? theme.colors.statusDanger
            : theme.colors.border,
        },
        { flexDirection: locale.rowDirection },
        isDisabled ? styles.disabled : null,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={fgColor} />
      ) : (
        <>
          {icon ? (
            <Ionicons name={icon} size={compact ? 16 : 18} color={fgColor} />
          ) : null}
          <AppText
            variant={compact ? 'bodySmall' : 'body'}
            weight="600"
            style={{ color: fgColor, flexShrink: 1, textAlign: 'center' }}>
            {label}
          </AppText>
        </>
      )}
    </TouchTarget>
  );
}

export interface IconButtonProps {
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
  readonly size?: number;
  readonly iconColor?: string;
  readonly variant?: 'surface' | 'subtle' | 'dark';
  readonly badgeDot?: boolean;
  readonly style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  disabled = false,
  size = 20,
  iconColor,
  variant = 'surface',
  badgeDot = false,
  style,
}: IconButtonProps): React.JSX.Element {
  const theme = useAppTheme();
  const resolvedColor =
    iconColor ??
    (variant === 'dark' ? masariColors.white : theme.colors.textPrimary);

  return (
    <TouchTarget
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.iconBtn,
        variant === 'dark'
          ? styles.iconBtnDark
          : variant === 'subtle'
            ? styles.iconBtnSubtle
            : styles.iconBtnSurface,
        {
          backgroundColor:
            variant === 'dark'
              ? 'rgba(255, 255, 255, 0.14)'
              : variant === 'subtle'
                ? theme.colors.surfaceMuted
                : theme.colors.surface,
          borderColor: theme.colors.border,
        },
        disabled ? styles.disabled : null,
        style,
      ]}>
      <Ionicons name={icon} size={size} color={resolvedColor} />
      {badgeDot ? <View pointerEvents="none" style={styles.dotBadge} /> : null}
    </TouchTarget>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: masariRadii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  regular: {
    minHeight: masariLayout.buttonHeight,
  },
  compact: {
    minHeight: masariLayout.buttonHeightCompact,
    paddingHorizontal: 14,
  },
  primaryBg: {
    backgroundColor: masariColors.primary,
  },
  primaryDestructive: {
    backgroundColor: masariColors.error,
  },
  primaryLabel: {
    color: masariColors.white,
    flexShrink: 1,
    textAlign: 'center',
  },
  secondaryBg: {
    backgroundColor: masariColors.surface,
    borderWidth: 1,
    borderColor: masariColors.borderStrong,
  },
  secondaryDestructive: {
    backgroundColor: masariColors.errorBg,
    borderWidth: 1,
    borderColor: masariColors.errorBorder,
  },
  disabled: {
    opacity: 0.55,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnSurface: {
    backgroundColor: masariColors.background,
    borderWidth: 1,
    borderColor: masariColors.border,
  },
  iconBtnSubtle: {
    backgroundColor: masariColors.softSage,
  },
  iconBtnDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  dotBadge: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    minWidth: 8,
    minHeight: 8,
    borderRadius: 4,
    backgroundColor: masariColors.error,
  },
});
