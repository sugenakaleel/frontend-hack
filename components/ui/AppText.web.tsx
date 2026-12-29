import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppTextProps } from './AppText';
export type { AppTextProps } from './AppText';

export function AppText({ variant = 'body', weight, muted = false, style, children, ...rest }: AppTextProps): React.JSX.Element {
  const theme = useAppTheme();
  const locale = useAppLocale();
  const scale = theme.typography[variant];
  const flattened = StyleSheet.flatten(style);
  return <Text {...rest} style={[
    { color: muted ? theme.colors.textSecondary : theme.colors.textPrimary, fontSize: scale.fontSize, lineHeight: scale.lineHeight, writingDirection: locale.direction },
    style,
    { fontFamily: locale.isRTL ? 'Tahoma, Segoe UI, sans-serif' : 'Segoe UI, system-ui, sans-serif', fontWeight: weight ?? flattened?.fontWeight ?? scale.fontWeight },
  ]}>{children}</Text>;
}
