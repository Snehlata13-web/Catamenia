import { DISHES, SWAP_POOLS } from '../data/dishes.js';

const DIET_RANK = { veg: 0, eggetarian: 1, nonveg: 2 };
const TAG_PENALTY = { refined: 6, fried: 6, sweet: 4, highGI: 3 };
const TAG_BONUS = { wholeGrain: 3, probiotic: 2 };
const HEAVY_KCAL = 400;
const MIN_IMPROVEMENT = 2;
const MAX_SWAPS = 3;
const UNHEALTHY_TAGS = ['refined', 'fried', 'sweet'];
// A swap may be a little more filling, but should not turn a light dish into a heavy one.
const MAX_EXTRA_KCAL = 100;

/** How well a dish supports steady blood sugar and hormones: protein, fibre and minerals up; refined, fried and sugar down. */
export function hormoneScore({ nutrition, tags }) {
  let score = nutrition.protein * 0.6 + nutrition.fiber * 0.8 + nutrition.iron * 0.5 + nutrition.calcium / 100 - nutrition.sugar * 0.3;
  for (const tag of tags) score += (TAG_BONUS[tag] ?? 0) - (TAG_PENALTY[tag] ?? 0);
  if (nutrition.kcal > HEAVY_KCAL) score -= (nutrition.kcal - HEAVY_KCAL) / 50;
  return score;
}

function reasonsFor(original, swap) {
  const reasons = [];
  const gain = (key, unit, min) => {
    const diff = swap.nutrition[key] - original.nutrition[key];
    if (diff >= min) reasons.push(`+${Math.round(diff * 10) / 10} ${unit}`);
  };
  gain('protein', 'g protein', 2);
  gain('fiber', 'g fibre', 1.5);
  if (original.tags.includes('fried') && !swap.tags.includes('fried')) reasons.push('not fried');
  else if (original.tags.includes('refined') && !swap.tags.includes('refined')) reasons.push('no maida');
  if (original.nutrition.sugar - swap.nutrition.sugar >= 5) reasons.push('less sugar');
  if (original.tags.includes('highGI') && !swap.tags.includes('highGI')) reasons.push('gentler on blood sugar');
  return reasons.slice(0, 3);
}

/** Up to three healthier dishes that can take this dish's place on the plate, within the user's diet. */
export function swapsFor(dish, diet = 'veg') {
  const pool = SWAP_POOLS[dish.role] ?? [dish.role];
  const baseline = hormoneScore(dish);
  const isGoodSwap = (other) =>
    other.id !== dish.id &&
    pool.includes(other.role) &&
    DIET_RANK[other.diet] <= DIET_RANK[diet] &&
    !other.tags.some((tag) => UNHEALTHY_TAGS.includes(tag)) &&
    other.nutrition.kcal <= dish.nutrition.kcal + MAX_EXTRA_KCAL;
  return DISHES.filter(isGoodSwap)
    .map((other) => ({ other, score: hormoneScore(other) }))
    .filter(({ score }) => score - baseline >= MIN_IMPROVEMENT)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SWAPS)
    .map(({ other }) => ({ name: other.name, serving: other.serving, nutrition: other.nutrition, reasons: reasonsFor(dish, other) }));
}
