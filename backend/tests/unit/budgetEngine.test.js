import { describe, expect, it } from 'vitest';
import { selectAddOns, seedsForPhase } from '../../src/services/budgetEngine.js';
import { menuNutrition } from '../../src/services/menuNutrition.js';

const HOSTEL_MENU = {
  breakfast: 'Poha, Chai',
  lunch: 'Rajma, Rice, Roti, Salad',
  snack: 'Biscuits',
  dinner: 'Dal Tadka, Roti, Mix Veg',
};

const select = ({ menu = HOSTEL_MENU, ...overrides } = {}) =>
  selectAddOns({
    budget: 40,
    diet: 'veg',
    kitchenAccess: 'none',
    nutrition: menuNutrition(menu, { profile: { weightKg: 55 } }),
    phase: 'follicular',
    ...overrides,
  });

const ids = (items) => items.map((item) => item.id);
const after = (result, key) => result.nutrientsAfter.find((n) => n.key === key).value;

describe('selectAddOns', () => {
  it.each([0, 5, 15, 40, 150])('never exceeds a budget of ₹%i', (budget) => {
    const result = select({ budget });
    expect(result.total).toBeLessThanOrEqual(budget);
    expect(result.remaining).toBe(budget - result.total);
  });

  it('returns nothing with a zero budget and reports the open gaps', () => {
    const result = select({ budget: 0 });
    expect(result.addOns).toEqual([]);
    expect(result.boosters).toEqual([]);
    expect(result.unmetNeeds).toEqual(expect.arrayContaining([{ nutrient: 'protein', slot: 'breakfast' }]));
  });

  it('adds phase seeds and fills the protein gaps at breakfast and the refined snack', () => {
    const result = select();
    expect(ids(result.boosters)).toEqual(expect.arrayContaining(seedsForPhase('follicular')));
    expect(result.addOns.map((item) => item.slot)).toEqual(expect.arrayContaining(['breakfast', 'snack']));
  });

  it('raises the day totals by exactly what the chosen items add', () => {
    const base = select({ budget: 0 });
    const result = select();
    const added = [...result.boosters, ...result.addOns].reduce((sum, item) => sum + item.nutrition.protein, 0);
    expect(after(result, 'protein')).toBeCloseTo(after(base, 'protein') + added, 1);
    expect(result.addOns[0].adds.protein).toBeGreaterThan(0);
  });

  it('a bigger budget closes more of the protein and calcium gap', () => {
    const small = select({ budget: 15 });
    const large = select({ budget: 80 });
    expect(after(large, 'protein')).toBeGreaterThan(after(small, 'protein'));
    expect(after(large, 'calcium')).toBeGreaterThan(after(small, 'calcium'));
  });

  it('spends little when the menu already meets the targets', () => {
    const richMenu = {
      breakfast: 'Moong chilla, Milk, Sprouts',
      lunch: 'Rajma, 2 Roti, Salad, Curd, Palak paneer',
      snack: 'Roasted chana, Fruit',
      dinner: 'Dal, 2 Roti, Mix veg, Raita',
    };
    expect(select({ menu: richMenu, budget: 200 }).addOns.length).toBeLessThan(select({ budget: 200 }).addOns.length);
  });

  it('never closes less of the gap when the budget grows', () => {
    const coverage = (result) => result.nutrientsAfter.filter((n) => n.kind === 'min').reduce((sum, n) => sum + Math.min(100, n.percent), 0);
    for (const winter of [false, true]) {
      let previous = -1;
      for (let budget = 0; budget <= 120; budget += 10) {
        const current = coverage(select({ budget, winter }));
        expect(current).toBeGreaterThanOrEqual(previous);
        previous = current;
      }
    }
  });

  it('offers winter foods only in winter mode, and drops cooling ones then', () => {
    const allChosen = (winter) => [0, 20, 40, 80, 150].flatMap((budget) => ids(select({ budget, winter, phase: 'menstrual' }).addOns));
    const winterIds = ['til_gud_laddoo', 'shakarkandi', 'gajar', 'orange'];
    const hasAny = (list, wanted) => list.some((id) => wanted.includes(id));
    expect(hasAny(allChosen(false), winterIds)).toBe(false);
    expect(hasAny(allChosen(true), winterIds)).toBe(true);
    expect(hasAny(allChosen(true), ['chaas', 'cucumber'])).toBe(false);
  });

  it.each([0, 15, 40, 150])('never exceeds a budget of ₹%i in winter mode', (budget) => {
    expect(select({ budget, winter: true }).total).toBeLessThanOrEqual(budget);
  });

  it('keeps already ticked items at their meal and plans the rest of the budget around them', () => {
    const result = select({ budget: 40, winter: true, keep: [{ id: 'chaas', slot: 'lunch' }, { id: 'flax_seeds', slot: null }] });
    expect(result.addOns.find((item) => item.id === 'chaas')).toMatchObject({ slot: 'lunch' });
    expect(ids(result.boosters)).toContain('flax_seeds');
    expect(result.total).toBeLessThanOrEqual(40);
  });

  it('stops spending once more items would not help', () => {
    const result = select({ budget: 2000 });
    expect(result.total).toBeLessThan(150);
    expect(result.addOns.length).toBeLessThanOrEqual(5);
  });

  it('uses luteal seeds in the second half of the cycle', () => {
    expect(ids(select({ phase: 'luteal' }).boosters)).toEqual(['sunflower_seeds', 'sesame_seeds']);
  });

  it('never gives eggs to a vegetarian and can give them to an eggetarian', () => {
    expect(ids(select({ budget: 150 }).addOns)).not.toContain('boiled_egg');
    const eggetarian = select({ diet: 'eggetarian', budget: 150, menu: { ...HOSTEL_MENU, breakfast: 'Upma' } });
    expect(eggetarian.addOns.every((item) => ['veg', 'eggetarian'].includes(item.minDiet))).toBe(true);
  });

  it('only suggests items that need a kitchen when the user has one', () => {
    expect(ids(select({ budget: 500 }).addOns)).not.toContain('soya_chunks');
  });

  it('adds insulin and androgen boosters for cravings and acne', () => {
    const result = select({ symptoms: ['sugar_cravings', 'acne'] });
    expect(ids(result.boosters)).toEqual(expect.arrayContaining(['cinnamon_water', 'spearmint_tea']));
    expect(ids(select().boosters)).not.toContain('spearmint_tea');
  });

  it('targets iron during the menstrual phase', () => {
    const result = select({ phase: 'menstrual', budget: 60 });
    const nutrients = [...result.addOns, ...result.boosters].flatMap((item) => item.nutrients);
    expect(nutrients).toContain('iron');
  });

  it('does not pick the same item twice', () => {
    const result = select({ budget: 500 });
    const chosen = ids([...result.addOns, ...result.boosters]);
    expect(new Set(chosen).size).toBe(chosen.length);
  });
});
