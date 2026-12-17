const DEFAULT_WEIGHT_KG = 55;
const DEFAULT_HEIGHT_CM = 158;
const DEFAULT_AGE = 24;
// Light activity (students and desk work with some walking).
const ACTIVITY_FACTOR = 1.4;
const MIN_KCAL = 1500;
const MAX_KCAL = 2400;
const ROUND_KCAL_TO = 50;

// Protein around 1 g per kg keeps meals filling and blood sugar steady, a bit above the 0.83 g/kg RDA.
const PROTEIN_G_PER_KG = 1;
const MIN_PROTEIN_G = 45;
const MAX_PROTEIN_G = 80;
// ICMR-NIN 2020: 30 g fibre per 2000 kcal; RDA iron 29 mg and calcium 1000 mg for adult women.
const FIBER_G_PER_1000_KCAL = 15;
const IRON_MG = 29;
const CALCIUM_MG = 1000;
// WHO: keep free sugars under 5% of energy for extra benefit (about 25 g).
const ADDED_SUGAR_LIMIT_G = 25;
// Lower-carb plates (about 45% of energy) help insulin sensitivity.
const CARB_ENERGY_SHARE = 0.45;
const FAT_ENERGY_SHARE = 0.3;

/**
 * Display order and meaning of each nutrient. `min` targets should be reached, `max` targets are
 * limits that should not be crossed.
 */
export const NUTRIENTS = [
  { key: 'protein', label: 'Protein', unit: 'g', kind: 'min' },
  { key: 'fiber', label: 'Fibre', unit: 'g', kind: 'min' },
  { key: 'iron', label: 'Iron', unit: 'mg', kind: 'min' },
  { key: 'calcium', label: 'Calcium', unit: 'mg', kind: 'min' },
  { key: 'kcal', label: 'Energy', unit: 'kcal', kind: 'range' },
  { key: 'carbs', label: 'Carbs', unit: 'g', kind: 'max' },
  { key: 'fat', label: 'Fat', unit: 'g', kind: 'max' },
  { key: 'sugar', label: 'Added sugar', unit: 'g', kind: 'max' },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Mifflin-St Jeor resting energy for women, times a light-activity factor. */
function dailyEnergy({ age, heightCm, weightKg }) {
  const restingKcal = 10 * (weightKg ?? DEFAULT_WEIGHT_KG) + 6.25 * (heightCm ?? DEFAULT_HEIGHT_CM) - 5 * (age ?? DEFAULT_AGE) - 161;
  const kcal = clamp(restingKcal * ACTIVITY_FACTOR, MIN_KCAL, MAX_KCAL);
  return Math.round(kcal / ROUND_KCAL_TO) * ROUND_KCAL_TO;
}

/** Daily targets for an adult Indian woman, personalised by age, height and weight when known. */
export function dailyTargets(profile = {}) {
  const kcal = dailyEnergy(profile);
  const values = {
    kcal,
    protein: Math.round(clamp((profile.weightKg ?? DEFAULT_WEIGHT_KG) * PROTEIN_G_PER_KG, MIN_PROTEIN_G, MAX_PROTEIN_G)),
    fiber: Math.round((kcal / 1000) * FIBER_G_PER_1000_KCAL),
    iron: IRON_MG,
    calcium: CALCIUM_MG,
    carbs: Math.round((kcal * CARB_ENERGY_SHARE) / 4),
    fat: Math.round((kcal * FAT_ENERGY_SHARE) / 9),
    sugar: ADDED_SUGAR_LIMIT_G,
  };
  return NUTRIENTS.map((nutrient) => ({ ...nutrient, target: values[nutrient.key] }));
}
