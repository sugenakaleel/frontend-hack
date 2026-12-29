import type { ColorTokens, RadiusTokens, ResolvedColorScheme, SpacingTokens, ThemeTokens, TypographyScaleToken, TypographyTokens } from '@/types/theme';

export const spacingTokens: SpacingTokens = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32, xxl: 48 };
export const radiusTokens: RadiusTokens = { sm: 4, md: 6, lg: 10, pill: 999 };
export const typographyTokens: TypographyTokens = {
  caption: { fontSize: 12, lineHeight: 18, fontWeight: '400' },
  bodySmall: { fontSize: 14, lineHeight: 22, fontWeight: '400' },
  body: { fontSize: 15, lineHeight: 24, fontWeight: '400' },
  subtitle: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  title: { fontSize: 26, lineHeight: 34, fontWeight: '600' },
  heading: { fontSize: 34, lineHeight: 42, fontWeight: '700' },
};
export const masariColors = {
  primary: '#12695f', primaryDeep: '#0d554c', primarySecondary: '#3b746c',
  softSage: '#e5f1ee', violet: '#466b87', softLavender: '#edf2f7', blushPink: '#f7f0e8',
  background: '#f3f6f8', surface: '#ffffff', surfaceSubtle: '#eef3f5',
  textPrimary: '#163438', textSecondary: '#52666c', border: '#dce5e7', borderStrong: '#b8ccca',
  success: '#256449', successBg: '#edf6f0', warning: '#885d1c', warningBg: '#fbf5e9', warningBorder: '#e9d9b7',
  error: '#963b35', errorBg: '#fff3f0', errorBorder: '#e8c7bf', cameraBg: '#12292c', cameraSurface: '#1c383c', white: '#ffffff',
} as const;
export const masariRadii = { sm: 4, md: 6, lg: 8, xl: 10, pill: 999 } as const;
export const masariLayout = { screenPaddingX: 32, sectionGap: 28, cardPadding: 24, buttonHeight: 44, buttonHeightCompact: 40, inputHeight: 44, headerHeight: 80, bottomNavHeight: 0 } as const;
export const masariShadows = {
  card: { shadowColor: '#163438', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0, shadowRadius: 0, elevation: 0 },
  elevated: { shadowColor: '#163438', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 16, elevation: 0 },
} as const;
export const loginScreenPalette = {
  background: masariColors.background, surface: masariColors.surface, primaryGreen: masariColors.primary,
  primaryGreenPressed: masariColors.primaryDeep, textPrimary: masariColors.textPrimary, textSecondary: masariColors.textSecondary,
  buttonText: masariColors.white, borderSubtle: masariColors.border, dangerBg: masariColors.errorBg,
  dangerBorder: masariColors.errorBorder, dangerText: masariColors.error,
} as const;
export function resolveSansFontFamily(_weight: TypographyScaleToken['fontWeight'], isArabic = false): string {
  return isArabic ? 'Tahoma, Segoe UI, sans-serif' : 'Segoe UI, system-ui, sans-serif';
}
export const lightColorTokens: ColorTokens = {
  background: masariColors.background, surface: masariColors.surface, surfaceMuted: masariColors.surfaceSubtle,
  textPrimary: masariColors.textPrimary, textSecondary: masariColors.textSecondary, border: masariColors.border,
  accent: masariColors.primary, accentSoft: masariColors.softSage, accentForeground: masariColors.white,
  statusSuccess: masariColors.success, statusWarning: masariColors.warning, statusDanger: masariColors.error, statusDangerBg: masariColors.errorBg,
};
export const darkColorTokens: ColorTokens = {
  ...lightColorTokens, background: '#12292c', surface: '#1c383c', surfaceMuted: '#274448',
  textPrimary: '#f1f7f7', textSecondary: '#b8cccc', border: '#446064', accent: '#8bcbbb', accentSoft: '#274e45', accentForeground: '#12292c',
};
export function getThemeTokens(scheme: ResolvedColorScheme): ThemeTokens {
  return { scheme, colors: scheme === 'dark' ? darkColorTokens : lightColorTokens, spacing: spacingTokens, typography: typographyTokens, radii: radiusTokens };
}
