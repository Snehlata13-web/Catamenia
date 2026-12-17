import { describe, expect, it } from 'vitest';
import { analyzeMeal, analyzeMenu } from '../../src/services/menuAnalysis.js';

describe('menu analysis', () => {
  it('detects protein, fibre, refined items and caffeine', () => {
    expect(analyzeMeal('Rajma, Rice, Salad')).toMatchObject({ hasProtein: true, hasFiber: true, refinedItems: [] });
    expect(analyzeMeal('Biscuits + Chai')).toMatchObject({ hasProtein: false, refinedItems: ['biscuits'], caffeineItems: ['chai'] });
  });

  it('matches whole words only, case-insensitively', () => {
    expect(analyzeMeal('DAL makhani').hasProtein).toBe(true);
    expect(analyzeMeal('Vegetable pulao').hasFiber).toBe(true);
    expect(analyzeMeal('Pavlova').refinedItems).toEqual([]);
  });

  it('treats a missing meal as empty', () => {
    expect(analyzeMeal(undefined)).toMatchObject({ isEmpty: true, hasProtein: false });
  });

  it('summarises the whole day', () => {
    const result = analyzeMenu({ breakfast: 'Idli sambar', lunch: 'Dal, Rice', snack: 'Chai', dinner: 'Roti, Mix veg' });
    expect(result).toMatchObject({ hasProbioticAnywhere: true, hasFiberAtMainMeals: false, eveningCaffeine: true });
  });
});
