import { DEFAULT_CYCLE_LENGTH, DEFAULT_PERIOD_LENGTH } from '../constants.js';
import { addDays, daysBetween } from '../utils/dates.js';

const LUTEAL_PHASE_DAYS = 14;
const LATE_TOLERANCE_DAYS = 7;
const RECENT_CYCLES_FOR_AVERAGE = 6;
const TYPICAL_CYCLE_RANGE = { min: 21, max: 35 };
const MAX_CYCLE_VARIATION_DAYS = 7;

function recentCycleLengths(periodsNewestFirst) {
  const lengths = [];
  for (let i = 0; i < periodsNewestFirst.length - 1 && lengths.length < RECENT_CYCLES_FOR_AVERAGE; i++) {
    lengths.push(daysBetween(periodsNewestFirst[i + 1].startDate, periodsNewestFirst[i].startDate));
  }
  return lengths;
}

function average(numbers) {
  return Math.round(numbers.reduce((sum, n) => sum + n, 0) / numbers.length);
}

function isIrregularHistory(cycleLengths) {
  if (cycleLengths.length === 0) return false;
  const outOfRange = cycleLengths.some((n) => n < TYPICAL_CYCLE_RANGE.min || n > TYPICAL_CYCLE_RANGE.max);
  const variation = Math.max(...cycleLengths) - Math.min(...cycleLengths);
  return outOfRange || variation > MAX_CYCLE_VARIATION_DAYS;
}

function estimatePeriodLength(periodsNewestFirst, fallback) {
  const completed = periodsNewestFirst.filter((p) => p.endDate);
  if (completed.length === 0) return fallback;
  return average(completed.slice(0, RECENT_CYCLES_FOR_AVERAGE).map((p) => daysBetween(p.startDate, p.endDate) + 1));
}

function phaseForDay({ dayOfCycle, cycleLength, periodLength, lastPeriod, today }) {
  const periodStillOpen = !lastPeriod.endDate && dayOfCycle <= periodLength;
  const withinLoggedPeriod = lastPeriod.endDate && today <= lastPeriod.endDate;
  if (periodStillOpen || withinLoggedPeriod) return 'menstrual';

  const ovulationDay = Math.max(periodLength + 2, cycleLength - LUTEAL_PHASE_DAYS);
  if (dayOfCycle < ovulationDay - 1) return 'follicular';
  if (dayOfCycle <= ovulationDay + 1) return 'ovulation';
  if (dayOfCycle <= cycleLength + LATE_TOLERANCE_DAYS) return 'luteal';
  return 'irregular';
}

/**
 * Works out where the user is in her cycle from logged period start dates (newest first).
 * Falls back to the profile's average cycle/period length when there is not enough history.
 */
export function calculateCycleStatus({ periods, avgCycleLength, avgPeriodLength, today }) {
  const profileCycleLength = avgCycleLength ?? DEFAULT_CYCLE_LENGTH;
  const profilePeriodLength = avgPeriodLength ?? DEFAULT_PERIOD_LENGTH;
  const periodsNewestFirst = [...periods]
    .filter((p) => p.startDate <= today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  if (periodsNewestFirst.length === 0) {
    return {
      phase: 'unknown',
      dayOfCycle: null,
      cycleLength: profileCycleLength,
      periodLength: profilePeriodLength,
      lastPeriodStart: null,
      nextPeriodExpected: null,
      daysLate: 0,
      isIrregular: false,
      basis: 'none',
    };
  }

  const cycleLengths = recentCycleLengths(periodsNewestFirst);
  const cycleLength = cycleLengths.length > 0 ? average(cycleLengths) : profileCycleLength;
  const periodLength = estimatePeriodLength(periodsNewestFirst, profilePeriodLength);
  const lastPeriod = periodsNewestFirst[0];
  const dayOfCycle = daysBetween(lastPeriod.startDate, today) + 1;

  return {
    phase: phaseForDay({ dayOfCycle, cycleLength, periodLength, lastPeriod, today }),
    dayOfCycle,
    cycleLength,
    periodLength,
    lastPeriodStart: lastPeriod.startDate,
    nextPeriodExpected: addDays(lastPeriod.startDate, cycleLength),
    daysLate: Math.max(0, dayOfCycle - 1 - cycleLength),
    isIrregular: isIrregularHistory(cycleLengths),
    basis: cycleLengths.length > 0 ? 'history' : 'profile',
  };
}
