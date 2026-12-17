import { useEffect, useId } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '@/lib/theme';

const BLOB_LAYOUT = [
  { x: -0.25, y: -0.12, size: 1.1, dx: 30, dy: 40, duration: 9000 },
  { x: 0.45, y: 0.08, size: 0.95, dx: -40, dy: 30, duration: 11000 },
  { x: -0.1, y: 0.55, size: 1.0, dx: 35, dy: -30, duration: 13000 },
];

function Blob({ color, index, width, progress }: { color: string; index: number; width: number; progress: SharedValue<number> }) {
  const layout = BLOB_LAYOUT[index];
  const size = width * layout.size;
  // Gradient ids are document-global on web, so each blob needs its own.
  const gradientId = `aura-${useId().replace(/:/g, '')}`;
  const animated = useAnimatedStyle(() => {
    const t = Math.sin((progress.get() + index / 3) * Math.PI * 2);
    return { transform: [{ translateX: t * layout.dx }, { translateY: t * layout.dy }, { scale: 1 + t * 0.06 }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: width * layout.x, top: width * layout.y, width: size, height: size }, animated]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.85} />
            <Stop offset="0.55" stopColor={color} stopOpacity={0.35} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={size} height={size} fill={`url(#${gradientId})`} />
      </Svg>
    </Animated.View>
  );
}

/** Soft, slowly drifting colour blobs: the dreamy backdrop behind every screen. */
export function Aura({ tones, background = colors.background }: { tones: [string, string, string]; background?: string }) {
  const { width } = useWindowDimensions();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withRepeat(withTiming(1, { duration: 14000, easing: Easing.linear }), -1));
  }, [progress]);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: background, overflow: 'hidden' }]} pointerEvents="none">
      {tones.map((tone, index) => (
        <Blob key={index} color={tone} index={index} width={Math.min(width, 520)} progress={progress} />
      ))}
    </View>
  );
}
