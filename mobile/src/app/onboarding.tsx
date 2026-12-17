import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInRight, FadeOut } from 'react-native-reanimated';
import { MonthCalendar } from '@/components/Calendar';
import {
  AboutSection,
  BudgetSection,
  CycleLengthSection,
  FoodSection,
  HealthSection,
  WorkoutSection,
  cleanDraft,
  type ProfileDraft,
} from '@/components/ProfileSections';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, Chip, IconButton, nativeExit } from '@/components/ui';
import { useAddPeriod, useMe, useUpdateProfile } from '@/hooks/useData';
import { ApiError } from '@/lib/api';
import { formatLong, todayKey } from '@/lib/dates';
import { colors, space } from '@/lib/theme';

type StepProps = { draft: ProfileDraft; update: (changes: ProfileDraft) => void; lastPeriod: string | null; setLastPeriod: (date: string | null) => void };

function LastPeriodStep({ lastPeriod, setLastPeriod, ...rest }: StepProps) {
  return (
    <View style={{ gap: space.lg }}>
      <Card>
        <MonthCalendar selectedStart={lastPeriod} onSelect={setLastPeriod} maxDate={todayKey()} />
      </Card>
      <View style={styles.rowBetween}>
        <AppText variant="title" italic color={lastPeriod ? colors.ink : colors.muted} style={{ fontSize: 22 }}>{lastPeriod ? formatLong(lastPeriod) : 'tap a date'}</AppText>
        <Chip label="Not sure" selected={false} onPress={() => setLastPeriod(null)} />
      </View>
      <CycleLengthSection {...rest} />
    </View>
  );
}

const STEPS: { key: string; title: string; accent: string; render: (props: StepProps) => React.ReactNode }[] = [
  { key: 'health', title: 'How does your', accent: 'body feel?', render: (p) => <HealthSection {...p} /> },
  { key: 'cycle', title: 'Your last period', accent: 'began on…', render: (p) => <LastPeriodStep {...p} /> },
  { key: 'food', title: 'Tell us about', accent: 'your food.', render: (p) => <FoodSection {...p} /> },
  { key: 'budget', title: 'A little extra', accent: 'each day.', render: (p) => <BudgetSection {...p} /> },
  { key: 'workout', title: 'Where you', accent: 'like to move.', render: (p) => <WorkoutSection {...p} /> },
  { key: 'about', title: 'And finally,', accent: 'about you.', render: (p) => <AboutSection {...p} /> },
];

export default function OnboardingScreen() {
  const me = useMe();
  const updateProfile = useUpdateProfile();
  const addPeriod = useAddPeriod();
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft>(() => ({ ...me.data?.profile }));
  const [lastPeriod, setLastPeriod] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;
  const saving = updateProfile.isPending || addPeriod.isPending;

  const finish = async () => {
    setError(null);
    try {
      // 409 means this period is already logged (e.g. onboarding was interrupted), which is fine.
      if (lastPeriod) {
        await addPeriod.mutateAsync({ startDate: lastPeriod }).catch((e) => {
          if (!(e instanceof ApiError && e.status === 409)) throw e;
        });
      }
      await updateProfile.mutateAsync(cleanDraft(draft));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please try again.');
    }
  };

  return (
    <Screen
      footer={
        <View style={{ gap: space.sm }}>
          {error ? <AppText variant="caption" color={colors.danger}>{error}</AppText> : null}
          <Button title={isLast ? 'Create my plan' : 'Continue'} icon="arrow-forward" loading={saving} onPress={isLast ? finish : () => setStepIndex((i) => i + 1)} />
        </View>
      }
    >
      <View style={styles.top}>
        {stepIndex > 0 ? <IconButton icon="arrow-back" label="Back" onPress={() => setStepIndex((i) => i - 1)} /> : <View style={{ width: 44 }} />}
        <View style={styles.dots}>
          {STEPS.map((s, index) => (
            <View key={s.key} style={[styles.dot, index <= stepIndex && { backgroundColor: colors.ink }, index === stepIndex && { width: 22 }]} />
          ))}
        </View>
        <AppText variant="tiny" style={{ width: 44, textAlign: 'right' }}>{stepIndex + 1}/{STEPS.length}</AppText>
      </View>
      <Animated.View key={step.key} entering={FadeInRight.duration(450).easing(Easing.out(Easing.cubic))} exiting={nativeExit(FadeOut.duration(120))} style={{ gap: space.xl }}>
        <AppText variant="display" style={{ fontSize: 46, lineHeight: 50 }}>{step.title}{'\n'}<AppText variant="display" italic color={colors.primaryDeep} style={{ fontSize: 46, lineHeight: 50 }}>{step.accent}</AppText></AppText>
        <Animated.View entering={FadeIn.delay(150).duration(400)}>
          {step.render({ draft, update: (changes) => setDraft((d) => ({ ...d, ...changes })), lastPeriod, setLastPeriod })}
        </Animated.View>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(43,34,48,0.15)' },
});
