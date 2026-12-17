import React from 'react';
import {
  StyleSheet,
  Text,
  type StyleProp,
  type TextProps,
  type TextStyle,
} from 'react-native';

import { useAppLocale } from '@/hooks/useAppLocale';
import { useAppTheme } from '@/hooks/useAppTheme';
import { resolveSansFontFamily } from '@/styles/tokens';
import type { TypographyScaleToken, TypographyTokens } from '@/types/theme';

export interface AppTextProps extends TextProps {
  readonly variant?: keyof TypographyTokens;
  readonly weight?: TypographyScaleToken['fontWeight'];
  readonly muted?: boolean;
  readonly style?: StyleProp<TextStyle>;
}

function normalizeWeight(
  rawWeight: TextStyle['fontWeight'] | undefined,
  fallback: TypographyScaleToken['fontWeight'],
): TypographyScaleToken['fontWeight'] {
  if (rawWeight === '700' || rawWeight === 'bold') {
    return '700';
  }
  if (rawWeight === '600') {
    return '600';
  }
  if (rawWeight === '500') {
    return '500';
  }
  if (rawWeight === '400' || rawWeight === 'normal') {
    return '400';
  }
  return fallback;
}

export function AppText({
  variant = 'body',
  weight,
  muted = false,
  style,
  children,
  ...rest
}: AppTextProps): React.JSX.Element {
  const theme = useAppTheme();
  const locale = useAppLocale();
  const scale = theme.typography[variant];
  const isArabic = locale.language === 'ar';
  const flattened = StyleSheet.flatten(style);
  const effectiveWeight =
    weight ?? normalizeWeight(flattened?.fontWeight, scale.fontWeight);
  const fontFamily = resolveSansFontFamily(effectiveWeight, isArabic);

  return (
    <Text
      style={[
        {
          color: muted ? theme.colors.textSecondary : theme.colors.textPrimary,
          fontSize: scale.fontSize,
          lineHeight: scale.lineHeight,
          writingDirection: locale.direction,
        },
        style,
        isArabic
          ? { fontWeight: effectiveWeight }
          : { fontFamily, fontWeight: undefined },
      ]}
      {...rest}>
      {children}
    </Text>
  );
}
