import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Aura } from '@/components/Aura';
import { CycleRing } from '@/components/CycleRing';
import { AppText, Button } from '@/components/ui';
import { colors, fonts, space } from '@/lib/theme';

const enter = (delay: number) => FadeInDown.delay(delay).duration(700).easing(Easing.out(Easing.cubic));

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}>
      <Aura tones={[colors.blush, colors.lavender, colors.peach]} />

      <Animated.View entering={enter(0)}>
        <AppText style={styles.wordmark}>catamenia</AppText>
      </Animated.View>

      <Animated.View entering={FadeIn.delay(250).duration(1200)} style={styles.ring}>
        <CycleRing size={250} cycleLength={28} periodLength={5} dayOfCycle={11}>
          <AppText variant="tiny">day</AppText>
          <AppText style={styles.day}>11</AppText>
          <AppText variant="heading" italic style={styles.phase} color={colors.mint}>Follicular</AppText>
        </CycleRing>
      </Animated.View>

      <Animated.View entering={enter(450)} style={{ gap: space.md }}>
        <AppText variant="hero" style={styles.headline}>
          A gentle daily ritual{'\n'}for <AppText variant="hero" italic color={colors.primaryDeep}>your hormones.</AppText>
        </AppText>
        <AppText variant="body">Small daily habits with the food you already eat that lower your chances of PCOS and hormonal imbalance, synced to your cycle and budget.</AppText>
      </Animated.View>

      <Animated.View entering={enter(650)} style={{ gap: space.xs, marginTop: 'auto' }}>
        <Button title="Begin" icon="arrow-forward" onPress={() => router.push('/sign-up')} />
        <Button title="I already have an account" variant="ghost" onPress={() => router.push('/sign-in')} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: space.xl, gap: space.xl },
  wordmark: { fontFamily: fonts.serifItalic, fontSize: 30, color: colors.ink, letterSpacing: -0.5 },
  ring: { alignItems: 'center', marginVertical: space.sm },
  day: { fontFamily: fonts.serif, fontSize: 76, lineHeight: 78, color: colors.ink, letterSpacing: -2 },
  phase: { fontFamily: fonts.serifItalic, fontSize: 22 },
  headline: { fontSize: 40, lineHeight: 44 },
});
