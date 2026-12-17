import { ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { getDb, TABLE } from '../db/index.js';
import { daysBetween, toDateKey } from '../utils/dates.js';
import { getCycleStatusFor } from './cycleService.js';
import { DEFAULT_PROFILE } from './userService.js';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_BATCH_LIMIT = 100;
// The job runs every 30 minutes; each user gets one morning nudge in this local hour.
const MORNING_HOUR = 8;
const PERIOD_HEADS_UP_DAYS = 2;

function localHour(now, timeZone) {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(now));
}

async function usersWithPushTokens() {
  const users = [];
  let ExclusiveStartKey;
  do {
    const page = await getDb().send(
      new ScanCommand({
        TableName: TABLE(),
        FilterExpression: 'sk = :profile AND size(pushTokens) > :none',
        ExpressionAttributeValues: { ':profile': 'PROFILE', ':none': 0 },
        ProjectionExpression: 'pk, sk, id, profile, pushTokens, lastReminderDate',
        ExclusiveStartKey,
      }),
    );
    users.push(...page.Items);
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return users;
}

/** The period heads-up replaces the daily nudge when her period is due within two days. */
export function reminderFor({ cycleStatus, today }) {
  const daysToPeriod = cycleStatus.nextPeriodExpected ? daysBetween(today, cycleStatus.nextPeriodExpected) : null;
  if (daysToPeriod !== null && daysToPeriod >= 0 && daysToPeriod <= PERIOD_HEADS_UP_DAYS) {
    const when = daysToPeriod === 0 ? 'today' : daysToPeriod === 1 ? 'tomorrow' : `in about ${daysToPeriod} days`;
    return { title: 'A gentle heads-up', body: `Your period may start ${when}. Keep a pad handy and go easy on yourself.` };
  }
  return { title: 'Good morning', body: 'Your plan for today is ready: one minute to check in.' };
}

async function sendPush(messages) {
  const tickets = [];
  for (let i = 0; i < messages.length; i += EXPO_BATCH_LIMIT) {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages.slice(i, i + EXPO_BATCH_LIMIT)),
    });
    if (!response.ok) throw new Error(`Expo push failed with ${response.status}`);
    tickets.push(...(await response.json()).data);
  }
  return tickets;
}

async function markSent(user, today, deadTokens) {
  await getDb().send(
    new UpdateCommand({
      TableName: TABLE(),
      Key: { pk: user.pk, sk: user.sk },
      UpdateExpression: 'SET lastReminderDate = :today, pushTokens = :tokens',
      ExpressionAttributeValues: { ':today': today, ':tokens': user.pushTokens.filter((token) => !deadTokens.has(token)) },
    }),
  );
}

/**
 * Sends each user with reminders on one morning push (8 am in her timezone), at most once a day.
 * Phones that uninstalled the app are dropped from her tokens.
 */
export async function sendDueReminders(now = new Date()) {
  const due = [];
  for (const user of await usersWithPushTokens()) {
    const profile = { ...DEFAULT_PROFILE, ...user.profile };
    const today = toDateKey(now, profile.timezone);
    if (!profile.remindersEnabled || user.lastReminderDate === today || localHour(now, profile.timezone) !== MORNING_HOUR) continue;
    const cycleStatus = await getCycleStatusFor({ userId: user.id, profile, today });
    due.push({ user, today, message: reminderFor({ cycleStatus, today }) });
  }

  const messages = due.flatMap(({ user, message }) => user.pushTokens.map((to) => ({ to, sound: 'default', ...message })));
  const tickets = await sendPush(messages);
  const deadTokens = new Set(messages.filter((_, i) => tickets[i]?.details?.error === 'DeviceNotRegistered').map((message) => message.to));
  for (const { user, today } of due) await markSent(user, today, deadTokens);
  return { users: due.length, messages: messages.length };
}
