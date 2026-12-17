import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { daysUntil } from '@/lib/cycle';
import { todayKey } from '@/lib/dates';
import { colors, fonts, phaseTheme, space } from '@/lib/theme';
import type { CycleStatus } from '@/lib/types';
import { CycleRing } from './CycleRing';
import { AppText, Button } from './ui';

export function periodCountdown(status: CycleStatus) {
  if (status.daysLate > 0) return `${status.daysLate} ${status.daysLate === 1 ? 'day' : 'days'} late`;
  const days = daysUntil(status.nextPeriodExpected, todayKey());
  if (days == null) return null;
  if (days <= 0) return 'period expected today';
  return `period in ${days} ${days === 1 ? 'day' : 'days'}`;
}

/** Hero of the day: cycle ring with today's day number, phase and countdown. */
export function CycleHero({ status, size = 290 }: { status: CycleStatus; size?: number }) {
  const theme = phaseTheme[status.phase];
  const countdown = periodCountdown(status);
  return (
    <View style={styles.wrap}>
      <CycleRing size={size} cycleLength={status.cycleLength} periodLength={status.periodLength} dayOfCycle={status.dayOfCycle}>
        {status.dayOfCycle != null ? (
          <Animated.View entering={FadeIn.delay(200).duration(600)} style={{ alignItems: 'center' }}>
            <AppText variant="tiny">day</AppText>
            <AppText style={styles.day}>{status.dayOfCycle}</AppText>
            <AppText variant="heading" italic style={styles.phase} color={theme.color}>{theme.label}</AppText>
            <AppText variant="caption">{theme.mood}</AppText>
          </Animated.View>
        ) : (
          <View style={{ alignItems: 'center', gap: space.md }}>
            <AppText variant="title" italic>Not synced</AppText>
            <Button title="Add period" size="sm" icon="add" onPress={() => router.push('/log-period')} />
          </View>
        )}
      </CycleRing>
      {countdown ? (
        <View style={styles.countdown}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <AppText variant="caption" color={colors.inkSoft}>{countdown}</AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.md },
  day: { fontFamily: fonts.serif, fontSize: 92, lineHeight: 92, color: colors.ink, letterSpacing: -3, marginTop: -4 },
  phase: { fontFamily: fonts.serifItalic, fontSize: 24, lineHeight: 26 },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.glass, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.glassBorder },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
