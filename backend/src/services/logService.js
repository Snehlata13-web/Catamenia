import { DeleteCommand, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { getDb, queryItems, TABLE, userKey } from '../db/index.js';
import { addDays } from '../utils/dates.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { getTodayForUser } from './userService.js';

const DEFAULT_HISTORY_DAYS = 30;
// A plan uses the latest check-in from the last 2 days (usually "yesterday's" log).
const RECENT_LOG_WINDOW_DAYS = 2;
const LOG_PREFIX = 'LOG#';
const LOG_FIELDS = ['sleepHours', 'bedtime', 'energy', 'stress', 'mood', 'symptoms', 'activityMinutes', 'activityNote', 'mealsEaten', 'waterGlasses', 'notes'];
const LIST_FIELDS = new Set(['symptoms', 'mealsEaten']);

const logKey = (userId, date) => ({ pk: userKey(userId), sk: `${LOG_PREFIX}${date}` });

/** Fields never filled in come back as null (or an empty list), like an empty form. */
function toLogResponse(item) {
  const fields = Object.fromEntries(LOG_FIELDS.map((field) => [field, item[field] ?? (LIST_FIELDS.has(field) ? [] : null)]));
  return { date: item.logDate, ...fields, createdAt: item.createdAt, updatedAt: item.updatedAt };
}

/** Saves the given fields for a date, keeping any fields of an earlier check-in that are not sent again. */
export async function upsertLog(userId, date, fields) {
  if (date > (await getTodayForUser(userId))) throw badRequest('Cannot log a future date');
  const now = new Date().toISOString();
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  const names = Object.fromEntries(entries.map(([field], index) => [`#f${index}`, field]));
  const values = Object.fromEntries(entries.map(([, value], index) => [`:v${index}`, value]));
  const sets = entries.map((_, index) => `#f${index} = :v${index}`);
  const { Attributes: item } = await getDb().send(
    new UpdateCommand({
      TableName: TABLE(),
      Key: logKey(userId, date),
      UpdateExpression: `SET ${[...sets, 'logDate = :date', 'updatedAt = :now', 'createdAt = if_not_exists(createdAt, :now)'].join(', ')}`,
      ExpressionAttributeNames: entries.length ? names : undefined,
      ExpressionAttributeValues: { ...values, ':date': date, ':now': now },
      ReturnValues: 'ALL_NEW',
    }),
  );
  return toLogResponse(item);
}

export async function getLog(userId, date) {
  const { Item: item } = await getDb().send(new GetCommand({ TableName: TABLE(), Key: logKey(userId, date) }));
  if (!item) throw notFound('No log for this date');
  return toLogResponse(item);
}

async function logsBetween(userId, from, to, options = {}) {
  const items = await queryItems(userKey(userId), { from: `${LOG_PREFIX}${from}`, to: `${LOG_PREFIX}${to}`, descending: true, ...options });
  return items.map(toLogResponse);
}

export async function listLogs(userId, { from, to }) {
  const end = to ?? (await getTodayForUser(userId));
  const start = from ?? addDays(end, -(DEFAULT_HISTORY_DAYS - 1));
  return logsBetween(userId, start, end);
}

export async function deleteLog(userId, date) {
  try {
    await getDb().send(new DeleteCommand({ TableName: TABLE(), Key: logKey(userId, date), ConditionExpression: 'attribute_exists(pk)' }));
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') throw notFound('No log for this date');
    throw error;
  }
}

export async function findRecentLog(userId, today) {
  const [log] = await logsBetween(userId, addDays(today, -RECENT_LOG_WINDOW_DAYS), today, { limit: 1 });
  return log ?? null;
}
