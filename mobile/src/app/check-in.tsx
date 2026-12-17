import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInRight, FadeOut, ZoomIn } from 'react-native-reanimated';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, Chip, ChipGroup, ChoiceTile, haptic, LoadingView, nativeExit, Segmented, Stepper } from '@/components/ui';
import { keys, useGeneratePlan, useLog, useSaveLog } from '@/hooks/useData';
import { addDays, todayKey } from '@/lib/dates';
import { ENERGY_OPTIONS, STRESS_OPTIONS, SYMPTOM_OPTIONS } from '@/lib/options';
import { colors, space } from '@/lib/theme';
import type { DailyLog, Level, Plan } from '@/lib/types';

const BEDTIMES = [
  { value: '22:00', label: '10 pm' },
  { value: '23:00', label: '11 pm' },
  { value: '00:00', label: '12 am' },
  { value: '01:00', label: '1 am' },
  { value: '02:00', label: '2 am' },
  { value: '03:00', label: '3 am +' },
];
const ACTIVITY_MINUTES = [0, 10, 20, 30, 45, 60];
const MAX_GLASSES = 10;

type Draft = {
  sleepHours: number;
  bedtime: string | null;
  energy: Level | null;
  stress: Level | null;
  symptoms: string[];
  activityMinutes: number | null;
  waterGlasses: number;
};

const EMPTY_DRAFT: Draft = { sleepHours: 7, bedtime: null, energy: null, stress: null, symptoms: [], activityMinutes: null, waterGlasses: 0 };

function draftFromLog(log: DailyLog | null | undefined): Draft {
  if (!log) return EMPTY_DRAFT;
  return {
    sleepHours: log.sleepHours ?? EMPTY_DRAFT.sleepHours,
    bedtime: log.bedtime,
    energy: log.energy,
    stress: log.stress,
    symptoms: log.symptoms,
    activityMinutes: log.activityMinutes,
    waterGlasses: log.waterGlasses ?? 0,
  };
}

function WaterGlasses({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <Card style={styles.glasses}>
      {Array.from({ length: MAX_GLASSES }, (_, i) => {
        const filled = i < value;
        return (
          <Pressable
            key={i}
            accessibilityLabel={`${i + 1} glasses`}
            hitSlop={4}
            onPress={() => {
              haptic();
              onChange(value === i + 1 ? i : i + 1);
            }}
          >
            {filled ? (
              <Animated.View entering={ZoomIn.duration(220)}>
                <Ionicons name="water" size={24} color={colors.skyDeep} />
              </Animated.View>
            ) : (
              <Ionicons name="water-outline" size={24} color="rgba(43,34,48,0.2)" />
            )}
          </Pressable>
        );
      })}
    </Card>
  );
}

type StepProps = { draft: Draft; set: (changes: Partial<Draft>) => void };

function LevelTiles({ options, value, onChange, color }: { options: typeof ENERGY_OPTIONS; value: Level | null; onChange: (v: Level) => void; color: string }) {
  return (
    <View style={styles.tiles}>
      {options.map((option) => (
        <ChoiceTile key={option.value} icon={option.icon ?? 'ellipse-outline'} label={option.label} selected={value === option.value} onPress={() => onChange(option.value)} color={color} style={{ minHeight: 108 }} />
      ))}
    </View>
  );
}

const STEPS: { key: string; title: string; accent: string; render: (props: StepProps) => React.ReactNode }[] = [
  {
    key: 'sleep',
    title: 'How did you',
    accent: 'sleep?',
    render: ({ draft, set }) => (
      <>
        <Stepper value={draft.sleepHours} min={0} max={14} step={0.5} onChange={(sleepHours) => set({ sleepHours })} unit="hours" />
        <AppText variant="tiny">bedtime</AppText>
        <View style={styles.wrap}>
          {BEDTIMES.map((option) => (
            <Chip key={option.value} label={option.label} selected={draft.bedtime === option.value} onPress={() => set({ bedtime: draft.bedtime === option.value ? null : option.value })} color={colors.night} />
          ))}
        </View>
      </>
    ),
  },
  {
    key: 'mood',
    title: 'How are you',
    accent: 'feeling?',
    render: ({ draft, set }) => (
      <>
        <AppText variant="tiny">energy</AppText>
        <LevelTiles options={ENERGY_OPTIONS} value={draft.energy} onChange={(energy) => set({ energy })} color={colors.butterDeep} />
        <AppText variant="tiny">stress</AppText>
        <LevelTiles options={STRESS_OPTIONS} value={draft.stress} onChange={(stress) => set({ stress })} color={colors.lilac} />
      </>
    ),
  },
  {
    key: 'body',
    title: 'Anything your',
    accent: 'body is saying?',
    render: ({ draft, set }) => (
      <ChipGroup
        options={SYMPTOM_OPTIONS}
        selected={draft.symptoms}
        color={colors.lilac}
        onToggle={(value) => set({ symptoms: draft.symptoms.includes(value) ? draft.symptoms.filter((s) => s !== value) : [...draft.symptoms, value] })}
      />
    ),
  },
  {
    key: 'day',
    title: 'Movement',
    accent: '& water.',
    render: ({ draft, set }) => (
      <>
        <AppText variant="tiny">moved for</AppText>
        <View style={styles.wrap}>
          {ACTIVITY_MINUTES.map((minutes) => (
            <Chip key={minutes} label={minutes === 0 ? 'None' : `${minutes} min`} selected={draft.activityMinutes === minutes} onPress={() => set({ activityMinutes: minutes })} color={colors.mint} />
          ))}
        </View>
        <AppText variant="tiny">water · {draft.waterGlasses} glasses</AppText>
        <WaterGlasses value={draft.waterGlasses} onChange={(waterGlasses) => set({ waterGlasses })} />
      </>
    ),
  },
];

export default function CheckInScreen() {
  const [date, setDate] = useState(todayKey());
  const existing = useLog(date);
  if (existing.isPending) return <LoadingView />;
  // Remounting per date starts the form from that day's saved log.
  return <CheckInForm key={date} date={date} onDateChange={setDate} initial={draftFromLog(existing.data)} />;
}

function CheckInForm({ date, onDateChange, initial }: { date: string; onDateChange: (date: string) => void; initial: Draft }) {
  const queryClient = useQueryClient();
  const saveLog = useSaveLog();
  const generatePlan = useGeneratePlan();
  const [draft, setDraft] = useState<Draft>(initial);
  const [stepIndex, setStepIndex] = useState(0);
  const set = (changes: Partial<Draft>) => setDraft((d) => ({ ...d, ...changes }));

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;
  const busy = saveLog.isPending || generatePlan.isPending;
  const error = saveLog.error ?? generatePlan.error;

  const submit = async () => {
    await saveLog.mutateAsync({ date, log: draft });
    const hasPlan = Boolean(queryClient.getQueryData<Plan | null>(keys.plan));
    await generatePlan.mutateAsync({ regenerate: hasPlan });
    haptic('success');
    router.back();
  };

  return (
    <Screen
      back
      aura={[colors.sky, colors.lavender, colors.blush]}
      headerRight={
        <View style={{ width: 180 }}>
          <Segmented options={[{ value: todayKey(), label: 'Today' }, { value: addDays(todayKey(), -1), label: 'Yesterday' }]} value={date} onChange={onDateChange} />
        </View>
      }
      footer={
        <View style={{ gap: space.xs }}>
          {error ? <AppText variant="caption" color={colors.danger}>{error.message}</AppText> : null}
          <Button
            title={isLast ? (generatePlan.isPending ? 'Creating your plan…' : 'Create my plan') : 'Continue'}
            icon="arrow-forward"
            loading={busy}
            onPress={isLast ? () => submit().catch(() => undefined) : () => setStepIndex((i) => i + 1)}
          />
          {stepIndex > 0 ? <Button title="Back" variant="ghost" size="sm" onPress={() => setStepIndex((i) => i - 1)} /> : null}
        </View>
      }
    >
      <View style={styles.dots}>
        {STEPS.map((s, index) => (
          <View key={s.key} style={[styles.dot, index <= stepIndex && { backgroundColor: colors.ink }, index === stepIndex && { width: 22 }]} />
        ))}
      </View>
      <Animated.View key={step.key} entering={FadeInRight.duration(450).easing(Easing.out(Easing.cubic))} exiting={nativeExit(FadeOut.duration(120))} style={{ gap: space.lg }}>
        <AppText variant="display" style={{ fontSize: 46, lineHeight: 50 }}>{step.title}{'\n'}<AppText variant="display" italic color={colors.primaryDeep} style={{ fontSize: 46, lineHeight: 50 }}>{step.accent}</AppText></AppText>
        {step.render({ draft, set })}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tiles: { flexDirection: 'row', gap: space.md },
  glasses: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md, padding: space.lg },
  dots: { flexDirection: 'row', gap: 5, marginTop: space.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(43,34,48,0.15)' },
});
