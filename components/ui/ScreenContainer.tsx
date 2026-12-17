import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useAppTheme } from '@/hooks/useAppTheme';
import { getResponsiveHorizontalPadding } from '@/utils/responsive';

export interface ScreenContainerProps {
  readonly children: React.ReactNode;
  readonly scrollable?: boolean;
  readonly keyboardAvoiding?: boolean;
  readonly edges?: readonly Edge[];
  readonly backgroundColor?: string;
  readonly contentStyle?: StyleProp<ViewStyle>;
}

export function ScreenContainer({
  children,
  scrollable = false,
  keyboardAvoiding = true,
  edges = ['top', 'bottom', 'left', 'right'],
  backgroundColor,
  contentStyle,
}: ScreenContainerProps): React.JSX.Element {
  const theme = useAppTheme();
  const { width } = useWindowDimensions();
  const horizontalPadding = getResponsiveHorizontalPadding(width);

  const innerContent = scrollable ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: horizontalPadding, paddingVertical: theme.spacing.md },
        contentStyle,
      ]}>
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.flex,
        styles.content,
        { paddingHorizontal: horizontalPadding, paddingVertical: theme.spacing.md },
        contentStyle,
      ]}>
      {children}
    </View>
  );

  return (
    <SafeAreaView
      edges={edges}
      style={[
        styles.flex,
        { backgroundColor: backgroundColor ?? theme.colors.background },
      ]}>
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {innerContent}
        </KeyboardAvoidingView>
      ) : (
        innerContent
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
});
