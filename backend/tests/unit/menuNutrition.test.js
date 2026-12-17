import { describe, expect, it } from 'vitest';
import { findDishes, menuNutrition, normalizeFoodName, parseMealItems, unmatchedFoodNames } from '../../src/services/menuNutrition.js';
import { dailyTargets } from '../../src/services/nutritionTargets.js';

const dishIds = (text) => findDishes(text).map((dish) => dish.id);
const target = (targets, key) => targets.find((t) => t.key === key).target;

describe('parseMealItems', () => {
  it('splits a meal and reads quantities and units', () => {
    expect(parseMealItems('2 Roti, dal + 1 katori rice and salad').map(({ name, quantity }) => [name, quantity])).toEqual([
      ['Roti', 2],
      ['dal', 1],
      ['rice', 1],
      ['salad', 1],
    ]);
    expect(parseMealItems('idli x3')[0]).toMatchObject({ name: 'idli', quantity: 3 });
    expect(parseMealItems('half plate poha')[0]).toMatchObject({ name: 'poha', quantity: 0.5 });
    expect(parseMealItems('')).toEqual([]);
  });
});

describe('findDishes', () => {
  it.each([
    ['Dal Tadka', ['dal']],
    ['rotis', ['roti']],
    ['Aloo Paratha', ['aloo_paratha']],
    ['Paneer Butter Masala', ['paneer_butter_masala']],
    ['egg curry', ['egg_curry']],
    ['dal chawal', ['rice', 'dal']],
    ['Litti chokha', []],
  ])('%s → %j', (text, expected) => {
    expect(dishIds(text).sort()).toEqual(expected.sort());
  });
});

describe('menuNutrition', () => {
  const menu = { breakfast: 'Poha, Chai', lunch: '2 Roti, Dal', snack: 'Biscuits, Litti chokha', dinner: '' };

  it('totals each meal and the day, scaled by quantity', () => {
    const result = menuNutrition(menu);
    expect(result.meals.lunch.totals.protein).toBeCloseTo(3 * 2 + 7, 1);
    expect(result.meals.dinner.items).toEqual([]);
    expect(result.totals.kcal).toBe(250 + 80 + 220 + 150 + 120);
    expect(result.unknownItems).toEqual(['Litti chokha']);
  });

  it('flags missing protein and too much added sugar', () => {
    const { nutrients } = menuNutrition({ ...menu, snack: 'Jalebi, Cold drink' });
    expect(nutrients.find((n) => n.key === 'protein')).toMatchObject({ status: 'low', kind: 'min' });
    expect(nutrients.find((n) => n.key === 'sugar')).toMatchObject({ status: 'high', kind: 'max' });
  });

  it('counts foods outside the catalogue once they have an estimate', () => {
    const estimates = new Map([[normalizeFoodName('Litti chokha'), { isFood: true, name: 'Litti chokha', serving: '2 litti', tags: [], nutrition: { kcal: 300, protein: 9 } }]]);
    const result = menuNutrition(menu, { estimates });
    expect(result.unknownItems).toEqual([]);
    expect(result.meals.snack.items[1]).toMatchObject({ source: 'estimate', nutrition: expect.objectContaining({ protein: 9 }) });
  });

  it('lists only names that need an estimate', () => {
    expect(unmatchedFoodNames(menu)).toEqual(['litti chokha']);
  });
});

describe('dailyTargets', () => {
  it('uses ICMR values and sensible defaults', () => {
    const targets = dailyTargets();
    expect(target(targets, 'iron')).toBe(29);
    expect(target(targets, 'calcium')).toBe(1000);
    expect(target(targets, 'protein')).toBe(55);
    expect(target(targets, 'kcal')).toBeGreaterThanOrEqual(1500);
  });

  it('scales protein with body weight within safe limits', () => {
    expect(target(dailyTargets({ weightKg: 70 }), 'protein')).toBe(70);
    expect(target(dailyTargets({ weightKg: 30 }), 'protein')).toBe(45);
    expect(target(dailyTargets({ weightKg: 120 }), 'protein')).toBe(80);
  });
});
