import { describe, expect, it } from 'vitest';
import { CYCLE_PHASES } from '../../src/constants.js';
import { chooseHealthTips } from '../../src/services/healthTips.js';
import { checkSafety } from '../../src/services/safetyChecks.js';
import { chooseSleepFix } from '../../src/services/sleepCoach.js';
import { planWorkout } from '../../src/services/workoutPlanner.js';

describe('planWorkout', () => {
  it.each(CYCLE_PHASES)('fits the %s routine into the available minutes', (phase) => {
    for (const minutes of [15, 20, 25]) {
      const workout = planWorkout({ phase, minutes, energy: 'moderate' });
      expect(workout.totalMinutes).toBeLessThanOrEqual(minutes);
      expect(workout.exercises.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps the menstrual phase gentle', () => {
    const names = planWorkout({ phase: 'menstrual', minutes: 20 }).exercises.map((e) => e.id);
    expect(names).not.toContain('squats');
    expect(names).toContain('childs_pose');
  });

  it('reduces sets when energy is low', () => {
    const workout = planWorkout({ phase: 'follicular', minutes: 25, energy: 'low' });
    expect(workout.exercises.find((e) => e.id === 'squats').prescription).toMatch(/^2 sets/);
    expect(workout.lowEnergyNote).toBeTruthy();
  });

  it('adds a breathing exercise on high-stress days', () => {
    const ids = planWorkout({ phase: 'luteal', minutes: 25, stress: 'high' }).exercises.map((e) => e.id);
    expect(ids).toContain('bhramari');
  });

  it('moves walks indoors in winter mode', () => {
    const summer = planWorkout({ phase: 'menstrual', minutes: 20, space: 'terrace' });
    const winter = planWorkout({ phase: 'menstrual', minutes: 20, space: 'terrace', winter: true });
    expect(summer.exercises.map((e) => e.id)).toContain('slow_walk');
    expect(winter.exercises.map((e) => e.id)).toContain('indoor_walk');
    expect(winter.exercises.map((e) => e.id)).not.toContain('slow_walk');
    expect(winter.spaceNote).toMatch(/indoors/);
    expect(winter.totalMinutes).toBe(summer.totalMinutes);
    expect(planWorkout({ phase: 'irregular', minutes: 20, winter: true }).exercises[0].id).toBe('march_in_place');
  });
});

describe('chooseHealthTips', () => {
  it('gives everyday tips, and winter versions in winter mode', () => {
    const normal = chooseHealthTips({ phase: 'follicular' });
    const winter = chooseHealthTips({ phase: 'follicular', winter: true });
    expect(normal.map((t) => t.id)).toEqual(['water', 'sun', 'breaks']);
    expect(winter.map((t) => t.id)).toEqual(['water', 'sun', 'food', 'air']);
    expect(winter[0].text).toMatch(/warm water/);
  });

  it('leads with warmth on period days or with cramps', () => {
    expect(chooseHealthTips({ phase: 'menstrual' })[0].id).toBe('cramps');
    expect(chooseHealthTips({ phase: 'luteal', symptoms: ['cramps'], winter: true })[0].title).toMatch(/warm/i);
  });
});

describe('chooseSleepFix', () => {
  it('moves an after-midnight bedtime 30 minutes earlier', () => {
    expect(chooseSleepFix({ log: { bedtime: '00:15' } }).habit).toContain('23:45');
    expect(chooseSleepFix({ log: { bedtime: '02:00' } }).habit).toContain('01:30');
  });

  it('suggests breathing when stress is high, then caffeine and screen fixes', () => {
    expect(chooseSleepFix({ log: { bedtime: '22:30', stress: 'high' } }).habit).toMatch(/4-7-8/);
    expect(chooseSleepFix({ log: { stress: 'low' }, eveningCaffeine: true }).habit).toMatch(/4 PM/);
    expect(chooseSleepFix({ log: { sleepHours: 5.5 } }).why).toMatch(/5.5 hours/);
  });

  it('works without a log', () => {
    expect(chooseSleepFix({ log: null }).habit).toMatch(/same sleep and wake time/);
  });
});

describe('checkSafety', () => {
  const regular = { dayOfCycle: 10, daysLate: 0, isIrregular: false, periodLength: 5 };
  const codes = (alerts) => alerts.map((a) => a.code);

  it('has no alerts for a regular cycle', () => {
    expect(checkSafety({ cycleStatus: regular })).toEqual([]);
  });

  it('raises an urgent alert after 90 days without a period', () => {
    const alerts = checkSafety({ cycleStatus: { ...regular, dayOfCycle: 95, daysLate: 66 } });
    expect(alerts).toContainEqual(expect.objectContaining({ code: 'no_period_90_days', level: 'urgent' }));
    expect(codes(alerts)).not.toContain('period_late');
  });

  it('advises on late, irregular and long periods', () => {
    const alerts = checkSafety({ cycleStatus: { dayOfCycle: 40, daysLate: 11, isIrregular: true, periodLength: 9 } });
    expect(codes(alerts)).toEqual(['period_late', 'irregular_cycles', 'long_periods']);
  });

  it('flags heavy bleeding, severe pain and low mood', () => {
    const alerts = checkSafety({ cycleStatus: regular, symptoms: ['heavy_bleeding', 'low_mood'] });
    expect(codes(alerts)).toEqual(['heavy_bleeding_or_severe_pain', 'low_mood']);
  });

  it('does not alert when the cycle is unknown', () => {
    expect(checkSafety({ cycleStatus: { dayOfCycle: null, daysLate: 0, isIrregular: false, periodLength: 5 } })).toEqual([]);
  });
});
