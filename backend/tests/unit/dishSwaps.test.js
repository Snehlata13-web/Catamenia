import { describe, expect, it } from 'vitest';
import { DISHES } from '../../src/data/dishes.js';
import { hormoneScore, swapsFor } from '../../src/services/dishSwaps.js';
import { menuNutrition } from '../../src/services/menuNutrition.js';

const dish = (id) => DISHES.find((d) => d.id === id);
const names = (id, diet) => swapsFor(dish(id), diet).map((s) => s.name);

describe('swapsFor', () => {
  it('offers healthier, non-fried, non-maida swaps that fit the same place on the plate', () => {
    const swaps = swapsFor(dish('biscuits'));
    expect(swaps.length).toBeGreaterThan(0);
    for (const swap of swaps) {
      const original = DISHES.find((d) => d.name === swap.name);
      expect(original.tags).not.toEqual(expect.arrayContaining(['refined']));
      expect(original.tags).not.toContain('fried');
      expect(hormoneScore(original)).toBeGreaterThan(hormoneScore(dish('biscuits')));
    }
    expect(swaps[0].reasons).toEqual(expect.arrayContaining(['no maida']));
  });

  it('never swaps a light dish for a much heavier one', () => {
    expect(names('rice')).not.toContain('Veg biryani');
    expect(names('aloo_sabzi')).not.toContain('Paneer butter masala');
  });

  it('respects the diet', () => {
    expect(names('bread', 'veg')).not.toEqual(expect.arrayContaining(['Omelette', 'Egg bhurji', 'Boiled egg']));
    expect(DISHES.filter((d) => d.diet === 'nonveg').map((d) => d.id)).toContain('chicken_curry');
  });

  it('is attached to each catalogue item in a menu analysis', () => {
    const { meals } = menuNutrition({ snack: 'Samosa, Litti chokha' }, { profile: { diet: 'veg' } });
    expect(meals.snack.items[0].swaps.map((s) => s.name)).toContain('Roasted chana');
    expect(meals.snack.items[1].swaps).toEqual([]);
  });
});
