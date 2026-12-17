import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { router, Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic, type IconName } from '@/components/ui';
import { colors, fonts } from '@/lib/theme';

const TAB_ICONS: Record<string, { label: string; icon: IconName; activeIcon: IconName }> = {
  index: { label: 'Today', icon: 'sunny-outline', activeIcon: 'sunny' },
  cycle: { label: 'Cycle', icon: 'ellipse-outline', activeIcon: 'ellipse' },
  menu: { label: 'Menu', icon: 'restaurant-outline', activeIcon: 'restaurant' },
  profile: { label: 'You', icon: 'person-outline', activeIcon: 'person' },
};

function TabButton({ name, focused, onPress }: { name: string; focused: boolean; onPress: () => void }) {
  const meta = TAB_ICONS[name];
  const active = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    active.set(withSpring(focused ? 1 : 0, { damping: 16, stiffness: 200 }));
  }, [active, focused]);
  const dot = useAnimatedStyle(() => ({ opacity: active.get(), transform: [{ scale: active.get() }] }));
  const icon = useAnimatedStyle(() => ({ transform: [{ translateY: -active.get() * 3 }] }));
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={meta.label} onPress={onPress} style={styles.tab}>
      <Animated.View style={[{ alignItems: 'center', gap: 3 }, icon]}>
        <Ionicons name={focused ? meta.activeIcon : meta.icon} size={21} color={focused ? colors.ink : colors.muted} />
        <Animated.Text style={[styles.tabLabel, focused && { color: colors.ink }]}>{meta.label}</Animated.Text>
      </Animated.View>
      <Animated.View style={[styles.activeDot, dot]} />
    </Pressable>
  );
}

function CheckInButton() {
  const scale = useSharedValue(1);
  const rotate = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }, { rotate: `${rotate.get()}deg` }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Daily check-in"
      onPressIn={() => scale.set(withSpring(0.9))}
      onPressOut={() => scale.set(withSpring(1))}
      onPress={() => {
        haptic();
        rotate.set(withTiming(rotate.get() + 90, { duration: 260 }));
        router.push('/check-in');
      }}
    >
      <Animated.View style={[styles.fab, animated]}>
        <Ionicons name="add" size={26} color={colors.background} />
      </Animated.View>
    </Pressable>
  );
}

function FloatingTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const tabs = state.routes.map((route, index) => (
    <TabButton
      key={route.key}
      name={route.name}
      focused={state.index === index}
      onPress={() => {
        haptic();
        if (state.index !== index) navigateToTab(route.key);
      }}
    />
  ));
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 14) }]} pointerEvents="box-none">
      <View style={styles.bar}>
        <BlurView intensity={40} tint="light" style={[StyleSheet.absoluteFill, { borderRadius: 36, overflow: 'hidden', zIndex: -1 }]} />
        {tabs.slice(0, 2)}
        <CheckInButton />
        {tabs.slice(2)}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, animation: 'fade' }} tabBar={(props) => <FloatingTabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="cycle" />
      <Tabs.Screen name="menu" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20 },
  bar: {
    zIndex: 0,
    flexDirection: 'row',
    alignItems: 'center',
    height: 72,
    paddingHorizontal: 8,
    borderRadius: 36,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    shadowColor: '#6B4A5A',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 60 },
  tabLabel: { fontFamily: fonts.semi, fontSize: 10.5, color: colors.muted, letterSpacing: 0.3 },
  activeDot: { position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary },
  fab: { width: 54, height: 54, borderRadius: 27, marginHorizontal: 6, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
