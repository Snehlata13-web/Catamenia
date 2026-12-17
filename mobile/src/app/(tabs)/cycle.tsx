import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MonthCalendar } from '@/components/Calendar';
import { CycleHero } from '@/components/CycleHero';
import { Screen } from '@/components/Screen';
import { AppText, Card, Enter, ErrorView, IconButton, LoadingView, Pill, PressableScale, SectionTitle } from '@/components/ui';
import { useCycleStatus, usePeriods } from '@/hooks/useData';
import { buildDayMarkers, phaseRanges, type RangePhase } from '@/lib/cycle';
import { daysBetween, formatShort, todayKey } from '@/lib/dates';
import { colors, fonts, phaseTheme, radius, space, TAB_BAR_SPACE } from '@/lib/theme';
import type { IconName } from '@/components/ui';
import type { PeriodEntry } from '@/lib/types';

const PHASE_GUIDE: Record<RangePhase, { eat: string; move: string; seeds: string }> = {
  menstrual: { eat: 'Iron: palak, chana, amla', move: 'Walks, gentle yoga', seeds: 'Start flax + pumpkin' },
  follicular: { eat: 'Protein & sprouts', move: 'Strength training', seeds: 'Keep flax + pumpkin' },
  ovulation: { eat: 'Fibre: salad, fruit', move: 'Your strongest days', seeds: 'Switch to sunflower + til' },
  luteal: { eat: 'Magnesium: peanuts', move: 'Light strength, stretch', seeds: 'Keep sunflower + til' },
};

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <AppText style={styles.statValue}>{value}</AppText>
      <AppText variant="tiny">{label}</AppText>
    </View>
  );
}

function GuideLine({ icon, text, color }: { icon: IconName; text: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <Ionicons name={icon} size={14} color={color} />
      <AppText variant="caption" color={colors.inkSoft} style={{ flex: 1 }}>{text}</AppText>
    </View>
  );
}

function PhaseCards({ cycleLength, periodLength, current }: { cycleLength: number; periodLength: number; current: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingHorizontal: space.xl }} style={{ marginHorizontal: -space.xl }}>
      {phaseRanges(cycleLength, periodLength).map((range, index) => {
        const theme = phaseTheme[range.phase];
        const guide = PHASE_GUIDE[range.phase];
        const isCurrent = range.phase === current;
        return (
          <View key={range.phase} style={[styles.phaseCard, { backgroundColor: theme.soft }, isCurrent && { borderColor: theme.color }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.phaseNumber, { color: theme.color }]}>{String(index + 1).padStart(2, '0')}</Text>
              {isCurrent ? <Pill label="now" color={colors.white} tone={theme.color} /> : null}
            </View>
            <View>
              <AppText variant="title" italic color={theme.color}>{theme.label}</AppText>
              <AppText variant="tiny">day {range.start}–{range.end}</AppText>
            </View>
            <View style={{ gap: 6 }}>
              <GuideLine icon="restaurant-outline" text={guide.eat} color={theme.color} />
              <GuideLine icon="body-outline" text={guide.move} color={theme.color} />
              <GuideLine icon="leaf-outline" text={guide.seeds} color={theme.color} />
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

function History({ periods, periodLength }: { periods: PeriodEntry[]; periodLength: number }) {
  if (periods.length === 0) return null;
  return (
    <View>
      <SectionTitle eyebrow="your log" title="History" />
      <View style={styles.timeline}>
        {periods.slice(0, 6).map((period, index) => {
          const length = period.endDate ? daysBetween(period.startDate, period.endDate) + 1 : null;
          const previous = periods[index + 1];
          const cycleLength = previous ? daysBetween(previous.startDate, period.startDate) : null;
          const ongoing = !period.endDate && daysBetween(period.startDate, todayKey()) < periodLength;
          const [day, month] = formatShort(period.startDate).split(' ');
          return (
            <PressableScale
              key={period.id}
              onPress={() => router.push({ pathname: '/log-period', params: { id: period.id } })}
              style={styles.entry}
              accessibilityRole="button"
              scaleTo={0.98}
            >
              <View style={styles.entryDate}>
                <AppText style={styles.entryDay}>{day}</AppText>
                <AppText variant="tiny">{month}</AppText>
              </View>
              <View style={styles.entryLine}>
                <View style={styles.entryDot} />
                {index < Math.min(periods.length, 6) - 1 ? <View style={styles.entryRail} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: space.lg }}>
                <AppText variant="title" italic style={{ fontSize: 22, lineHeight: 26 }}>{ongoing ? 'Ongoing' : length ? `${length} days` : 'Period'}</AppText>
                <AppText variant="caption">{period.endDate ? `until ${formatShort(period.endDate)}` : 'tap to add an end date'}{cycleLength ? ` · ${cycleLength}-day cycle` : ''}</AppText>
              </View>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

export default function CycleScreen() {
  const cycle = useCycleStatus();
  const periods = usePeriods();
  const markers = useMemo(() => buildDayMarkers(periods.data ?? [], cycle.data), [periods.data, cycle.data]);

  if (cycle.isPending || periods.isPending) return <LoadingView />;
  if (cycle.isError || periods.isError) {
    return <ErrorView message={(cycle.error ?? periods.error)!.message} onRetry={() => Promise.all([cycle.refetch(), periods.refetch()])} />;
  }

  const status = cycle.data;
  const daysToPeriod = status.nextPeriodExpected ? Math.max(0, daysBetween(todayKey(), status.nextPeriodExpected)) : null;
  return (
    <Screen
      eyebrow="your rhythm"
      title="Cycle"
      headerRight={<IconButton icon="add" label="Log period" onPress={() => router.push('/log-period')} tone={colors.ink} color={colors.background} />}
      refreshing={cycle.isRefetching}
      onRefresh={() => Promise.all([cycle.refetch(), periods.refetch()])}
      bottomInset={TAB_BAR_SPACE}
      aura={phaseTheme[status.phase].aura}
    >
      <Enter><CycleHero status={status} size={260} /></Enter>
      <Enter index={1}>
        <Card style={styles.stats}>
          <Stat value={`${status.cycleLength}`} label="cycle" />
          <View style={styles.statDivider} />
          <Stat value={`${status.periodLength}`} label="period" />
          <View style={styles.statDivider} />
          <Stat value={daysToPeriod == null ? '—' : `${daysToPeriod}`} label="days left" />
        </Card>
      </Enter>
      {status.isIrregular ? (
        <Enter index={2}>
          <Card tone={colors.peachSoft} style={styles.irregular}>
            <Ionicons name="pulse-outline" size={18} color={colors.peachDeep} />
            <AppText variant="label" color={colors.peachDeep} style={{ flex: 1 }}>Your recent cycles look irregular</AppText>
          </Card>
        </Enter>
      ) : null}
      <Enter index={2}>
        <Card>
          <MonthCalendar markers={markers} />
        </Card>
      </Enter>
      <Enter index={3}>
        <SectionTitle eyebrow="what your body asks for" title="Four seasons" />
        <PhaseCards cycleLength={status.cycleLength} periodLength={status.periodLength} current={status.phase} />
      </Enter>
      <Enter index={4}><History periods={periods.data} periodLength={status.periodLength} /></Enter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.lg },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 40, color: colors.ink },
  statDivider: { width: 1, height: 34, backgroundColor: colors.line },
  irregular: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, shadowOpacity: 0 },
  phaseCard: { width: 200, borderRadius: radius.lg, padding: space.lg, gap: space.md, borderWidth: 1.5, borderColor: 'transparent' },
  phaseNumber: { fontFamily: fonts.serifItalic, fontSize: 26 },
  timeline: { paddingTop: space.xs },
  entry: { flexDirection: 'row', gap: space.md },
  entryDate: { width: 44, alignItems: 'flex-end' },
  entryDay: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 32, color: colors.ink },
  entryLine: { width: 14, alignItems: 'center', paddingTop: 10 },
  entryDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.primarySoft },
  entryRail: { flex: 1, width: 1, backgroundColor: colors.line, marginTop: 4 },
});
