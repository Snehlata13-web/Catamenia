import { randomUUID } from 'node:crypto';
import { DeleteCommand, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { getDb, queryItems, TABLE, userKey } from '../db/index.js';
import { daysBetween, toDateKey } from '../utils/dates.js';
import { badRequest, conflict, notFound } from '../utils/httpError.js';
import { calculateCycleStatus } from './cyclePhase.js';
import { getTodayForUser, getUserWithProfile } from './userService.js';

const MAX_PERIOD_DAYS = 15;
const MIN_DAYS_BETWEEN_PERIOD_STARTS = 14;
const PERIOD_HISTORY_LIMIT = 24;
const PERIOD_PREFIX = 'PERIOD#';

const periodKey = (userId, periodId) => ({ pk: userKey(userId), sk: `${PERIOD_PREFIX}${periodId}` });

function toPeriodResponse({ id, startDate, endDate = null, flow = null, notes = null, createdAt, updatedAt }) {
  return { id, startDate, endDate, flow, notes, createdAt, updatedAt };
}

function assertValidPeriodDates({ startDate, endDate }, today) {
  if (startDate > today) throw badRequest('Period start date cannot be in the future');
  if (!endDate) return;
  if (endDate < startDate) throw badRequest('Period end date must be on or after the start date');
  if (endDate > today) throw badRequest('Period end date cannot be in the future');
  if (daysBetween(startDate, endDate) + 1 > MAX_PERIOD_DAYS) {
    throw badRequest(`A period cannot be longer than ${MAX_PERIOD_DAYS} days`);
  }
}

function assertNotTooCloseToOtherPeriods(startDate, otherPeriods) {
  const tooClose = otherPeriods.find(
    (p) => Math.abs(daysBetween(p.startDate, startDate)) < MIN_DAYS_BETWEEN_PERIOD_STARTS,
  );
  if (tooClose) throw conflict(`A period starting on ${tooClose.startDate} is already logged close to this date`);
}

/** Newest first. Period ids are random, so the list is sorted here rather than by the sort key. */
async function listPeriodRows(userId) {
  const items = await queryItems(userKey(userId), { prefix: PERIOD_PREFIX });
  return items.sort((a, b) => b.startDate.localeCompare(a.startDate)).slice(0, PERIOD_HISTORY_LIMIT);
}

async function findPeriod(userId, periodId) {
  const { Item: period } = await getDb().send(new GetCommand({ TableName: TABLE(), Key: periodKey(userId, periodId) }));
  if (!period) throw notFound('Period entry not found');
  return period;
}

async function savePeriod(userId, period) {
  await getDb().send(new PutCommand({ TableName: TABLE(), Item: { ...periodKey(userId, period.id), ...period } }));
  return toPeriodResponse(period);
}

export async function listPeriods(userId) {
  return (await listPeriodRows(userId)).map(toPeriodResponse);
}

export async function addPeriod(userId, input) {
  assertValidPeriodDates(input, await getTodayForUser(userId));
  assertNotTooCloseToOtherPeriods(input.startDate, await listPeriodRows(userId));
  const now = new Date().toISOString();
  return savePeriod(userId, { endDate: null, flow: null, notes: null, ...input, id: randomUUID(), createdAt: now, updatedAt: now });
}

export async function updatePeriod(userId, periodId, changes) {
  const existing = await findPeriod(userId, periodId);
  const merged = { ...existing, ...changes };
  assertValidPeriodDates(merged, await getTodayForUser(userId));
  if (changes.startDate && changes.startDate !== existing.startDate) {
    const others = (await listPeriodRows(userId)).filter((p) => p.id !== periodId);
    assertNotTooCloseToOtherPeriods(changes.startDate, others);
  }
  return savePeriod(userId, { ...merged, updatedAt: new Date().toISOString() });
}

export async function deletePeriod(userId, periodId) {
  await findPeriod(userId, periodId);
  await getDb().send(new DeleteCommand({ TableName: TABLE(), Key: periodKey(userId, periodId) }));
}

export async function getCycleStatusFor({ userId, profile, today }) {
  return calculateCycleStatus({
    periods: await listPeriodRows(userId),
    avgCycleLength: profile.avgCycleLength,
    avgPeriodLength: profile.avgPeriodLength,
    today,
  });
}

export async function getCycleStatus(userId) {
  const { profile } = await getUserWithProfile(userId);
  const today = toDateKey(new Date(), profile.timezone);
  return { today, ...(await getCycleStatusFor({ userId, profile, today })) };
}
