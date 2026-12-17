import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { phaseRanges } from '@/lib/cycle';
import { colors, phaseTheme } from '@/lib/theme';

const SEGMENT_GAP_DEG = 5;

function pointAt(center: number, radius: number, angleRad: number) {
  return { x: center + radius * Math.cos(angleRad), y: center + radius * Math.sin(angleRad) };
}

/** SVG arc from startDeg to endDeg, where 0° is 3 o'clock (callers rotate so day 1 sits at the top). */
export function arcPath(center: number, radius: number, startDeg: number, endDeg: number) {
  const start = pointAt(center, radius, (startDeg * Math.PI) / 180);
  const end = pointAt(center, radius, (endDeg * Math.PI) / 180);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

type CycleRingProps = {
  size?: number;
  cycleLength: number;
  periodLength: number;
  dayOfCycle: number | null;
  children?: ReactNode;
};

/**
 * Fine-line cycle map: a dotted day track, phase arcs (today's phase emphasised), a glowing
 * frosted core that breathes, and a marker that settles on today.
 */
export function CycleRing({ size = 290, cycleLength, periodLength, dayOfCycle, children }: CycleRingProps) {
  const center = size / 2;
  const arcRadius = center - 10;
  const dotRadius = arcRadius - 18;
  const ranges = phaseRanges(cycleLength, periodLength);
  const known = dayOfCycle != null;
  const day = known ? Math.min(Math.max(dayOfCycle, 1), cycleLength) : 0;
  const todayPhase = ranges.find((r) => day >= r.start && r.end >= day)?.phase ?? 'luteal';
  const theme = phaseTheme[known ? todayPhase : 'unknown'];
  const angleOf = (d: number) => ((d - 0.5) / cycleLength) * 2 * Math.PI;
  const marker = pointAt(center, arcRadius, angleOf(day));

  const breathe = useSharedValue(0);
  const markerIn = useSharedValue(0);
  useEffect(() => {
    breathe.set(withRepeat(withSequence(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 3200, easing: Easing.inOut(Easing.sin) })), -1));
    markerIn.set(withDelay(300, withSpring(1, { damping: 12, stiffness: 120 })));
  }, [breathe, markerIn, day]);
  const glowStyle = useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + breathe.get() * 0.08 }], opacity: 0.55 + breathe.get() * 0.3 }));
  const coreStyle = useAnimatedStyle(() => ({ transform: [{ scale: 0.98 + breathe.get() * 0.02 }] }));
  const markerStyle = useAnimatedStyle(() => ({ transform: [{ scale: markerIn.get() }], opacity: markerIn.get() }));

  const coreSize = size * 0.66;
  return (
    <View style={{ width: size, height: size }}>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Animated.View style={[styles.round, { width: coreSize * 1.18, height: coreSize * 1.18, backgroundColor: theme.soft }, glowStyle]} />
        <Animated.View style={[styles.round, styles.core, { width: coreSize, height: coreSize }, coreStyle]} />
      </View>
      <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Svg width={size} height={size}>
          {Array.from({ length: cycleLength }, (_, i) => {
            const point = pointAt(center, dotRadius, angleOf(i + 1));
            const passed = known && i + 1 < day;
            return <Circle key={i} cx={point.x} cy={point.y} r={1.6} fill={passed ? theme.color : colors.ink} opacity={passed ? 0.7 : 0.14} />;
          })}
          {ranges.map((range) => {
            const startDeg = ((range.start - 1) / cycleLength) * 360 + SEGMENT_GAP_DEG / 2;
            const endDeg = Math.max((range.end / cycleLength) * 360 - SEGMENT_GAP_DEG / 2, startDeg + 0.5);
            const isToday = known && range.phase === todayPhase;
            return (
              <Path
                key={range.phase}
                d={arcPath(center, arcRadius, startDeg, endDeg)}
                fill="none"
                stroke={known ? phaseTheme[range.phase].color : colors.muted}
                strokeOpacity={isToday ? 1 : 0.28}
                strokeWidth={isToday ? 5 : 3}
                strokeLinecap="round"
              />
            );
          })}
        </Svg>
      </View>
      {known ? (
        <Animated.View style={[styles.marker, { left: center + (marker.y - center) - 11, top: center - (marker.x - center) - 11, backgroundColor: theme.color }, markerStyle]} />
      ) : null}
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="box-none">
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  round: { position: 'absolute', borderRadius: 999 },
  core: { backgroundColor: 'rgba(255,255,255,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)', shadowColor: '#6B4A5A', shadowOpacity: 0.1, shadowRadius: 30, shadowOffset: { width: 0, height: 12 } },
  marker: { position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 4, borderColor: colors.white, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
});
