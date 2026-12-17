import { BOOSTERS, FOODS } from '../data/foods.js';
import { compareWithTargets, sumNutrition } from './menuNutrition.js';

const DIET_RANK = { veg: 0, eggetarian: 1, nonveg: 2 };
const KITCHEN_RANK = { none: 0, basic: 1, full: 2 };

const PHASE_SEEDS = {
  menstrual: ['flax_seeds', 'pumpkin_seeds'],
  follicular: ['flax_seeds', 'pumpkin_seeds'],
  ovulation: ['sunflower_seeds', 'sesame_seeds'],
  luteal: ['sunflower_seeds', 'sesame_seeds'],
};
const SEEDS_WITHOUT_KNOWN_PHASE = ['flax_seeds', 'pumpkin_seeds'];

// Nutrients each phase leans on, beyond the numbers we track (e.g. magnesium for PMS in the luteal phase).
const PHASE_FOCUS = {
  menstrual: ['iron', 'vitaminC'],
  follicular: ['probiotic'],
  ovulation: ['fiber'],
  luteal: ['magnesium'],
};

// How much closing each daily gap matters for steady blood sugar and hormones.
const GAP_WEIGHTS = { protein: 3, fiber: 2, iron: 2, calcium: 1.5 };
const MENSTRUAL_IRON_WEIGHT = 3;
const SLOT_NEED_BONUS = 0.35;
const FOCUS_BONUS = 0.15;
const PROBIOTIC_BONUS = 0.2;
// Seed cycling and herbal boosters are cheap habits rather than nutrition, so they get a fixed value.
const BOOSTER_VALUE = 0.3;
// Every extra item must earn its place; between equal plans the cheaper one wins.
const ITEM_COST = 0.06;
const RUPEE_COST = 0.002;
const MAX_ADD_ONS = 5;
const ENERGY_SLACK = 1.1;
const ENERGY_PENALTY = 2;

const BREAKFAST_PROTEIN_G = 10;
const SNACK_PROTEIN_G = 5;
const SLOT_PROTEIN_G = 5;
const UNHEALTHY_SNACK_TAGS = ['refined', 'fried', 'sweet'];

const ANDROGEN_SIGNALS = ['acne', 'facial_hair', 'hair_fall', 'pcos'];
const INSULIN_SIGNALS = ['insulin_resistance', 'sugar_cravings', 'weight_gain', 'irregular_periods', 'pcos', 'pcod'];

export function seedsForPhase(phase) {
  return PHASE_SEEDS[phase] ?? SEEDS_WITHOUT_KNOWN_PHASE;
}

function boosterIdsFor({ phase, signals }) {
  const ids = [...seedsForPhase(phase)];
  if (INSULIN_SIGNALS.some((s) => signals.has(s))) ids.push('cinnamon_water');
  if (ANDROGEN_SIGNALS.some((s) => signals.has(s))) ids.push('spearmint_tea');
  return ids;
}

/** Meals that need something specific: protein at breakfast, and a better evening snack. */
function slotNeeds(nutrition) {
  const { breakfast, snack } = nutrition.meals;
  const needs = [];
  if (breakfast.totals.protein < BREAKFAST_PROTEIN_G) needs.push('breakfast');
  if (snack.totals.protein < SNACK_PROTEIN_G || snack.items.some((item) => item.tags.some((tag) => UNHEALTHY_SNACK_TAGS.includes(tag)))) {
    needs.push('snack');
  }
  return needs;
}

function gapScore(totals, targets, phase) {
  return targets.reduce((score, { key, target }) => {
    const weight = key === 'iron' && phase === 'menstrual' ? MENSTRUAL_IRON_WEIGHT : GAP_WEIGHTS[key];
    return weight && target ? score + weight * Math.min(1, (totals[key] ?? 0) / target) : score;
  }, 0);
}

function isAllowed(food, { diet, kitchenAccess, winter }) {
  const inSeason = winter ? !food.cooling : food.season !== 'winter';
  return inSeason && DIET_RANK[food.minDiet] <= DIET_RANK[diet] && KITCHEN_RANK[food.needsKitchen] <= KITCHEN_RANK[kitchenAccess];
}

function fillsSlot(food, slot) {
  return food.slots.includes(slot) && food.nutrition.protein >= SLOT_PROTEIN_G;
}

/** Meals that still need a protein item, each filled by a different chosen food. */
function assignSlots(foods, openSlots) {
  const assigned = new Map();
  for (const slot of openSlots) {
    const food = foods
      .filter((f) => !assigned.has(f.id) && fillsSlot(f, slot))
      .sort((a, b) => b.nutrition.protein - a.nutrition.protein)[0];
    if (food) assigned.set(food.id, slot);
  }
  return assigned;
}

function planScore(items, context) {
  const foods = items.filter((item) => item.kind === 'addon');
  const totals = sumNutrition([context.totals, ...items.map((item) => item.nutrition)]);
  let score = gapScore(totals, context.targets, context.phase);
  score += assignSlots(foods, context.openSlots).size * SLOT_NEED_BONUS;
  score += context.focus.filter((n) => items.some((item) => item.nutrients.includes(n))).length * FOCUS_BONUS;
  if (!context.hasProbiotic && items.some((item) => item.nutrients.includes('probiotic'))) score += PROBIOTIC_BONUS;
  score += (items.length - foods.length) * BOOSTER_VALUE;
  const energyLimit = context.energyTarget * ENERGY_SLACK;
  if (totals.kcal > energyLimit) score -= ((totals.kcal - energyLimit) / context.energyTarget) * ENERGY_PENALTY;
  return score - foods.length * ITEM_COST - items.reduce((sum, item) => sum + item.price, 0) * RUPEE_COST;
}

/**
 * Tries every affordable combination (at most a handful of add-ons from a short list, so this is
 * quick) and keeps the one that brings the day closest to its targets within the budget. `kept` items are
 * always in the plan and their price counts towards the budget.
 */
function bestCombination(candidates, budget, context, kept = []) {
  let best = { items: [...kept], score: planScore(kept, context) };
  const search = (start, items, spent, addOns) => {
    const score = planScore(items, context);
    if (score > best.score) best = { items: [...items], score };
    for (let i = start; i < candidates.length; i++) {
      const item = candidates[i];
      const isAddOn = item.kind === 'addon';
      if (spent + item.price > budget || (isAddOn && addOns >= MAX_ADD_ONS)) continue;
      items.push(item);
      search(i + 1, items, spent + item.price, addOns + (isAddOn ? 1 : 0));
      items.pop();
    }
  };
  const keptSpent = kept.reduce((sum, item) => sum + item.price, 0);
  search(0, [...kept], keptSpent, kept.filter((item) => item.kind === 'addon').length);
  return best.items;
}

/** Kept items still have to fit the budget, which is never exceeded (e.g. after lowering it to ₹0). */
function fitBudget(items, limit) {
  let spent = 0;
  return items.filter((item) => {
    if (spent + item.price > limit) return false;
    spent += item.price;
    return true;
  });
}

function catalogueItem(id) {
  if (BOOSTERS[id]) return { ...BOOSTERS[id], kind: 'booster' };
  const food = FOODS.find((f) => f.id === id);
  return food ? { ...food, kind: 'addon' } : null;
}

const contribution = ({ nutrition }) =>
  Object.fromEntries(Object.entries(nutrition).filter(([key, value]) => key !== 'kcal' && key !== 'sugar' && value >= 0.5));

/**
 * Chooses hormone boosters and zero-cook add-ons that bring the day as close as possible to its
 * nutrition targets (grams of protein and fibre, mg of iron and calcium) without ever exceeding the
 * user's extra budget. Prices come from our catalogue, never from the AI. Items in `keep` ({ id, slot }, already
 * ticked today) stay in the plan at the same meal while they fit the budget, and the rest is planned around them.
 * Meals in `closedSlots` (everything already ticked) get no new add-ons.
 */
export function selectAddOns({ budget, diet, kitchenAccess, nutrition, phase, conditions = [], symptoms = [], winter = false, keep = [], closedSlots = [] }) {
  const limit = Math.max(0, Math.floor(budget));
  const context = {
    totals: nutrition.totals,
    targets: nutrition.targets,
    energyTarget: nutrition.targets.find((t) => t.key === 'kcal').target,
    phase,
    openSlots: slotNeeds(nutrition).filter((slot) => !closedSlots.includes(slot)),
    focus: PHASE_FOCUS[phase] ?? [],
    hasProbiotic: Object.values(nutrition.meals).some((meal) => meal.items.some((item) => item.tags.includes('probiotic'))),
  };
  const boosters = boosterIdsFor({ phase, signals: new Set([...conditions, ...symptoms]) }).map((id) => ({ ...BOOSTERS[id], kind: 'booster' }));
  const foods = FOODS.filter((food) => isAllowed(food, { diet, kitchenAccess, winter }))
    .map((food) => ({ ...food, slots: food.slots.filter((slot) => !closedSlots.includes(slot)), kind: 'addon' }))
    .filter((food) => food.slots.length > 0);
  const keptIds = keep.map(({ id }) => id);
  const kept = fitBudget(keptIds.map(catalogueItem).filter(Boolean), limit);
  const candidates = [...boosters, ...foods].filter((item) => !keptIds.includes(item.id));
  const chosen = bestCombination(candidates, limit, context, kept);

  const chosenFoods = chosen.filter((item) => item.kind === 'addon');
  const slots = assignSlots(chosenFoods, context.openSlots);
  for (const { id, slot } of keep) if (slot && chosenFoods.some((food) => food.id === id)) slots.set(id, slot);
  // Items that are not filling a specific meal go to whichever of their usual meals has the fewest add-ons.
  const perSlot = new Map([...slots.values()].map((slot) => [slot, 0]));
  for (const slot of slots.values()) perSlot.set(slot, perSlot.get(slot) + 1);
  for (const food of chosenFoods.filter((f) => !slots.has(f.id))) {
    const slot = [...food.slots].sort((a, b) => (perSlot.get(a) ?? 0) - (perSlot.get(b) ?? 0))[0];
    slots.set(food.id, slot);
    perSlot.set(slot, (perSlot.get(slot) ?? 0) + 1);
  }
  const withDetails = (item) => ({ ...item, slot: item.kind === 'booster' ? null : slots.get(item.id), adds: contribution(item) });
  const totalsAfter = sumNutrition([nutrition.totals, ...chosen.map((item) => item.nutrition)]);
  const nutrientsAfter = compareWithTargets(totalsAfter, nutrition.targets);
  const total = chosen.reduce((sum, item) => sum + item.price, 0);
  const filledSlots = new Set(assignSlots(chosenFoods, context.openSlots).values());

  return {
    budget,
    total,
    remaining: budget - total,
    boosters: chosen.filter((item) => item.kind === 'booster').map(withDetails),
    addOns: chosenFoods.map(withDetails),
    totalsAfter,
    nutrientsAfter,
    unmetNeeds: [
      ...context.openSlots.filter((slot) => !filledSlots.has(slot)).map((slot) => ({ nutrient: 'protein', slot })),
      ...nutrientsAfter.filter((n) => n.kind === 'min' && n.status === 'low').map((n) => ({ nutrient: n.key, slot: null })),
    ],
  };
}
