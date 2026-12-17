import { DevSettings, I18nManager } from 'react-native';

import {
  computeAppLocaleMetadata,
  computeRtlSyncPlan,
  type RtlSyncResult,
} from '@/lib/rtlCore';
import { MasariLiveAudio } from '../modules/masari-live-audio';
import type { AppLanguage, AppLocaleMetadata } from '@/types/i18n';

export type { RtlSyncResult };

let reloadInFlight = false;

export function getAppLocaleMetadata(language: AppLanguage): AppLocaleMetadata {
  return computeAppLocaleMetadata(
    language,
    I18nManager.isRTL,
    I18nManager.doLeftAndRightSwapInRTL ?? true,
  );
}

/**
 * Authoritative React Native I18nManager direction synchronizer for English (LTR) and Arabic (RTL).
 */
export function syncNativeRtlPreference(language: AppLanguage): RtlSyncResult {
  I18nManager.allowRTL(true);
  I18nManager.swapLeftAndRightInRTL(true);
  const plan = computeRtlSyncPlan(language, I18nManager.isRTL);
  if (plan.reloadRequiredForNativeFlip) {
    I18nManager.forceRTL(plan.targetIsRTL);
  }
  return plan;
}

/**
 * Applies `I18nManager` RTL/LTR flags and performs a controlled native reload whenever
 * the native Yoga direction differs from the target language direction, preserving
 * SecureStore authentication and saved profile progress.
 */
export async function applyDirectionAndReloadIfNeeded(
  language: AppLanguage,
): Promise<RtlSyncResult> {
  const plan = syncNativeRtlPreference(language);
  if (!plan.reloadRequiredForNativeFlip || reloadInFlight) {
    return plan;
  }
  reloadInFlight = true;
  try {
    const handledNatively = await MasariLiveAudio.applyRtlAndReloadAsync(
      plan.targetIsRTL,
    );
    if (!handledNatively && typeof DevSettings?.reload === 'function') {
      DevSettings.reload();
    }
  } catch {
    reloadInFlight = false;
  }
  return plan;
}
