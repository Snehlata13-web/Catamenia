const MS_PER_DAY = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toUtcMs(dateKey: string) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function fromParts(year: number, monthIndex: number, day: number) {
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
}

export function todayKey() {
  const now = new Date();
  return fromParts(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDays(dateKey: string, days: number) {
  return new Date(toUtcMs(dateKey) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

export function parts(dateKey: string) {
  const date = new Date(toUtcMs(dateKey));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate(), weekday: date.getUTCDay() };
}

export function formatShort(dateKey: string) {
  const { day, month } = parts(dateKey);
  return `${day} ${MONTHS[month]}`;
}

export function formatLong(dateKey: string) {
  const { day, month, weekday } = parts(dateKey);
  return `${WEEKDAYS[weekday]}, ${day} ${MONTHS[month]}`;
}

export function monthTitle(year: number, monthIndex: number) {
  return `${MONTHS[monthIndex]} ${year}`;
}

export function weekdayShort(dateKey: string) {
  return WEEKDAYS[parts(dateKey).weekday];
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Monday-first grid of date keys (null for padding cells) for a month. */
export function monthGrid(year: number, monthIndex: number) {
  const first = fromParts(year, monthIndex, 1);
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const leading = (parts(first).weekday + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(fromParts(year, monthIndex, day));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
