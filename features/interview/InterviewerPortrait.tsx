import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';

const ink = '#273740', hair = '#34434B', skin = '#CF916C', shade = '#AF6E54', jacket = '#215C63';

function useReducedMotion() {
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let acceptInitial = true;
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      acceptInitial = false; setReduce(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (acceptInitial) setReduce(value); }).catch(() => {});
    return () => { acceptInitial = false; sub.remove(); };
  }, []);
  return reduce;
}

export default function InterviewerPortrait({ live, speaking, label }: { live: boolean; speaking: boolean; label: string }) {
  const { width, height } = useWindowDimensions();
  const size = Math.max(1, Math.min(376, width - 40, Math.max(164, height * 0.42)));
  const unit = size / 256;
  const reduced = useReducedMotion();
  const [eyes] = useState(() => new Animated.Value(1));
  const [mouth] = useState(() => new Animated.Value(0.22));
  useEffect(() => {
    if (!live || reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(3400), Animated.timing(eyes, { toValue: 0.08, duration: 85, useNativeDriver: true, isInteraction: false }),
      Animated.timing(eyes, { toValue: 1, duration: 105, useNativeDriver: true, isInteraction: false }),
    ]));
    loop.start(); return () => { loop.stop(); eyes.setValue(1); };
  }, [eyes, live, reduced]);
  useEffect(() => {
    if (!speaking || reduced) return;
    const loop = Animated.loop(Animated.sequence([1, 0.4, 0.78, 0.22].map((toValue, i) => Animated.timing(mouth, {
      toValue, duration: i % 2 ? 110 : 165, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false,
    }))));
    loop.start(); return () => { loop.stop(); mouth.setValue(0.22); };
  }, [mouth, reduced, speaking]);

  // Original shape illustration, drawn in a 256 × 256 coordinate space.
  const box = (x: number, y: number, w: number, h: number, color: string, r = 0): ViewStyle => ({
    position: 'absolute', left: x * unit, top: y * unit, width: w * unit, height: h * unit,
    backgroundColor: color, borderRadius: r * unit,
  });
  const shape = (x: number, y: number, w: number, h: number, color: string, r: number, angle = 0) =>
    <View style={[box(x, y, w, h, color, r), angle !== 0 && { transform: [{ rotate: `${angle}deg` }] }]} />;
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.canvas, { width: size, height: size }]}>
    {shape(9, 10, 238, 238, '#D8EEE3', 119)}
    {shape(18, 183, 220, 158, jacket, 83)}
    {shape(87, 187, 82, 97, '#F8EEDB', 35)}
    {shape(108, 151, 40, 52, shade, 18)}
    {shape(74, 29, 110, 128, ink, 52)}
    {shape(71, 107, 21, 32, skin, 11)}{shape(165, 107, 21, 32, skin, 11)}
    {shape(83, 52, 91, 119, skin, 45)}
    {shape(78, 39, 72, 36, hair, 20, -20)}{shape(136, 42, 44, 33, hair, 19, 30)}
    {shape(90, 41, 50, 5, '#56656A', 3, -19)}
    {shape(95, 94, 23, 4, ink, 2, -6)}{shape(139, 94, 23, 4, ink, 2, 6)}
    {[96, 140].map(x => <Animated.View key={x} style={[box(x, 105, 21, 10, '#FFF8EC', 6), { transform: [{ scaleY: eyes }] }]}>
      <View style={box(7, 0, 8, 10, ink, 5)} /><View style={box(9, 1, 3, 3, '#FFFFFF', 2)} />
    </Animated.View>)}
    {shape(125, 113, 7, 17, shade, 4, 7)}
    <Animated.View style={[box(116, 138, 25, 11, '#753F3A', 7), { transform: [{ scaleY: mouth }] }]} />
    {shape(84, 181, 22, 80, '#31747A', 5, -27)}{shape(149, 181, 22, 80, '#31747A', 5, 27)}
    {shape(172, 222, 20, 3, '#C0DBD4', 2, -7)}
  </View>;
}
const styles = StyleSheet.create({ canvas: { alignSelf: 'center', direction: 'ltr', overflow: 'hidden', borderRadius: 28, backgroundColor: '#EDF6EF' } });
