import type {
  ColorTokens,
  RadiusTokens,
  ResolvedColorScheme,
  SpacingTokens,
  ThemeTokens,
  TypographyScaleToken,
  TypographyTokens,
} from '@/types/theme';

export const spacingTokens: SpacingTokens = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radiusTokens: RadiusTokens = {
  sm: 6,
  md: 12,
  lg: 18,
  pill: 999,
};

export const typographyTokens: TypographyTokens = {
  caption: { fontSize: 12, lineHeight: 18, fontWeight: '400' },
  bodySmall: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  subtitle: { fontSize: 18, lineHeight: 26, fontWeight: '600' },
  title: { fontSize: 22, lineHeight: 30, fontWeight: '600' },
  heading: { fontSize: 28, lineHeight: 36, fontWeight: '700' },
};

/**
 * Centralized Masari Design System tokens — authoritative visual language across
 * all screens, modals, navigation bars, cards, forms, and the custom camera experience.
 */
export const masariColors = {
  primary: '#12635F',
  primaryDeep: '#104B49',
  primarySecondary: '#316E69',
  softSage: '#E1F1EC',
  violet: '#7656B5',
  softLavender: '#F0EAFE',
  blushPink: '#FCEBF2',
  background: '#F8F8F4',
  surface: '#FFFFFF',
  surfaceSubtle: '#EFF3F0',
  textPrimary: '#172D2B',
  textSecondary: '#506561',
  border: '#D9E3DE',
  borderStrong: '#BCCDC6',
  success: '#1E6F38',
  successBg: '#EAF6EE',
  warning: '#B45309',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  error: '#B91C1C',
  errorBg: '#FEF2F2',
  errorBorder: '#F3C6C6',
  cameraBg: '#0E1A13',
  cameraSurface: '#16281E',
  white: '#FFFFFF',
} as const;

export const masariRadii = {
  sm: 8,
  md: 12,
  lg: 20,
  xl: 26,
  pill: 999,
} as const;

export const masariLayout = {
  screenPaddingX: 20,
  sectionGap: 24,
  cardPadding: 20,
  buttonHeight: 48,
  buttonHeightCompact: 42,
  inputHeight: 48,
  headerHeight: 60,
  bottomNavHeight: 64,
} as const;

export const masariShadows = {
  card: {
    shadowColor: '#104B49',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#104B49',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
} as const;

/**
 * Dedicated light, contemporary career-tech palette for the unauthenticated
 * Masari login experience (preserved for existing automated checks).
 */
export const loginScreenPalette = {
  background: masariColors.background,
  surface: masariColors.surface,
  primaryGreen: masariColors.primary,
  primaryGreenPressed: masariColors.primaryDeep,
  textPrimary: masariColors.textPrimary,
  textSecondary: masariColors.textSecondary,
  buttonText: masariColors.white,
  borderSubtle: masariColors.border,
  dangerBg: '#FEF2F2',
  dangerBorder: '#F3C6C6',
  dangerText: '#B91C1C',
} as const;

/**
 * Resolves the bundled modern geometric sans-serif typeface (`Inter`) for Latin UI
 * so OEM theme engines (e.g., Xiaomi MIUI custom Roboto replacements) never substitute
 * decorative fonts, while preserving native Arabic OpenType shaping for `ar`.
 */
export function resolveSansFontFamily(
  fontWeight: TypographyScaleToken['fontWeight'],
  isArabic = false,
): string | undefined {
  if (isArabic) {
    return undefined;
  }
  switch (fontWeight) {
    case '700':
      return 'Inter_700Bold';
    case '600':
      return 'Inter_600SemiBold';
    case '500':
      return 'Inter_500Medium';
    case '400':
    default:
      return 'Inter_400Regular';
  }
}

export const lightColorTokens: ColorTokens = {
  background: masariColors.background,
  surface: masariColors.surface,
  surfaceMuted: masariColors.surfaceSubtle,
  textPrimary: masariColors.textPrimary,
  textSecondary: masariColors.textSecondary,
  border: masariColors.border,
  accent: masariColors.primary,
  accentSoft: masariColors.softSage,
  accentForeground: '#FFFFFF',
  statusSuccess: '#1E6F38',
  statusWarning: '#B45309',
  statusDanger: '#B91C1C',
  statusDangerBg: '#FEF2F2',
};

export const darkColorTokens: ColorTokens = {
  background: '#0D1710',
  surface: '#15241A',
  surfaceMuted: '#1E3325',
  textPrimary: '#F0F9F2',
  textSecondary: '#A8C2AF',
  border: '#2D4836',
  accent: '#5CC47A',
  accentSoft: '#7FD16B',
  accentForeground: '#081C0E',
  statusSuccess: '#4ADE80',
  statusWarning: '#F59E0B',
  statusDanger: '#F87171',
  statusDangerBg: '#2C1517',
};

export function getThemeTokens(scheme: ResolvedColorScheme): ThemeTokens {
  return {
    scheme,
    colors: scheme === 'dark' ? darkColorTokens : lightColorTokens,
    spacing: spacingTokens,
    typography: typographyTokens,
    radii: radiusTokens,
  };
}
