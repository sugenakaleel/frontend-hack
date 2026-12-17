import { AntDesign } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { DEFAULT_HIT_SLOP, MIN_ACCESSIBLE_TOUCH_TARGET } from '@/constants/accessibility';
import { LOGIN_BUTTON_METRICS } from '@/features/auth/loginLayoutMetrics';
import { useAppLocale } from '@/hooks/useAppLocale';
import { loginScreenPalette, resolveSansFontFamily } from '@/styles/tokens';

export interface GoogleSignInButtonProps {
  readonly label: string;
  readonly loadingLabel: string;
  readonly loading: boolean;
  readonly disabled?: boolean;
  readonly onPress: () => void;
}

function GoogleWhiteIcon(): React.JSX.Element {
  return (
    <View
      style={styles.iconSlot}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <AntDesign
        name="google"
        size={LOGIN_BUTTON_METRICS.iconSizeDp}
        color={loginScreenPalette.buttonText}
      />
    </View>
  );
}

export function GoogleSignInButton({
  label,
  loadingLabel,
  loading,
  disabled = false,
  onPress,
}: GoogleSignInButtonProps): React.JSX.Element {
  const locale = useAppLocale();
  const isArabic = locale.language === 'ar';
  const isDisabled = loading || disabled;
  const activeText = loading ? loadingLabel : label;
  const fontFamily = resolveSansFontFamily('600', isArabic);

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      hitSlop={DEFAULT_HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={activeText}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor:
            pressed && !isDisabled
              ? loginScreenPalette.primaryGreenPressed
              : loginScreenPalette.primaryGreen,
          flexDirection: locale.rowDirection,
        },
        pressed && !isDisabled ? styles.pressed : null,
        isDisabled ? styles.disabled : null,
      ]}>
      {loading ? (
        <View style={styles.iconSlot}>
          <ActivityIndicator size="small" color={loginScreenPalette.buttonText} />
        </View>
      ) : (
        <GoogleWhiteIcon />
      )}
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
        style={[
          styles.label,
          {
            color: loginScreenPalette.buttonText,
            writingDirection: locale.direction,
          },
          isArabic ? { fontWeight: '600' } : { fontFamily },
        ]}>
        {activeText}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    minHeight: Math.max(LOGIN_BUTTON_METRICS.minHeightDp, MIN_ACCESSIBLE_TOUCH_TARGET),
    borderRadius: LOGIN_BUTTON_METRICS.borderRadiusDp,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    shadowColor: '#17251C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 1,
  },
  pressed: {
    transform: [{ scale: 0.994 }],
  },
  disabled: {
    opacity: 0.72,
  },
  iconSlot: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.1,
    includeFontPadding: false,
  },
});
