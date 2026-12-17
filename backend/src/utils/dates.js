export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Calendar date ("YYYY-MM-DD") of the given instant in the user's timezone. */
export function toDateKey(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function dateKeyToUtcMs(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

export function isValidDateKey(dateKey) {
  if (!DATE_KEY_PATTERN.test(dateKey)) return false;
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(dateKeyToUtcMs(dateKey));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function daysBetween(fromKey, toKey) {
  return Math.round((dateKeyToUtcMs(toKey) - dateKeyToUtcMs(fromKey)) / MS_PER_DAY);
}

export function addDays(dateKey, days) {
  return new Date(dateKeyToUtcMs(dateKey) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

export function weekdayOf(dateKey) {
  return WEEKDAYS[new Date(dateKeyToUtcMs(dateKey)).getUTCDay()];
}
