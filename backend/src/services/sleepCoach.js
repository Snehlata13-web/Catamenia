const MIN_HEALTHY_SLEEP_HOURS = 7;
const LATEST_AFTER_MIDNIGHT_HOUR = 5;
const BEDTIME_SHIFT_MINUTES = 30;

function parseBedtime(bedtime) {
  if (!bedtime) return null;
  const [hours, minutes] = bedtime.split(':').map(Number);
  return { hours, minutes };
}

function isAfterMidnight({ hours }) {
  return hours < LATEST_AFTER_MIDNIGHT_HOUR;
}

function shiftEarlier({ hours, minutes }, byMinutes) {
  const total = (hours * 60 + minutes - byMinutes + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** One small, realistic sleep habit for tonight, based on yesterday's log. */
export function chooseSleepFix({ log, eveningCaffeine }) {
  const bedtime = parseBedtime(log?.bedtime);

  if (bedtime && isAfterMidnight(bedtime)) {
    const target = shiftEarlier(bedtime, BEDTIME_SHIFT_MINUTES);
    return {
      habit: `Lights off by ${target} tonight (30 minutes earlier than last night). Put your phone across the room 30 minutes before that.`,
      why: 'Shifting bedtime gradually works better than a big jump, and late nights raise cortisol and sugar cravings.',
    };
  }
  if (log?.stress === 'high') {
    return {
      habit: 'In bed, do 4-7-8 breathing 4 times: breathe in for 4 counts, hold for 7, breathe out slowly for 8.',
      why: 'It calms the stress response so you fall asleep faster.',
    };
  }
  if (eveningCaffeine) {
    return {
      habit: 'No chai or coffee after 4 PM today. Try warm haldi milk or pudina tea in the evening instead.',
      why: 'Caffeine stays in your body for 6+ hours and makes sleep lighter.',
    };
  }
  if (log?.sleepHours != null && log.sleepHours < MIN_HEALTHY_SLEEP_HOURS) {
    return {
      habit: 'Stop screens 30 minutes before bed and keep the room dark and cool.',
      why: `You slept ${log.sleepHours} hours; aim for 7-8 hours so your hormones can reset overnight.`,
    };
  }
  return {
    habit: 'Keep the same sleep and wake time as last night, even on weekends.',
    why: 'A steady routine keeps your hormones and cycle more regular.',
  };
}
