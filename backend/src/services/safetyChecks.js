const NO_PERIOD_URGENT_DAYS = 90;
const LATE_ADVICE_DAYS = 7;
const MAX_TYPICAL_PERIOD_DAYS = 7;

/** Medical red flags the app must surface instead of only giving lifestyle tips. */
export function checkSafety({ cycleStatus, symptoms = [] }) {
  const alerts = [];
  const symptomSet = new Set(symptoms);
  const daysSinceLastPeriod = cycleStatus.dayOfCycle == null ? null : cycleStatus.dayOfCycle - 1;

  if (daysSinceLastPeriod != null && daysSinceLastPeriod >= NO_PERIOD_URGENT_DAYS) {
    alerts.push({
      level: 'urgent',
      code: 'no_period_90_days',
      message: `It has been ${daysSinceLastPeriod} days since your last period. Please see a gynaecologist soon.`,
    });
  } else if (cycleStatus.daysLate > LATE_ADVICE_DAYS) {
    alerts.push({
      level: 'advice',
      code: 'period_late',
      message: `Your period is about ${cycleStatus.daysLate} days late. If there is any chance of pregnancy, take a test. If it happens often, check with a gynaecologist.`,
    });
  }

  if (cycleStatus.isIrregular) {
    alerts.push({
      level: 'advice',
      code: 'irregular_cycles',
      message: 'Your recent cycles are irregular (shorter than 21 or longer than 35 days, or changing a lot). A gynaecologist check-up is a good idea.',
    });
  }

  if (cycleStatus.periodLength > MAX_TYPICAL_PERIOD_DAYS) {
    alerts.push({
      level: 'advice',
      code: 'long_periods',
      message: `Your periods last about ${cycleStatus.periodLength} days. Periods longer than 7 days should be checked by a doctor.`,
    });
  }

  if (symptomSet.has('heavy_bleeding') || symptomSet.has('severe_pain')) {
    alerts.push({
      level: 'urgent',
      code: 'heavy_bleeding_or_severe_pain',
      message: 'Very heavy bleeding or severe pain needs a doctor. Please do not wait it out.',
    });
  }

  if (symptomSet.has('low_mood')) {
    alerts.push({
      level: 'advice',
      code: 'low_mood',
      message: 'Feeling low is common with hormonal changes, but you do not have to handle it alone. Talk to someone you trust or a counsellor if it lasts.',
    });
  }

  return alerts;
}
