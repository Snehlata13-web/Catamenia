import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/components/BottomSheet';
import { periodCountdown } from '@/components/CycleHero';
import { DayPlanCard } from '@/components/DayPlanCard';
import { InsightStrip, PlanSheet, PlanTiles, type SheetKey } from '@/components/PlanTiles';
import { Screen } from '@/components/Screen';
import { WinterToggle } from '@/components/WinterToggle';
import { AppText, Button, Card, Enter, ErrorView, IconBubble, LoadingView, MiniRing, PressableScale } from '@/components/ui';
import { useCycleStatus, useGeneratePlan, useMe, useStreak, useTodayPlan, useToggleTask } from '@/hooks/useData';
import { formatLong, greeting, todayKey } from '@/lib/dates';
import { colors, fonts, phaseTheme, space, TAB_BAR_SPACE } from '@/lib/theme';
import type { CycleStatus, SafetyAlert } from '@/lib/types';

function StartDayCard({ onGenerate, generating, error }: { onGenerate: () => void; generating: boolean; error: string | null }) {
  return (
    <Card style={styles.start}>
      <AppText variant="tiny">your daily check-in</AppText>
      <AppText variant="hero" italic style={{ textAlign: 'center' }}>How are you{'\n'}feeling today?</AppText>
      <AppText variant="body" style={{ textAlign: 'center' }}>One minute, and your plan is ready.</AppText>
      {error ? <AppText variant="caption" color={colors.danger}>{error}</AppText> : null}
      <Button title="Begin check-in" icon="arrow-forward" onPress={() => router.push('/check-in')} style={{ alignSelf: 'stretch', marginTop: space.sm }} />
      <Button title="Skip for today" variant="ghost" size="sm" loading={generating} onPress={onGenerate} />
    </Card>
  );
}

function AlertBanner({ alerts }: { alerts: SafetyAlert[] }) {
  const [open, setOpen] = useState(false);
  if (alerts.length === 0) return null;
  const urgent = alerts.some((a) => a.level === 'urgent');
  return (
    <>
      <PressableScale onPress={() => setOpen(true)} accessibilityRole="button" scaleTo={0.98}>
        <Card tone={urgent ? colors.dangerSoft : colors.butterSoft} style={styles.alert}>
          <IconBubble icon={urgent ? 'medkit-outline' : 'information-circle-outline'} color={urgent ? colors.danger : colors.butterDeep} tone={colors.white} size={38} />
          <AppText variant="label" color={urgent ? colors.danger : colors.butterDeep} style={{ flex: 1 }}>{urgent ? 'Please check in with a doctor' : 'A gentle note about your cycle'}</AppText>
        </Card>
      </PressableScale>
      <BottomSheet open={open} onClose={() => setOpen(false)} eyebrow="health note" title="Worth a check" icon="medkit-outline" accent={colors.danger} tone={colors.dangerSoft}>
        {alerts.map((alert) => (
          <AppText key={alert.code} variant="body" style={styles.alertText}>{alert.message}</AppText>
        ))}
      </BottomSheet>
    </>
  );
}

/** Compact cycle summary under the greeting: a small ring with today's cycle day, the phase and the countdown. */
function PhasePill({ status }: { status: CycleStatus }) {
  const theme = phaseTheme[status.phase];
  const countdown = periodCountdown(status);
  const progress = status.dayOfCycle ? status.dayOfCycle / status.cycleLength : 0;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${theme.label}${status.dayOfCycle ? `, day ${status.dayOfCycle}` : ''}${countdown ? `, ${countdown}` : ''}. Open cycle`} onPress={() => router.navigate('/cycle')} scaleTo={0.97} style={styles.phase}>
      <MiniRing value={progress} color={theme.color} size={34} stroke={2.5}>
        <AppText style={[styles.phaseDay, { color: theme.color }]}>{status.dayOfCycle ?? '–'}</AppText>
      </MiniRing>
      <View>
        <AppText variant="title" italic color={theme.color} style={styles.phaseName}>{theme.label}</AppText>
        <AppText variant="caption" style={styles.phaseMeta}>{[theme.mood, countdown].filter(Boolean).join(' · ')}</AppText>
      </View>
      <Ionicons name="chevron-forward" size={14} color={colors.muted} style={{ marginLeft: 2 }} />
    </PressableScale>
  );
}

export default function TodayScreen() {
  const me = useMe();
  const cycle = useCycleStatus();
  const plan = useTodayPlan();
  const streak = useStreak();
  const generate = useGeneratePlan();
  const toggleTask = useToggleTask();
  const [sheet, setSheet] = useState<SheetKey>('meals');
  const [sheetOpen, setSheetOpen] = useState(false);

  const refresh = () => Promise.all([plan.refetch(), cycle.refetch(), streak.refetch()]);
  const firstName = me.data?.name.split(' ')[0] ?? '';

  if (plan.isPending || cycle.isPending) return <LoadingView label="preparing your day" />;
  if (plan.isError) return <ErrorView message={plan.error.message} onRetry={refresh} />;

  const todayPlan = plan.data;
  const phase = cycle.data?.phase ?? 'unknown';
  const onToggle = (key: string, done: boolean) => todayPlan && toggleTask.mutate({ date: todayPlan.date, key, done });
  const openSheet = (key: SheetKey) => {
    setSheet(key);
    setSheetOpen(true);
  };

  return (
    <Screen refreshing={plan.isRefetching} onRefresh={refresh} bottomInset={TAB_BAR_SPACE} aura={phaseTheme[phase].aura}>
      <Enter style={styles.header}>
        <View style={{ flex: 1 }}>
          <AppText variant="tiny">{formatLong(todayKey())}</AppText>
          <AppText variant="hero">{greeting()}, <AppText variant="hero" italic color={colors.primaryDeep}>{firstName || 'lovely'}</AppText></AppText>
          {cycle.data ? <View style={{ marginTop: space.sm }}><PhasePill status={cycle.data} /></View> : null}
        </View>
        <WinterToggle />
      </Enter>

      {todayPlan ? (
        <>
          <Enter index={1}><AlertBanner alerts={todayPlan.content.safetyAlerts} /></Enter>
          <Enter index={1}><DayPlanCard plan={todayPlan} streak={streak.data?.streak ?? 0} /></Enter>
        </>
      ) : null}


      {todayPlan ? (
        <>
          <Enter index={2}><PlanTiles plan={todayPlan} onOpen={openSheet} /></Enter>
          <Enter index={3}><InsightStrip plan={todayPlan} onPress={() => openSheet('insight')} /></Enter>
          <PlanSheet sheet={sheet} open={sheetOpen} plan={todayPlan} onClose={() => setSheetOpen(false)} onToggle={onToggle} />
        </>
      ) : (
        <Enter index={3}>
          <StartDayCard onGenerate={() => generate.mutate({})} generating={generate.isPending} error={generate.error?.message ?? null} />
        </Enter>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  phase: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start', paddingVertical: 6, paddingLeft: 6, paddingRight: 14, borderRadius: 999, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassBorder },
  phaseDay: { fontFamily: fonts.serif, fontSize: 15, lineHeight: 18 },
  phaseName: { fontSize: 18, lineHeight: 20 },
  phaseMeta: { fontSize: 11.5, lineHeight: 15 },
  start: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
  alert: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, shadowOpacity: 0 },
  alertText: { fontFamily: fonts.medium, paddingVertical: space.sm },
});
