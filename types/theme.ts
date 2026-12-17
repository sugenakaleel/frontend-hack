export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedColorScheme = 'light' | 'dark';

export interface ColorTokens {
  readonly background: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly border: string;
  readonly accent: string;
  readonly accentSoft: string;
  readonly accentForeground: string;
  readonly statusSuccess: string;
  readonly statusWarning: string;
  readonly statusDanger: string;
  readonly statusDangerBg: string;
}

export interface SpacingTokens {
  readonly xxs: number;
  readonly xs: number;
  readonly sm: number;
  readonly md: number;
  readonly lg: number;
  readonly xl: number;
  readonly xxl: number;
}

export interface TypographyScaleToken {
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: '400' | '500' | '600' | '700';
}

export interface TypographyTokens {
  readonly caption: TypographyScaleToken;
  readonly bodySmall: TypographyScaleToken;
  readonly body: TypographyScaleToken;
  readonly subtitle: TypographyScaleToken;
  readonly title: TypographyScaleToken;
  readonly heading: TypographyScaleToken;
}

export interface RadiusTokens {
  readonly sm: number;
  readonly md: number;
  readonly lg: number;
  readonly pill: number;
}

export interface ThemeTokens {
  readonly scheme: ResolvedColorScheme;
  readonly colors: ColorTokens;
  readonly spacing: SpacingTokens;
  readonly typography: TypographyTokens;
  readonly radii: RadiusTokens;
}
