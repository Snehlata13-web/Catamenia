import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { colors, winterTheme } from '@/lib/theme';

// Fixed layout so flakes do not jump between renders: x as a share of the width, size in px, fall time in ms.
const FLAKES = [
  { x: 0.06, size: 7, duration: 14000, delay: 0, drift: 18 },
  { x: 0.18, size: 5, duration: 18000, delay: 4000, drift: -12 },
  { x: 0.3, size: 8, duration: 16000, delay: 9000, drift: 22 },
  { x: 0.42, size: 6, duration: 20000, delay: 2000, drift: -16 },
  { x: 0.55, size: 5, duration: 15000, delay: 11000, drift: 14 },
  { x: 0.66, size: 7, duration: 19000, delay: 6000, drift: -20 },
  { x: 0.78, size: 6, duration: 17000, delay: 1000, drift: 16 },
  { x: 0.9, size: 8, duration: 21000, delay: 8000, drift: -14 },
  { x: 0.12, size: 6, duration: 22000, delay: 13000, drift: 12 },
  { x: 0.72, size: 5, duration: 16000, delay: 15000, drift: -10 },
];

function Flake({ x, size, duration, delay, drift, width, height }: (typeof FLAKES)[number] & { width: number; height: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1)));
  }, [progress, delay, duration]);
  const animated = useAnimatedStyle(() => ({
    opacity: progress.get() === 0 ? 0 : 0.9 - progress.get() * 0.5,
    transform: [{ translateY: -20 + progress.get() * (height + 40) }, { translateX: Math.sin(progress.get() * Math.PI * 4) * drift }],
  }));
  return <Animated.View style={[styles.flake, { left: x * width, width: size, height: size, borderRadius: size / 2 }, animated]} />;
}

/** A few slow, soft snowflakes drifting down behind the content in winter mode. */
export function Snowfall() {
  const { width, height } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {FLAKES.map((flake, index) => <Flake key={index} {...flake} width={width} height={height} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  flake: { position: 'absolute', top: 0, backgroundColor: winterTheme.flake, borderWidth: 1, borderColor: colors.white },
});
