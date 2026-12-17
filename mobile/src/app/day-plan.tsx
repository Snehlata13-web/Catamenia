import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { DayTimeline } from '@/components/DayTimeline';
import { HealthTips } from '@/components/HealthTips';
import { biggestGapLine } from '@/components/Nutrition';
import { Screen } from '@/components/Screen';
import { AppText, Card, Enter, ErrorView, LoadingView, Pill, ProgressBar, Segmented } from '@/components/ui';
import { WinterToggle } from '@/components/WinterToggle';
import { useTodayPlan, useToggleTask } from '@/hooks/useData';
import { buildDaySteps, upNextStep, type DayStepKind } from '@/lib/dayPlan';
import { formatLong, todayKey } from '@/lib/dates';
import { colors, phaseTheme, space } from '@/lib/theme';

type Filter = 'all' | 'food' | 'move' | 'tips';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Day' },
  { value: 'food', label: 'Diet' },
  { value: 'move', label: 'Move' },
  { value: 'tips', label: 'Tips' },
];
const SHOWN: Record<Exclude<Filter, 'tips'>, DayStepKind[]> = { all: ['morning', 'meal', 'move', 'rest'], food: ['morning', 'meal'], move: ['move', 'rest'] };

export default function DayPlanScreen() {
  const plan = useTodayPlan();
  const toggleTask = useToggleTask();
  const [filter, setFilter] = useState<Filter>('all');
  const steps = useMemo(() => (plan.data ? buildDaySteps(plan.data) : []), [plan.data]);

  if (plan.isPending) return <LoadingView label="your day" />;
  if (plan.isError) return <ErrorView message={plan.error.message} onRetry={() => plan.refetch()} />;
  if (!plan.data) return <ErrorView message="Do today’s check-in first, then your full plan appears here." />;

  const today = plan.data;
  const theme = phaseTheme[today.phase];
  const done = today.tasks.filter((t) => t.done).length;
  const next = upNextStep(steps);
  const { budget, nutrition } = today.content;

  return (
    <Screen back eyebrow={`${formatLong(todayKey())} · ${theme.label.toLowerCase()}${today.dayOfCycle ? ` day ${today.dayOfCycle}` : ''}`} title="Your day" aura={theme.aura} headerRight={<WinterToggle />}>
      <Enter>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Pill label={`₹${budget.total} of ₹${budget.dailyExtraBudget} add-ons`} icon="basket-outline" color={colors.mint} tone={colors.mintSoft} />
            <Pill label={`${today.content.workout.totalMinutes} min move`} icon="body-outline" color={colors.lilac} tone={colors.lilacSoft} />
          </View>
          <AppText variant="title" italic style={{ fontSize: 19, lineHeight: 25 }}>
            {nutrition ? biggestGapLine(nutrition.withAddOns) : today.content.insight}
          </AppText>
          <View style={{ gap: 6 }}>
            <ProgressBar value={today.tasks.length ? done / today.tasks.length : 0} color={colors.primary} />
            <AppText variant="caption">{done} of {today.tasks.length} done today</AppText>
          </View>
        </Card>
      </Enter>
      <Segmented options={FILTERS} value={filter} onChange={setFilter} />
      {filter === 'tips' ? (
        <HealthTips key={String(today.content.winter)} tips={today.content.healthTips ?? []} />
      ) : (
        <DayTimeline
          key={filter}
          plan={today}
          steps={steps.filter((step) => SHOWN[filter].includes(step.kind))}
          nextKey={next?.key}
          onToggle={(key, isDone) => toggleTask.mutate({ date: today.date, key, done: isDone })}
        />
      )}
      <AppText variant="caption" style={{ textAlign: 'center' }}>{today.content.disclaimer}</AppText>
    </Screen>
  );
}
