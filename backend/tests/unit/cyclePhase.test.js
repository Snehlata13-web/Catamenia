import { describe, expect, it } from 'vitest';
import { calculateCycleStatus } from '../../src/services/cyclePhase.js';

const status = (periods, today, profile = {}) =>
  calculateCycleStatus({ periods, avgCycleLength: 28, avgPeriodLength: 5, today, ...profile });

describe('calculateCycleStatus', () => {
  it('returns unknown when no period is logged', () => {
    const result = status([], '2026-12-11');
    expect(result).toMatchObject({ phase: 'unknown', dayOfCycle: null, basis: 'none', nextPeriodExpected: null });
  });

  it('is menstrual during a logged period and follicular right after it ends', () => {
    const periods = [{ startDate: '2026-12-02', endDate: '2026-12-06' }];
    expect(status(periods, '2026-12-04')).toMatchObject({ phase: 'menstrual', dayOfCycle: 3 });
    expect(status(periods, '2026-12-07')).toMatchObject({ phase: 'follicular', dayOfCycle: 6 });
  });

  it('uses the average period length while a period has no end date yet', () => {
    const periods = [{ startDate: '2026-12-01' }];
    expect(status(periods, '2026-12-05').phase).toBe('menstrual');
    expect(status(periods, '2026-12-06').phase).toBe('follicular');
  });

  it('ends menstrual early when the logged period ended before the average length', () => {
    const periods = [{ startDate: '2026-12-01', endDate: '2026-12-03' }];
    expect(status(periods, '2026-12-04').phase).toBe('follicular');
  });

  it.each([
    [12, 'follicular'],
    [13, 'ovulation'],
    [15, 'ovulation'],
    [16, 'luteal'],
    [28, 'luteal'],
    [35, 'luteal'],
    [36, 'irregular'],
  ])('day %i of a 28-day cycle is %s', (day, phase) => {
    const start = '2026-11-01';
    const today = new Date(Date.UTC(2026, 10, day)).toISOString().slice(0, 10);
    expect(status([{ startDate: start, endDate: '2026-11-05' }], today)).toMatchObject({ phase, dayOfCycle: day });
  });

  it('reports days late after the expected period date', () => {
    const result = status([{ startDate: '2026-11-01', endDate: '2026-11-05' }], '2026-12-04');
    expect(result.nextPeriodExpected).toBe('2026-11-29');
    expect(result.daysLate).toBe(5);
  });

  it('averages cycle length from history and flags regular cycles', () => {
    const periods = [
      { startDate: '2026-12-02', endDate: '2026-12-06' },
      { startDate: '2026-11-03', endDate: '2026-11-07' },
      { startDate: '2026-10-05', endDate: '2026-10-09' },
    ];
    expect(status(periods, '2026-12-11')).toMatchObject({ cycleLength: 29, basis: 'history', isIrregular: false });
  });

  it('flags irregular history when cycles are long or vary a lot', () => {
    const periods = [{ startDate: '2026-12-01' }, { startDate: '2026-10-22' }, { startDate: '2026-09-27' }];
    expect(status(periods, '2026-12-05').isIrregular).toBe(true);
  });

  it('ignores period entries dated after today', () => {
    const result = status([{ startDate: '2026-12-20' }, { startDate: '2026-12-01', endDate: '2026-12-05' }], '2026-12-11');
    expect(result.lastPeriodStart).toBe('2026-12-01');
  });

  it('handles short cycles without an empty ovulation window', () => {
    const result = status([{ startDate: '2026-12-01', endDate: '2026-12-05' }], '2026-12-07', { avgCycleLength: 21 });
    expect(result.phase).toBe('ovulation');
  });
});
