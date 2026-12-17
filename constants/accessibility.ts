import { Platform } from 'react-native';

/** Apple Human Interface Guidelines minimum interactive hit area (44x44 pt). */
export const MIN_TOUCH_TARGET_IOS = 44;

/** Material Design accessibility minimum interactive hit area (48x48 dp). */
export const MIN_TOUCH_TARGET_ANDROID = 48;

export const MIN_ACCESSIBLE_TOUCH_TARGET =
  Platform.OS === 'android' ? MIN_TOUCH_TARGET_ANDROID : MIN_TOUCH_TARGET_IOS;

export const DEFAULT_HIT_SLOP = {
  top: 8,
  bottom: 8,
  left: 8,
  right: 8,
} as const;
