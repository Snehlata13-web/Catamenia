import { MEAL_SLOTS, WEEKDAYS } from '../constants.js';
import { batchGet, batchWrite, queryItems, userKey } from '../db/index.js';
import { weekdayOf } from '../utils/dates.js';
import { resolveFoodEstimates } from './foodEstimator.js';
import { menuNutrition, unmatchedFoodNames } from './menuNutrition.js';

const DEFAULT_DAY = 'default';
const EMPTY_DAY = Object.fromEntries(MEAL_SLOTS.map((slot) => [slot, '']));
const MENU_PREFIX = 'MENU#';

const menuKey = (userId, day) => ({ pk: userKey(userId), sk: `${MENU_PREFIX}${day}` });

function toDayMenu(item) {
  return item ? Object.fromEntries(MEAL_SLOTS.map((slot) => [slot, item[slot] ?? ''])) : null;
}

export async function getWeeklyMenu(userId) {
  const items = await queryItems(userKey(userId), { prefix: MENU_PREFIX });
  const byDay = new Map(items.map((item) => [item.day, item]));
  return Object.fromEntries([DEFAULT_DAY, ...WEEKDAYS].map((day) => [day, toDayMenu(byDay.get(day))]));
}

export async function saveWeeklyMenu(userId, daysToSave) {
  const now = new Date().toISOString();
  const days = Object.entries(daysToSave).filter(([, menu]) => menu);
  await batchWrite(days.map(([day, menu]) => ({ PutRequest: { Item: { ...menuKey(userId, day), day, ...toDayMenu(menu), updatedAt: now } } })));
  return getWeeklyMenu(userId);
}

/** Menu for a date: that weekday's menu, else the default day, else empty. */
export async function getMenuForDate(userId, dateKey) {
  const weekday = weekdayOf(dateKey);
  const items = await batchGet([menuKey(userId, weekday), menuKey(userId, DEFAULT_DAY)]);
  const item = items.find((i) => i.day === weekday) ?? items.find((i) => i.day === DEFAULT_DAY);
  return { day: item?.day ?? null, menu: toDayMenu(item) ?? { ...EMPTY_DAY } };
}

/** Nutrition of a day's menu against the user's targets, estimating foods outside the catalogue. */
export async function analyzeDayMenu(menu, profile) {
  const estimates = await resolveFoodEstimates(unmatchedFoodNames(menu));
  return menuNutrition(menu, { profile, estimates });
}
