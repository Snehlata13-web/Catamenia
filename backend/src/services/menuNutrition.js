import { MEAL_SLOTS } from '../constants.js';
import { DISHES, NUTRIENT_KEYS } from '../data/dishes.js';
import { swapsFor } from './dishSwaps.js';
import { dailyTargets } from './nutritionTargets.js';

const ITEM_SEPARATORS = /,|\+|&|\/|;|\n|\band\b|\bwith\b/i;
const UNIT_WORDS = /^(katori|katoris|bowl|bowls|plate|plates|pc|pcs|piece|pieces|cup|cups|glass|glasses|slice|slices|tbsp|spoon|spoons|small|medium|large|big)\b\s*/i;
const MAX_QUANTITY = 10;
const LOW_SHARE = 0.9;
const ENERGY_LOW_SHARE = 0.8;
const ENERGY_HIGH_SHARE = 1.15;

export function normalizeFoodName(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Every name and alias, longest first, so "aloo paratha" wins over "paratha" and "paneer butter masala" over "paneer".
const DISH_TERMS = DISHES.flatMap((dish) =>
  [dish.name, dish.id.replaceAll('_', ' '), ...dish.aliases].map((term) => {
    const normalized = normalizeFoodName(term);
    return { dish, normalized, pattern: new RegExp(`(^| )${escapeRegExp(normalized)}(e?s)?( |$)`) };
  }),
).sort((a, b) => b.normalized.length - a.normalized.length);

/** Every catalogue dish named in the text, e.g. "dal chawal" is dal and rice. */
export function findDishes(text) {
  let rest = normalizeFoodName(text);
  const exact = DISH_TERMS.find((term) => term.normalized === rest);
  if (exact) return [exact.dish];
  const found = [];
  for (const term of DISH_TERMS) {
    if (!term.pattern.test(rest)) continue;
    if (!found.includes(term.dish)) found.push(term.dish);
    rest = rest.replace(term.pattern, ' ');
  }
  return found;
}

function parseQuantity(text) {
  let rest = text.trim();
  let quantity = 1;
  const leading = rest.match(/^(\d+(?:\.\d+)?|half|½)\s*(?:x|×)?\s+/i);
  const trailing = rest.match(/\s*(?:x|×)\s*(\d+(?:\.\d+)?)$/i);
  if (leading) {
    quantity = /half|½/i.test(leading[1]) ? 0.5 : Number(leading[1]);
    rest = rest.slice(leading[0].length);
  } else if (trailing) {
    quantity = Number(trailing[1]);
    rest = rest.slice(0, -trailing[0].length);
  }
  rest = rest.replace(UNIT_WORDS, '').replace(/^of\s+/i, '');
  return { quantity: Math.min(MAX_QUANTITY, Math.max(0.5, quantity || 1)), name: rest.trim() };
}

/** Splits a meal written as "2 roti, dal + salad" into items with quantities. */
export function parseMealItems(mealText = '') {
  return mealText
    .split(ITEM_SEPARATORS)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => ({ text: part, ...parseQuantity(part) }))
    .filter((item) => item.name);
}

const round = (value) => Math.round(value * 10) / 10;

function scale(nutrition, quantity) {
  return Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, round((nutrition?.[key] ?? 0) * quantity)]));
}

export function sumNutrition(list) {
  return Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, round(list.reduce((sum, nutrition) => sum + (nutrition?.[key] ?? 0), 0))]));
}

export function emptyNutrition() {
  return sumNutrition([]);
}

function resolvedItem(item, food, source, quantity = item.quantity, swaps = []) {
  return { text: item.text, name: food.name, quantity, serving: food.serving, source, nutrition: scale(food.nutrition, quantity), tags: food.tags, swaps };
}

/** One written item can name several dishes; the quantity applies to the first ("2 roti sabzi"). */
function resolveItem(item, estimates, diet) {
  const dishes = findDishes(item.name);
  if (dishes.length > 0) return dishes.map((dish, index) => resolvedItem(item, dish, 'catalogue', index === 0 ? item.quantity : 1, swapsFor(dish, diet)));
  const estimate = estimates.get(normalizeFoodName(item.name));
  if (estimate?.isFood) return [resolvedItem(item, estimate, 'estimate')];
  return [{ text: item.text, name: item.name, quantity: item.quantity, serving: null, source: 'unknown', nutrition: emptyNutrition(), tags: [], swaps: [] }];
}

/** Names in a menu that are not in the dish catalogue, so they need an estimate. */
export function unmatchedFoodNames(menu = {}) {
  const names = MEAL_SLOTS.flatMap((slot) => parseMealItems(menu[slot]))
    .filter((item) => findDishes(item.name).length === 0)
    .map((item) => normalizeFoodName(item.name))
    .filter(Boolean);
  return [...new Set(names)];
}

function nutrientStatus({ kind, target }, value) {
  if (kind === 'max') return value > target ? 'high' : 'ok';
  if (kind === 'range') return value < target * ENERGY_LOW_SHARE ? 'low' : value > target * ENERGY_HIGH_SHARE ? 'high' : 'ok';
  return value < target * LOW_SHARE ? 'low' : 'ok';
}

/** Compares day totals with the targets: how much is covered and what is still missing or too much. */
export function compareWithTargets(totals, targets) {
  return targets.map((nutrient) => {
    const value = totals[nutrient.key] ?? 0;
    return {
      ...nutrient,
      value: round(value),
      percent: nutrient.target ? Math.round((value / nutrient.target) * 100) : 0,
      remaining: round(Math.max(0, nutrient.target - value)),
      status: nutrientStatus(nutrient, value),
    };
  });
}

/**
 * Nutrition of a day's menu (breakfast, lunch, snack, dinner) against the user's daily targets.
 * `estimates` maps normalised names of foods outside the catalogue to their estimated nutrition.
 */
export function menuNutrition(menu = {}, { profile = {}, estimates = new Map() } = {}) {
  const meals = Object.fromEntries(
    MEAL_SLOTS.map((slot) => {
      const items = parseMealItems(menu[slot]).flatMap((item) => resolveItem(item, estimates, profile.diet));
      return [slot, { items, totals: sumNutrition(items.map((item) => item.nutrition)) }];
    }),
  );
  const totals = sumNutrition(MEAL_SLOTS.map((slot) => meals[slot].totals));
  const allItems = MEAL_SLOTS.flatMap((slot) => meals[slot].items);
  const targets = dailyTargets(profile);
  return {
    meals,
    totals,
    targets,
    nutrients: compareWithTargets(totals, targets),
    unknownItems: [...new Set(allItems.filter((item) => item.source === 'unknown').map((item) => item.name))],
    hasItems: allItems.length > 0,
  };
}
