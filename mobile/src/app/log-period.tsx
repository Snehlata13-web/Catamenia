import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { MonthCalendar } from '@/components/Calendar';
import { Screen } from '@/components/Screen';
import { AppText, Button, Card, ChoiceTile, haptic, type IconName } from '@/components/ui';
import { useAddPeriod, useDeletePeriod, usePeriods, useUpdatePeriod } from '@/hooks/useData';
import { daysBetween, formatShort, todayKey } from '@/lib/dates';
import { colors, fonts, space } from '@/lib/theme';
import type { PeriodEntry } from '@/lib/types';

const FLOWS: { value: NonNullable<PeriodEntry['flow']>; label: string; icon: IconName }[] = [
  { value: 'light', label: 'Light', icon: 'water-outline' },
  { value: 'medium', label: 'Medium', icon: 'water' },
  { value: 'heavy', label: 'Heavy', icon: 'rainy-outline' },
];
const MAX_PERIOD_DAYS = 15;

function SummaryItem({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <View style={styles.summaryItem}>
      <AppText variant="tiny">{label}</AppText>
      <AppText style={[styles.summaryValue, muted && { color: colors.muted }]}>{value}</AppText>
    </View>
  );
}

export default function LogPeriodScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const periods = usePeriods();
  const existing = periods.data?.find((period) => period.id === id);
  const addPeriod = useAddPeriod();
  const updatePeriod = useUpdatePeriod();
  const deletePeriod = useDeletePeriod();

  const [start, setStart] = useState<string | null>(existing?.startDate ?? null);
  const [end, setEnd] = useState<string | null>(existing?.endDate ?? null);
  const [flow, setFlow] = useState<PeriodEntry['flow']>(existing?.flow ?? null);

  // First tap sets the start; a later tap within 15 days sets the end; anything else restarts.
  const selectDay = (day: string) => {
    if (!start || end || day < start || daysBetween(start, day) >= MAX_PERIOD_DAYS) {
      setStart(day);
      setEnd(null);
    } else {
      setEnd(day === start ? null : day);
    }
  };

  const mutation = existing ? updatePeriod : addPeriod;
  const error = addPeriod.error ?? updatePeriod.error ?? deletePeriod.error;
  const done = () => {
    haptic('success');
    router.back();
  };
  const save = () => {
    if (!start) return;
    const changes = { startDate: start, endDate: end, flow };
    if (existing) updatePeriod.mutate({ id: existing.id, changes }, { onSuccess: done });
    else addPeriod.mutate(changes, { onSuccess: done });
  };

  return (
    <Screen
      back
      eyebrow={existing ? 'edit' : 'log'}
      title="Your period"
      aura={[colors.blush, colors.peach, colors.lavender]}
      footer={
        <View style={{ gap: space.xs }}>
          {error ? <AppText variant="caption" color={colors.danger}>{error.message}</AppText> : null}
          <Button title="Save" icon="checkmark" onPress={save} loading={mutation.isPending} disabled={!start} />
          {existing ? <Button title="Delete this entry" variant="ghost" size="sm" loading={deletePeriod.isPending} onPress={() => deletePeriod.mutate(existing.id, { onSuccess: () => router.back() })} /> : null}
        </View>
      }
    >
      <Card>
        <MonthCalendar selectedStart={start} selectedEnd={end} onSelect={selectDay} maxDate={todayKey()} initialMonth={existing?.startDate} />
      </Card>
      <Animated.View key={`${start}-${end}`} entering={FadeIn.duration(250)}>
        <Card style={styles.summary}>
          <SummaryItem label="started" value={start ? formatShort(start) : '—'} muted={!start} />
          <View style={styles.divider} />
          <SummaryItem label="ended" value={end ? formatShort(end) : '—'} muted={!end} />
          <View style={styles.divider} />
          <SummaryItem label="days" value={start && end ? `${daysBetween(start, end) + 1}` : '—'} muted={!(start && end)} />
        </Card>
      </Animated.View>
      <AppText variant="tiny">flow</AppText>
      <View style={styles.tiles}>
        {FLOWS.map((option) => (
          <ChoiceTile key={option.value} icon={option.icon} label={option.label} selected={flow === option.value} onPress={() => setFlow(flow === option.value ? null : option.value)} color={colors.primary} style={{ minHeight: 100 }} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.lg },
  summaryItem: { flex: 1, alignItems: 'center', gap: 2 },
  summaryValue: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 30, color: colors.ink },
  divider: { width: 1, height: 30, backgroundColor: colors.line },
  tiles: { flexDirection: 'row', gap: space.md },
});
