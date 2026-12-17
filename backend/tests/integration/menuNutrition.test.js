import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const generateJson = vi.fn();
vi.mock('../../src/services/ai/bedrock.js', () => ({ generateJson }));

const { env } = await import('../../src/config/env.js');
const { signedInUser, startTestApp, stopTestApp } = await import('../helpers.js');

const MENU = { breakfast: 'Poha, Chai', lunch: '2 Roti, Dal', snack: 'Litti chokha', dinner: '' };
const LITTI = { input: 'litti chokha', isFood: true, name: 'Litti chokha', serving: '2 litti', kcal: 320, protein: 10, carbs: 50, fiber: 6, fat: 9, iron: 2.5, calcium: 60, sugar: 0, tags: ['wholeGrain'] };

let app;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(() => {
  generateJson.mockReset();
  env.AI_ENABLED = false;
});

describe('POST /api/menu/analyze', () => {
  it('returns meal and day nutrition against personal targets', async () => {
    const priya = await signedInUser(app);
    await priya.put('/api/profile', { weightKg: 50 }).expect(200);
    const { body } = await priya.post('/api/menu/analyze', { menu: MENU }).expect(200);
    const { nutrition } = body;
    expect(nutrition.meals.lunch.totals.protein).toBe(13);
    expect(nutrition.nutrients.find((n) => n.key === 'protein')).toMatchObject({ target: 50, status: 'low' });
    expect(nutrition.unknownItems).toEqual(['Litti chokha']);
    expect(generateJson).not.toHaveBeenCalled();
  });

  it('estimates unknown foods with Bedrock once and then serves them from the shared cache', async () => {
    env.AI_ENABLED = true;
    generateJson.mockResolvedValue({ data: { foods: [LITTI] }, model: 'apac.amazon.nova-pro-v1:0' });
    const priya = await signedInUser(app);

    const first = await priya.post('/api/menu/analyze', { menu: MENU }).expect(200);
    expect(first.body.nutrition.unknownItems).toEqual([]);
    expect(first.body.nutrition.meals.snack.items[0]).toMatchObject({ name: 'Litti chokha', source: 'estimate', serving: '2 litti' });
    expect(generateJson.mock.calls[0][0].prompt).toContain('litti chokha');
    expect(generateJson.mock.calls[0][0].prompt).not.toContain(priya.email);

    await (await signedInUser(app)).post('/api/menu/analyze', { menu: MENU }).expect(200);
    expect(generateJson).toHaveBeenCalledTimes(1);
  });

  it('leaves foods uncounted when Bedrock fails, and remembers non-foods', async () => {
    env.AI_ENABLED = true;
    const priya = await signedInUser(app);
    generateJson.mockRejectedValueOnce(new Error('quota exceeded'));
    const failed = await priya.post('/api/menu/analyze', { menu: { ...MENU, snack: 'Thekua' } }).expect(200);
    expect(failed.body.nutrition.unknownItems).toEqual(['Thekua']);

    generateJson.mockResolvedValueOnce({ data: { foods: [{ ...LITTI, input: 'asdfgh', isFood: false, name: 'asdfgh' }] }, model: 'm' });
    const junk = await priya.post('/api/menu/analyze', { menu: { ...MENU, snack: 'asdfgh' } }).expect(200);
    expect(junk.body.nutrition.unknownItems).toEqual(['asdfgh']);
    await priya.post('/api/menu/analyze', { menu: { ...MENU, snack: 'asdfgh' } }).expect(200);
    expect(generateJson).toHaveBeenCalledTimes(2);
  });

  it('validates the menu', async () => {
    const priya = await signedInUser(app);
    await priya.post('/api/menu/analyze', { menu: { breakfast: 'x'.repeat(301) } }).expect(400);
  });
});

describe('GET /api/meta/dishes', () => {
  it('lists the dish catalogue with nutrition', async () => {
    const request = (await import('supertest')).default;
    const { body } = await request(app).get('/api/meta/dishes').expect(200);
    expect(body.dishes.length).toBeGreaterThan(100);
    expect(body.dishes.find((d) => d.id === 'roti')).toMatchObject({ serving: '1 roti', nutrition: expect.objectContaining({ protein: 3 }) });
  });
});
