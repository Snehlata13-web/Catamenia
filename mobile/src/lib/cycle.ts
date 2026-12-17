import { addDays, daysBetween } from './dates';
import type { CycleStatus, PeriodEntry } from './types';

export type RangePhase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';
export type PhaseRange = { phase: RangePhase; start: number; end: number };

const LUTEAL_DAYS = 14;

/** Day ranges (1-based, inclusive) of each phase, mirroring the backend's phase calculation. */
export function phaseRanges(cycleLength: number, periodLength: number): PhaseRange[] {
  const ovulationDay = Math.max(periodLength + 2, cycleLength - LUTEAL_DAYS);
  return [
    { phase: 'menstrual' as const, start: 1, end: periodLength },
    { phase: 'follicular' as const, start: periodLength + 1, end: ovulationDay - 2 },
    { phase: 'ovulation' as const, start: ovulationDay - 1, end: ovulationDay + 1 },
    { phase: 'luteal' as const, start: ovulationDay + 2, end: cycleLength },
  ].filter((range) => range.end >= range.start);
}

export type DayMarker = 'period' | 'predicted' | 'fertile' | null;

/** Marks logged period days, plus predicted period and fertile days for the current and next cycles. */
export function buildDayMarkers(periods: PeriodEntry[], status: CycleStatus | undefined) {
  const markers = new Map<string, DayMarker>();
  for (const period of periods) {
    const length = period.endDate ? daysBetween(period.startDate, period.endDate) + 1 : status?.periodLength ?? 5;
    for (let i = 0; i < length; i++) markers.set(addDays(period.startDate, i), 'period');
  }
  if (!status?.lastPeriodStart) return markers;

  const ovulation = phaseRanges(status.cycleLength, status.periodLength).find((r) => r.phase === 'ovulation');
  for (let cycle = 0; cycle < 3; cycle++) {
    const cycleStart = addDays(status.lastPeriodStart, cycle * status.cycleLength);
    if (ovulation) {
      for (let day = ovulation.start; day <= ovulation.end; day++) {
        const key = addDays(cycleStart, day - 1);
        if (!markers.has(key)) markers.set(key, 'fertile');
      }
    }
    if (cycle === 0) continue;
    for (let i = 0; i < status.periodLength; i++) {
      const key = addDays(cycleStart, i);
      if (!markers.has(key)) markers.set(key, 'predicted');
    }
  }
  return markers;
}

export function daysUntil(dateKey: string | null, today: string) {
  return dateKey ? daysBetween(today, dateKey) : null;
}
