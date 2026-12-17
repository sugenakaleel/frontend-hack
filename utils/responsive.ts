import { PixelRatio } from 'react-native';

export const BREAKPOINTS = {
  compactPhone: 360,
  standardPhone: 390,
  tablet: 768,
} as const;

export function isTabletViewport(width: number): boolean {
  return width >= BREAKPOINTS.tablet;
}

export function getResponsiveHorizontalPadding(width: number): number {
  if (width >= BREAKPOINTS.tablet) {
    return 32;
  }
  if (width < BREAKPOINTS.compactPhone) {
    return 16;
  }
  return 20;
}

export function clampScaledFont(size: number, maxScale = 1.35): number {
  const fontScale = Math.min(PixelRatio.getFontScale(), maxScale);
  return Math.round(PixelRatio.roundToNearestPixel(size * fontScale));
}
