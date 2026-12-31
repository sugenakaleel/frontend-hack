import React from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';

import MascotLogoSource from '@/assets/Mascot_logo_isolated_on_background_ba9d9731.png';
import { computeLoginMascotSize } from '@/features/auth/loginLayoutMetrics';

export interface MasariBrandArtworkProps {
  readonly compact?: boolean;
  readonly accessibilityLabel?: string;
}

/**
 * Renders the official isolated Masari falcon explorer mascot + wordmark logo
 * as a restrained, proportional brand mark (136-176dp canvas -> ~99-128dp visible width)
 * so it supports rather than dominates the login hierarchy.
 */
export function MasariBrandArtwork({
  compact = false,
  accessibilityLabel = 'TawteenPro logo',
}: MasariBrandArtworkProps): React.JSX.Element {
  const { width, height } = useWindowDimensions();
  const targetSize = computeLoginMascotSize({ width, height, compact });

  return (
    <View style={styles.wrapper}>
      <Image
        source={MascotLogoSource}
        resizeMode="contain"
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={{ width: targetSize, height: targetSize }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
