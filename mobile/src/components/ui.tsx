import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useEffect, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  interpolateColor,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { colors, fonts, radius, softShadow, space, winterTheme } from '@/lib/theme';
import { useWinterLook } from '@/lib/winter';

export type IconName = keyof typeof Ionicons.glyphMap;

export function haptic(kind: 'tap' | 'success' = 'tap') {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else Haptics.selectionAsync();
}

const SPRING = { damping: 16, stiffness: 240, mass: 0.6 };

/**
 * Exit animations on react-native-web can remove a node React already detached, crashing with
 * "removeChild ... not a child of this node". Exits run on iOS/Android only.
 */
export function nativeExit<T>(animation: T): T | undefined {
  return Platform.OS === 'web' ? undefined : animation;
}

/* ---------- Text ---------- */

const textVariants = StyleSheet.create({
  display: { fontFamily: fonts.serif, fontSize: 52, lineHeight: 56, color: colors.ink, letterSpacing: -1 },
  hero: { fontFamily: fonts.serif, fontSize: 38, lineHeight: 42, color: colors.ink, letterSpacing: -0.6 },
  title: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: colors.ink, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.semi, fontSize: 16.5, lineHeight: 22, color: colors.ink, letterSpacing: -0.2 },
  label: { fontFamily: fonts.semi, fontSize: 15, lineHeight: 20, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.inkSoft },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.muted },
  tiny: { fontFamily: fonts.semi, fontSize: 10.5, lineHeight: 14, color: colors.muted, letterSpacing: 1.6, textTransform: 'uppercase' },
});

type AppTextProps = TextProps & { variant?: keyof typeof textVariants; color?: string; italic?: boolean; style?: StyleProp<TextStyle> };

/** `italic` switches serif variants to Instrument Serif Italic, the app's signature accent. */
export function AppText({ variant = 'body', color, italic, style, ...props }: AppTextProps) {
  return <Text {...props} style={[textVariants[variant], italic ? { fontFamily: fonts.serifItalic } : null, color ? { color } : null, style]} />;
}

/* ---------- Motion primitives ---------- */

/** Pressable that gently springs down on press. The base for every tappable surface. */
export function PressableScale({ style, children, onPress, scaleTo = 0.97, disabled, ...props }: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; children: ReactNode }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  // Layout props must live on the outer Pressable too, or flex/width children collapse inside rows.
  const { flex, flexGrow, flexShrink, flexBasis, alignSelf, width } = StyleSheet.flatten(style) ?? {};
  return (
    <Pressable
      {...props}
      style={{ flex, flexGrow, flexShrink, flexBasis, alignSelf, width }}
      disabled={disabled}
      onPressIn={() => scale.set(withSpring(scaleTo, SPRING))}
      onPressOut={() => scale.set(withSpring(1, SPRING))}
      onPress={(event) => {
        haptic();
        onPress?.(event);
      }}
    >
      <Animated.View style={[style, animated]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Staggered soft entrance for sections and list items. */
export function Enter({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeInDown.delay(index * 70).duration(520).easing(Easing.out(Easing.cubic))} style={style}>
      {children}
    </Animated.View>
  );
}

/* ---------- Surfaces ---------- */

/** Frosted-glass card: blur where supported, translucent white with a hairline highlight everywhere. */
export function Card({ children, style, tone, strong }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: string; strong?: boolean }) {
  const winter = useWinterLook();
  return (
    <View style={[styles.card, winter && !tone && !strong ? styles.cardWinter : null, tone ? { backgroundColor: tone } : strong ? { backgroundColor: colors.glassStrong } : null, style]}>
      {/* zIndex -1 keeps the blur behind every child (web paints positioned layers above inputs otherwise). */}
      {!tone ? <BlurView intensity={30} tint="light" style={[StyleSheet.absoluteFill, { borderRadius: radius.lg, zIndex: -1 }]} /> : null}
      {children}
    </View>
  );
}

export function IconBubble({ icon, color = colors.ink, tone = colors.glassStrong, size = 44 }: { icon: IconName; color?: string; tone?: string; size?: number }) {
  return (
    <View style={[styles.bubble, { width: size, height: size, borderRadius: size / 2, backgroundColor: tone }]}>
      <Ionicons name={icon} size={size * 0.44} color={color} />
    </View>
  );
}

/* ---------- Buttons ---------- */

type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'accent' | 'soft' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  size?: 'lg' | 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
};

const buttonTone = {
  primary: { bg: colors.ink, fg: colors.background, border: colors.ink },
  accent: { bg: colors.primary, fg: colors.white, border: colors.primary },
  soft: { bg: colors.glassStrong, fg: colors.ink, border: colors.glassBorder },
  ghost: { bg: 'transparent', fg: colors.inkSoft, border: 'transparent' },
  danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerSoft },
};

const buttonHeight = { lg: 58, md: 50, sm: 40 };

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, size = 'lg', style }: ButtonProps) {
  const tone = buttonTone[variant];
  const inactive = disabled || loading;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={[
        styles.button,
        { height: buttonHeight[size], backgroundColor: tone.bg, borderColor: tone.border, opacity: inactive ? 0.45 : 1, paddingHorizontal: size === 'sm' ? 18 : 26 },
        variant === 'primary' && !inactive && styles.buttonShadow,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={tone.fg} />
      ) : (
        <>
          <Text style={[styles.buttonText, variant === 'ghost' && styles.buttonTextItalic, { color: tone.fg, fontSize: size === 'sm' ? 18 : 21 }]}>{title}</Text>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 15 : 17} color={tone.fg} /> : null}
        </>
      )}
    </PressableScale>
  );
}

export function IconButton({ icon, onPress, label, tone = colors.glassStrong, color = colors.ink, size = 44 }: { icon: IconName; onPress: () => void; label: string; tone?: string; color?: string; size?: number }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} scaleTo={0.9} style={[styles.iconButton, { backgroundColor: tone, width: size, height: size, borderRadius: size / 2 }]}>
      <Ionicons name={icon} size={size * 0.42} color={color} />
    </PressableScale>
  );
}

/* ---------- Selection controls ---------- */

export function Chip({ label, selected, onPress, icon, color = colors.ink }: { label: string; selected: boolean; onPress: () => void; icon?: IconName; color?: string }) {
  const progress = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    progress.set(withTiming(selected ? 1 : 0, { duration: 220 }));
  }, [progress, selected]);
  const animated = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [colors.glass, color]),
    borderColor: interpolateColor(progress.get(), [0, 1], [colors.glassBorder, color]),
  }));
  return (
    <PressableScale accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={label} onPress={onPress} scaleTo={0.94}>
      <Animated.View style={[styles.chip, animated]}>
        {icon ? <Ionicons name={icon} size={15} color={selected ? colors.white : colors.inkSoft} /> : null}
        <Text style={[styles.chipText, selected && { color: colors.white }]}>{label}</Text>
      </Animated.View>
    </PressableScale>
  );
}

export function ChipGroup<T extends string>({ options, selected, onToggle, color }: { options: { value: T; label: string }[]; selected: T[]; onToggle: (value: T) => void; color?: string }) {
  return (
    <Animated.View layout={LinearTransition} style={styles.chipGroup}>
      {options.map((option) => (
        <Chip key={option.value} label={option.label} color={color} selected={selected.includes(option.value)} onPress={() => onToggle(option.value)} />
      ))}
    </Animated.View>
  );
}

/** Large selectable tile with a line icon: the main way to answer questions. */
export function ChoiceTile({ icon, label, hint, selected, onPress, color = colors.ink, style }: { icon: IconName; label: string; hint?: string; selected: boolean; onPress: () => void; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.choiceTile, selected && { borderColor: color, backgroundColor: colors.glassStrong }, style]}
    >
      <View style={[styles.choiceIcon, selected && { backgroundColor: color }]}>
        <Ionicons name={icon} size={20} color={selected ? colors.white : colors.inkSoft} />
      </View>
      <View style={{ gap: 2 }}>
        <AppText variant="label">{label}</AppText>
        {hint ? <AppText variant="caption">{hint}</AppText> : null}
      </View>
      {selected ? (
        <Animated.View entering={ZoomIn.duration(220)} style={[styles.choiceCheck, { backgroundColor: color }]}>
          <Ionicons name="checkmark" size={12} color={colors.white} />
        </Animated.View>
      ) : null}
    </PressableScale>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T | null | undefined; onChange: (value: T) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <PressableScale key={option.value} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => onChange(option.value)} style={[styles.segment, selected && styles.segmentSelected]}>
            <Text style={[styles.segmentText, selected && { color: colors.background }]}>{option.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function Stepper({ value, onChange, min, max, step = 1, format = String, unit }: { value: number; onChange: (value: number) => void; min: number; max: number; step?: number; format?: (value: number) => string; unit?: string }) {
  const change = (delta: number) => onChange(Math.min(max, Math.max(min, Math.round((value + delta) * 10) / 10)));
  return (
    <Card style={styles.stepper}>
      <IconButton icon="remove" label="Decrease" onPress={() => change(-step)} />
      <View style={{ alignItems: 'center' }}>
        <Animated.Text key={value} entering={ZoomIn.duration(200)} style={styles.stepperValue}>{format(value)}</Animated.Text>
        {unit ? <AppText variant="tiny">{unit}</AppText> : null}
      </View>
      <IconButton icon="add" label="Increase" onPress={() => change(step)} />
    </Card>
  );
}

export function Field({ label, icon, style, ...props }: TextInputProps & { label?: string; icon?: IconName }) {
  return (
    <View style={{ gap: 8 }}>
      {label ? <AppText variant="tiny">{label}</AppText> : null}
      <View style={styles.field}>
        {icon ? <Ionicons name={icon} size={18} color={colors.muted} /> : null}
        <TextInput placeholderTextColor={colors.muted} style={[styles.fieldInput, style]} {...props} />
      </View>
    </View>
  );
}

/* ---------- Progress ---------- */

export function ProgressBar({ value, color = colors.ink, track = colors.line, height = 6 }: { value: number; color?: string; track?: string; height?: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(Math.max(0, Math.min(1, value)), { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [progress, value]);
  const animated = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color }, animated]} />
    </View>
  );
}

/** Thin static progress ring for compact completion states. */
export function MiniRing({ value, color, size = 34, stroke = 3, children }: { value: number; color: string; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.line} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${circumference} ${circumference}`} strokeDashoffset={circumference * (1 - Math.min(1, value))} />
      </Svg>
      {children}
    </View>
  );
}

export function CheckCircle({ done, onPress, label, color = colors.ink, size = 28 }: { done: boolean; onPress: () => void; label: string; color?: string; size?: number }) {
  const progress = useSharedValue(done ? 1 : 0);
  const pop = useSharedValue(1);
  useEffect(() => {
    progress.set(withTiming(done ? 1 : 0, { duration: 220 }));
  }, [done, progress]);
  const animated = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], ['rgba(255,255,255,0)', color]),
    borderColor: interpolateColor(progress.get(), [0, 1], ['rgba(43,34,48,0.18)', color]),
    transform: [{ scale: pop.get() }],
  }));
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      hitSlop={10}
      onPress={() => {
        haptic(done ? 'tap' : 'success');
        pop.set(withSequence(withTiming(0.8, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 260 })));
        onPress();
      }}
    >
      <Animated.View style={[styles.check, { width: size, height: size, borderRadius: size / 2 }, animated]}>
        {done ? (
          <Animated.View entering={ZoomIn.duration(220)}>
            <Ionicons name="checkmark" size={size * 0.55} color={colors.white} />
          </Animated.View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

export function Pill({ label, color = colors.inkSoft, tone = colors.glassStrong, icon, style }: { label: string; color?: string; tone?: string; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.pill, { backgroundColor: tone }, style]}>
      {icon ? <Ionicons name={icon} size={12} color={color} /> : null}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

/** Section header: small caps eyebrow over an italic serif title. */
export function SectionTitle({ eyebrow, title, action, onAction }: { eyebrow?: string; title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionTitle}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <AppText variant="tiny">{eyebrow}</AppText> : null}
        <AppText variant="title" italic>{title}</AppText>
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------- States ---------- */

export function LoadingView({ label }: { label?: string }) {
  const pulse = useSharedValue(0.9);
  useEffect(() => {
    pulse.set(withRepeat(withSequence(withTiming(1.1, { duration: 900 }), withTiming(0.9, { duration: 900 })), -1));
  }, [pulse]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }], opacity: 0.4 + (pulse.get() - 0.9) * 3 }));
  return (
    <View style={styles.centered}>
      <Animated.View style={[styles.loadingOrb, animated]} />
      {label ? <AppText variant="title" italic style={{ marginTop: space.xl }}>{label}</AppText> : null}
    </View>
  );
}

export function ErrorView({ message, onRetry, secondary }: { message: string; onRetry?: () => void; secondary?: { title: string; onPress: () => void } }) {
  return (
    <View style={styles.centered}>
      <IconBubble icon="cloud-offline-outline" color={colors.danger} tone={colors.dangerSoft} size={64} />
      <AppText variant="title" italic style={{ marginTop: space.lg, textAlign: 'center' }}>Something went wrong</AppText>
      <AppText variant="body" style={{ textAlign: 'center', marginTop: 4, maxWidth: 280 }}>{message}</AppText>
      {onRetry ? <Button title="Try again" variant="soft" icon="refresh" size="md" onPress={onRetry} style={{ marginTop: space.xl }} /> : null}
      {secondary ? <Button title={secondary.title} variant="ghost" size="sm" onPress={secondary.onPress} style={{ marginTop: space.xs }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.glass, borderRadius: radius.lg, padding: space.xl, borderWidth: 1, borderColor: colors.glassBorder, overflow: 'hidden', zIndex: 0, ...softShadow },
  cardWinter: { backgroundColor: winterTheme.glass, borderColor: winterTheme.glassBorder, shadowColor: '#3D5A80' },
  bubble: { alignItems: 'center', justifyContent: 'center' },
  button: { borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonShadow: { shadowColor: colors.ink, shadowOpacity: 0.22, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  buttonText: { fontFamily: fonts.serif, letterSpacing: 0.1, includeFontPadding: false },
  buttonTextItalic: { fontFamily: fonts.serifItalic },
  iconButton: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.glassBorder },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, height: 40, borderRadius: radius.pill, borderWidth: 1 },
  chipText: { fontFamily: fonts.medium, fontSize: 14, color: colors.inkSoft },
  chipGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceTile: { flex: 1, minHeight: 124, justifyContent: 'space-between', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.glass, borderWidth: 1.5, borderColor: colors.glassBorder },
  choiceIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.glassStrong, alignItems: 'center', justifyContent: 'center' },
  choiceCheck: { position: 'absolute', top: 12, right: 12, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', backgroundColor: colors.glass, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.glassBorder },
  segment: { flex: 1, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentSelected: { backgroundColor: colors.ink },
  segmentText: { fontFamily: fonts.semi, fontSize: 13.5, color: colors.inkSoft },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.sm, borderRadius: radius.pill },
  stepperValue: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 40, color: colors.ink },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.glass, borderRadius: radius.md, paddingHorizontal: space.lg, borderWidth: 1, borderColor: colors.glassBorder },
  fieldInput: { flex: 1, minHeight: 54, fontFamily: fonts.medium, fontSize: 15.5, color: colors.ink, outlineColor: 'transparent' },
  check: { borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 5, borderRadius: radius.pill, alignSelf: 'flex-start' },
  pillText: { fontFamily: fonts.semi, fontSize: 12 },
  sectionTitle: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: space.md },
  sectionAction: { fontFamily: fonts.semi, fontSize: 13.5, color: colors.primary },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, backgroundColor: colors.background },
  loadingOrb: { width: 90, height: 90, borderRadius: 45, backgroundColor: colors.blush },
});
