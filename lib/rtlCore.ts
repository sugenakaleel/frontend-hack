import type {
  AppLanguage,
  AppLocaleMetadata,
  FlexRowDirection,
} from '../types/i18n.ts';

export interface RtlSyncResult {
  readonly targetIsRTL: boolean;
  readonly currentNativeIsRTL: boolean;
  readonly reloadRequiredForNativeFlip: boolean;
}

/**
 * Computes the Yoga row direction accounting for React Native's native `I18nManager.isRTL` state.
 * - When `nativeIsRTL === targetIsRTL` (normal post-reload state), Yoga natively lays out `'row'`
 *   right-to-left in Arabic and left-to-right in English, so `'row'` MUST be used (never `'row-reverse'`,
 *   which would double-reverse Arabic back to LTR!).
 * - When `nativeIsRTL !== targetIsRTL` (pre-reload transitional frame or unit tests), `'row-reverse'`
 *   compensates so visual layout still matches `targetIsRTL`.
 */
export function resolveRowDirection(
  targetIsRTL: boolean,
  nativeIsRTL: boolean,
): FlexRowDirection {
  return targetIsRTL !== nativeIsRTL ? 'row-reverse' : 'row';
}

/**
 * Computes start/end horizontal text alignment accounting for `I18nManager.doLeftAndRightSwapInRTL`.
 * When native `swapLeftAndRightInRTL` is active (`true`), React Native swaps `'left'` <-> `'right'`
 * whenever `nativeIsRTL === true`.
 */
export function resolveDirectionalTextAlign(
  targetIsRTL: boolean,
  nativeIsRTL: boolean,
  doLeftAndRightSwap = true,
): { readonly start: 'left' | 'right'; readonly end: 'left' | 'right' } {
  if (doLeftAndRightSwap) {
    const mismatch = targetIsRTL !== nativeIsRTL;
    return {
      start: mismatch ? 'right' : 'left',
      end: mismatch ? 'left' : 'right',
    };
  }
  return {
    start: targetIsRTL ? 'right' : 'left',
    end: targetIsRTL ? 'left' : 'right',
  };
}

export function computeRtlSyncPlan(
  language: AppLanguage,
  currentNativeIsRTL: boolean,
): RtlSyncResult {
  const targetIsRTL = language === 'ar';
  return {
    targetIsRTL,
    currentNativeIsRTL,
    reloadRequiredForNativeFlip: currentNativeIsRTL !== targetIsRTL,
  };
}

export function computeAppLocaleMetadata(
  language: AppLanguage,
  currentNativeIsRTL: boolean,
  doLeftAndRightSwap = true,
): AppLocaleMetadata {
  const isRTL = language === 'ar';
  const align = resolveDirectionalTextAlign(
    isRTL,
    currentNativeIsRTL,
    doLeftAndRightSwap,
  );
  return {
    language,
    localeTag: isRTL ? 'ar-AE' : 'en-AE',
    direction: isRTL ? 'rtl' : 'ltr',
    isRTL,
    rowDirection: resolveRowDirection(isRTL, currentNativeIsRTL),
    textAlignStart: align.start,
    textAlignEnd: align.end,
  };
}
