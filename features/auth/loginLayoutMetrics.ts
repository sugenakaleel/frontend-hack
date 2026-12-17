/**
 * Pure, dependency-free layout and brand-proportion metrics for the Masari
 * native splash screen and unauthenticated login screen.
 *
 * Measured pixel geometry of `assets/Mascot_logo_isolated_on_background_ba9d9731.png`:
 * - Canvas dimensions: 2048 x 2048 px (1:1 RGBA transparent PNG)
 * - Opaque content bounding box (alpha >= 64): (280, 203) -> (1772, 1866) = 1492 x 1663 px
 * - Visible content width ratio: 1492 / 2048 = 0.7285 (~13.7% left, ~13.5% right transparent margin)
 * - Visible content height ratio: 1663 / 2048 = 0.8120 (~9.9% top, ~8.9% bottom transparent margin)
 */

export const MASARI_LOGO_ASSET_METRICS = {
  canvasWidthPx: 2048,
  canvasHeightPx: 2048,
  visibleWidthRatio: 1492 / 2048,
  visibleHeightRatio: 1663 / 2048,
  splashConfiguredWidthDp: 140,
} as const;

export const LOGIN_BUTTON_METRICS = {
  minHeightDp: 54,
  borderRadiusDp: 14,
  iconSizeDp: 19,
} as const;

export interface VisibleLogoDimensionsDp {
  readonly canvasSizeDp: number;
  readonly visibleWidthDp: number;
  readonly visibleHeightDp: number;
}

export function computeVisibleLogoDimensions(canvasSizeDp: number): VisibleLogoDimensionsDp {
  return {
    canvasSizeDp,
    visibleWidthDp: Math.round(canvasSizeDp * MASARI_LOGO_ASSET_METRICS.visibleWidthRatio),
    visibleHeightDp: Math.round(canvasSizeDp * MASARI_LOGO_ASSET_METRICS.visibleHeightRatio),
  };
}

export function computeLoginMascotSize(params: {
  readonly width: number;
  readonly height: number;
  readonly compact?: boolean;
}): number {
  const { width, height, compact = false } = params;

  if (compact) {
    return height < 700 || width < 360 ? 132 : 152;
  }

  if (height < 660 || width < 350) {
    return 136;
  }

  if (height < 740 || width < 375) {
    return 150;
  }

  if (width >= 430 && height >= 840) {
    return 176;
  }

  return 164;
}
