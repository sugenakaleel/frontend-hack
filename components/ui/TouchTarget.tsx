import React from 'react';
import {
  Pressable,
  StyleSheet,
  type AccessibilityRole,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  DEFAULT_HIT_SLOP,
  MIN_ACCESSIBLE_TOUCH_TARGET,
} from '@/constants/accessibility';

export interface TouchTargetProps extends Omit<PressableProps, 'style'> {
  readonly accessibilityLabel: string;
  readonly accessibilityRole?: AccessibilityRole;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: React.ReactNode;
}

export function TouchTarget({
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  disabled,
  style,
  children,
  ...rest
}: TouchTargetProps): React.JSX.Element {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={{
        ...accessibilityState,
        disabled: Boolean(disabled),
      }}
      disabled={disabled}
      android_ripple={{ color: 'rgba(75, 135, 99, 0.18)', foreground: true }}
      hitSlop={DEFAULT_HIT_SLOP}
      style={({ pressed }) => [
        styles.target,
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.disabled : null,
        style,
      ]}
      {...rest}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: {
    minWidth: MIN_ACCESSIBLE_TOUCH_TARGET,
    minHeight: MIN_ACCESSIBLE_TOUCH_TARGET,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.45,
  },
});
