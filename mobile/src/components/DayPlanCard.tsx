import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { buildDaySteps, isStepDone, upNextStep } from '@/lib/dayPlan';
import { colors, fonts, radius, space, winterTheme } from '@/lib/theme';
import type { Plan } from '@/lib/types';
import { useWinterLook } from '@/lib/winter';
import { AppText, PressableScale } from './ui';

/** Today's front door to the full plan: what is up next, and every step of the day at a glance. */
export function DayPlanCard({ plan, streak }: { plan: Plan; streak: number }) {
  const steps = useMemo(() => buildDaySteps(plan), [plan]);
  const next = upNextStep(steps);
  const done = plan.tasks.filter((task) => task.done).length;
  const winter = useWinterLook();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel="Open your full day plan" onPress={() => router.push('/day-plan')} scaleTo={0.98} style={[styles.card, winter && { backgroundColor: winterTheme.night }]}>
      <View style={styles.rowBetween}>
        <View style={styles.eyebrow}>
          {winter ? <Ionicons name="snow-outline" size={12} color={winterTheme.frost} /> : null}
          <AppText variant="tiny" color={winter ? winterTheme.frost : 'rgba(248,243,239,0.6)'}>today’s plan</AppText>
        </View>
        <AppText variant="tiny" color="rgba(248,243,239,0.6)">{done}/{plan.tasks.length} done{streak ? ` · ${streak}🔥` : ''}</AppText>
      </View>
      <View style={{ gap: 2 }}>
        <AppText variant="caption" color="rgba(248,243,239,0.7)">up next · {next.time}</AppText>
        <AppText variant="hero" italic color={colors.background} style={{ fontSize: 34, lineHeight: 38 }}>{next.title}</AppText>
        <AppText variant="caption" color="rgba(248,243,239,0.75)" numberOfLines={1}>{next.subtitle}</AppText>
      </View>
      <View style={styles.steps}>
        {steps.map((step) => {
          const done = isStepDone(step);
          const current = step.key === next.key;
          return (
            <View key={step.key} style={styles.stepItem}>
              <View style={[styles.stepDot, done && styles.stepDone, current && styles.stepCurrent]}>
                {done ? <Ionicons name="checkmark" size={10} color={colors.night} /> : null}
              </View>
              <Text style={[styles.stepLabel, current && { color: colors.background }]} numberOfLines={1}>{step.short}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.cta}>
        <Text style={styles.ctaText}>See your full day plan</Text>
        <Ionicons name="arrow-forward" size={18} color={colors.night} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.night, borderRadius: radius.xl, padding: space.lg + 2, gap: space.md + 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  steps: { flexDirection: 'row', justifyContent: 'space-between' },
  stepItem: { alignItems: 'center', gap: 6, flex: 1 },
  stepDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(248,243,239,0.35)', alignItems: 'center', justifyContent: 'center' },
  stepDone: { backgroundColor: '#E9D8A6', borderColor: '#E9D8A6' },
  stepCurrent: { borderColor: colors.background, borderWidth: 2 },
  stepLabel: { fontFamily: fonts.medium, fontSize: 10, color: 'rgba(248,243,239,0.55)' },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: radius.pill, backgroundColor: colors.background },
  ctaText: { fontFamily: fonts.serif, fontSize: 19, color: colors.night },
});
