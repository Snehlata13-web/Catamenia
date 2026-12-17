import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { colors, space } from '@/lib/theme';
import { Screen } from './Screen';
import { AppText } from './ui';

type AuthShellProps = {
  eyebrow: string;
  title: string;
  accent: string;
  children: ReactNode;
  footerText: string;
  footerLink: string;
  onFooterPress: () => void;
};

const enter = (delay: number) => FadeInDown.delay(delay).duration(600).easing(Easing.out(Easing.cubic));

export function AuthShell({ eyebrow, title, accent, children, footerText, footerLink, onFooterPress }: AuthShellProps) {
  return (
    <Screen back>
      <Animated.View entering={enter(0)} style={{ marginTop: space.lg }}>
        <AppText variant="tiny">{eyebrow}</AppText>
        <AppText variant="display">{title}{'\n'}<AppText variant="display" italic color={colors.primaryDeep}>{accent}</AppText></AppText>
      </Animated.View>
      <Animated.View entering={enter(120)} style={{ gap: space.lg }}>{children}</Animated.View>
      <Pressable onPress={onFooterPress} style={styles.footer} accessibilityRole="link">
        <AppText variant="body">{footerText} </AppText>
        <AppText variant="label" color={colors.primaryDeep}>{footerLink}</AppText>
      </Pressable>
    </Screen>
  );
}

/** Inline form message: a thin accent rule and soft text instead of a coloured box. */
export function FormMessage({ tone, message }: { tone: 'error' | 'success'; message: string | null }) {
  if (!message) return null;
  const color = tone === 'error' ? colors.danger : colors.mint;
  return (
    <Animated.View entering={FadeInDown.duration(300)} style={[styles.message, { borderLeftColor: color }]}>
      <Ionicons name={tone === 'error' ? 'alert-circle-outline' : 'checkmark-circle-outline'} size={17} color={color} />
      <AppText variant="body" color={color} style={{ flex: 1, fontSize: 14 }}>{message}</AppText>
    </Animated.View>
  );
}

export const switchTo = (path: '/sign-in' | '/sign-up') => () => router.replace(path);

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', justifyContent: 'center', paddingVertical: space.md },
  message: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: space.xs, paddingLeft: space.md, borderLeftWidth: 2 },
});
