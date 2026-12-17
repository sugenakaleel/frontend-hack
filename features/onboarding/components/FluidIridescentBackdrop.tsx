import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Pastel blue/pink iridescent fluid digital-art backdrop.
 * Uses multi-stop LinearGradient layers (pastel sky-blue, soft rose-pink,
 * pearlescent lavender, and warm pearl) with delicate glossy specular highlights
 * to create a calm, modern, zero-jank live voice call canvas.
 */
export function FluidIridescentBackdrop(): React.JSX.Element {
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}>
      {/* Silky full-screen pearl-blue to blush-pink iridescent base canvas */}
      <LinearGradient
        colors={['#EAF4FF', '#F6F2FF', '#FDF1F8', '#EEF7FF'] as const}
        locations={[0, 0.36, 0.72, 1] as const}
        start={{ x: 0.04, y: 0 }}
        end={{ x: 0.96, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Upper-left sweeping pastel sky-blue to periwinkle fluid wave */}
      <View style={styles.skyFluidWaveWrap}>
        <LinearGradient
          colors={
            [
              'rgba(162, 214, 255, 0.72)',
              'rgba(199, 215, 255, 0.42)',
              'rgba(255, 255, 255, 0.08)',
            ] as const
          }
          start={{ x: 0.1, y: 0.05 }}
          end={{ x: 0.9, y: 0.95 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={
            [
              'rgba(255, 255, 255, 0.78)',
              'rgba(255, 255, 255, 0.04)',
            ] as const
          }
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={styles.glossSheenLeft}
        />
      </View>

      {/* Upper-right flowing rose-pink to soft lilac iridescent ribbon */}
      <View style={styles.roseFluidWaveWrap}>
        <LinearGradient
          colors={
            [
              'rgba(251, 198, 232, 0.68)',
              'rgba(231, 208, 255, 0.44)',
              'rgba(255, 255, 255, 0.08)',
            ] as const
          }
          start={{ x: 0.85, y: 0.08 }}
          end={{ x: 0.15, y: 0.92 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={
            [
              'rgba(255, 255, 255, 0.74)',
              'rgba(255, 255, 255, 0.04)',
            ] as const
          }
          start={{ x: 0.8, y: 0 }}
          end={{ x: 0.2, y: 1 }}
          style={styles.glossSheenRight}
        />
      </View>

      {/* Center pearlescent blue-pink halo behind the voice presence orb */}
      <View style={styles.centerIridescentVeil}>
        <LinearGradient
          colors={
            [
              'rgba(196, 229, 255, 0.46)',
              'rgba(252, 220, 242, 0.44)',
              'rgba(234, 226, 255, 0.30)',
            ] as const
          }
          start={{ x: 0, y: 0.2 }}
          end={{ x: 1, y: 0.8 }}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Lower flowing pastel blue-pink ambient reflection */}
      <View style={styles.bottomFluidReflection}>
        <LinearGradient
          colors={
            [
              'rgba(186, 222, 255, 0.52)',
              'rgba(247, 208, 238, 0.46)',
              'rgba(255, 255, 255, 0.14)',
            ] as const
          }
          start={{ x: 0.12, y: 0.85 }}
          end={{ x: 0.88, y: 0.15 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skyFluidWaveWrap: {
    position: 'absolute',
    top: -96,
    left: -82,
    width: 332,
    height: 296,
    borderRadius: 166,
    overflow: 'hidden',
    transform: [{ rotate: '-14deg' }],
  },
  roseFluidWaveWrap: {
    position: 'absolute',
    top: -28,
    right: -94,
    width: 318,
    height: 304,
    borderRadius: 159,
    overflow: 'hidden',
    transform: [{ rotate: '16deg' }],
  },
  glossSheenLeft: {
    position: 'absolute',
    top: 44,
    left: 56,
    width: 146,
    height: 64,
    borderRadius: 48,
    transform: [{ rotate: '-18deg' }],
  },
  glossSheenRight: {
    position: 'absolute',
    top: 52,
    right: 64,
    width: 132,
    height: 58,
    borderRadius: 44,
    transform: [{ rotate: '14deg' }],
  },
  centerIridescentVeil: {
    position: 'absolute',
    top: 118,
    alignSelf: 'center',
    width: 288,
    height: 212,
    borderRadius: 132,
    overflow: 'hidden',
    transform: [{ rotate: '-8deg' }],
  },
  bottomFluidReflection: {
    position: 'absolute',
    bottom: -104,
    left: -48,
    right: -48,
    height: 248,
    borderRadius: 160,
    overflow: 'hidden',
    transform: [{ rotate: '5deg' }],
  },
});
