import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const writeAiCoaching = vi.fn();
vi.mock('../../src/services/coach/coachAgent.js', () => ({ writeAiCoaching }));

const { env } = await import('../../src/config/env.js');
const { addDays } = await import('../../src/utils/dates.js');
const { signedInUser, startTestApp, stopTestApp, todayKey } = await import('../helpers.js');

const MENU = {
  breakfast: 'Poha, Chai',
  lunch: 'Rajma, Rice, Roti, Salad',
  snack: 'Biscuits, Chai',
  dinner: 'Dal Tadka, Roti, Mix Veg',
};
const meal = { verdict: 'good', eat: ['Dal'], avoid: [], tweaks: ['Eat salad first'] };
const AI_COACHING = {
  insight: 'AI insight.',
  menuAudit: { breakfast: meal, lunch: meal, snack: meal, dinner: meal },
  encouragement: 'AI encouragement',
};

let app;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(() => {
  writeAiCoaching.mockReset();
  env.AI_ENABLED = false;
});

async function onboardedUser(profile = {}) {
  const priya = await signedInUser(app);
  await priya.put('/api/profile', { goalMode: 'management', conditions: ['pcos'], diet: 'veg', dailyExtraBudget: 40, ...profile }).expect(200);
  await priya.post('/api/cycle/periods', { startDate: addDays(todayKey(), -9), endDate: addDays(todayKey(), -5) }).expect(201);
  await priya.put('/api/menu', { default: MENU }).expect(200);
  await priya.put(`/api/logs/${addDays(todayKey(), -1)}`, { sleepHours: 5.5, bedtime: '02:00', energy: 'low', stress: 'high' }).expect(200);
  return priya;
}

describe('POST /api/plans/today', () => {
  it('builds a rule-based plan within budget when AI is off', async () => {
    const priya = await onboardedUser();
    const { body } = await priya.post('/api/plans/today', {}).expect(201);
    const { plan } = body;

    expect(plan).toMatchObject({ date: todayKey(), phase: 'follicular', dayOfCycle: 10, source: 'rules', generationCount: 1 });
    expect(plan.content.budget.total).toBeLessThanOrEqual(40);
    expect(plan.content.budget.remaining).toBe(40 - plan.content.budget.total);
    expect(plan.content.menuAudit.snack.avoid).toContain('Biscuits');
    expect(plan.content.sleepFix.habit).toContain('01:30');
    expect(plan.content.workout.totalMinutes).toBeLessThanOrEqual(20);
    expect(plan.content.disclaimer).toMatch(/does not replace medical advice/);
    expect(plan.tasks.map((t) => t.key)).toEqual(expect.arrayContaining(['workout', 'sleep', 'booster:flax_seeds']));
    expect(writeAiCoaching).not.toHaveBeenCalled();
  });

  it('uses the AI coach agent when AI is on and never sends name or email', async () => {
    env.AI_ENABLED = true;
    writeAiCoaching.mockResolvedValue({ coaching: AI_COACHING, model: 'apac.amazon.nova-pro-v1:0' });
    const priya = await onboardedUser();

    const { body } = await priya.post('/api/plans/today', {}).expect(201);
    expect(body.plan.source).toBe('ai');
    expect(body.plan.content.insight).toBe('AI insight.');

    const [context] = writeAiCoaching.mock.calls[0];
    expect(context.cycle.phase).toBe('follicular');
    expect(context.yesterday).toMatchObject({ sleepHours: 5.5, stress: 'high' });
    expect(JSON.stringify(context)).not.toContain(priya.email);
    expect(JSON.stringify(context)).not.toContain('Priya');
  });

  it('falls back to rule-based coaching when the AI coach fails', async () => {
    env.AI_ENABLED = true;
    writeAiCoaching.mockRejectedValue(new Error('ThrottlingException'));
    const priya = await onboardedUser();
    const { body } = await priya.post('/api/plans/today', {}).expect(201);
    expect(body.plan.source).toBe('rules');
    expect(body.plan.content.insight).toMatch(/Estrogen is rising/);
  });

  it('returns the existing plan unless regenerating, and regenerating resets ticks', async () => {
    const priya = await onboardedUser();
    await priya.post('/api/plans/today', {}).expect(201);
    await priya.patch(`/api/plans/${todayKey()}/tasks/workout`, { done: true }).expect(200);

    const again = await priya.post('/api/plans/today', {}).expect(200);
    expect(again.body.plan.generationCount).toBe(1);
    expect(again.body.plan.tasks.find((t) => t.key === 'workout').done).toBe(true);

    const regenerated = await priya.post('/api/plans/today', { regenerate: true }).expect(200);
    expect(regenerated.body.plan.generationCount).toBe(2);
    expect(regenerated.body.plan.tasks.every((t) => !t.done)).toBe(true);
  });

  it('uses a menu override for today', async () => {
    const priya = await onboardedUser();
    const menu = { breakfast: 'Besan chilla', lunch: 'Chole, Rice', snack: 'Samosa', dinner: 'Khichdi' };
    const { body } = await priya.post('/api/plans/today', { menu }).expect(201);
    expect(body.plan.content.menu).toEqual(menu);
    expect(body.plan.content.menuAudit.snack.avoid).toContain('Samosa');
  });

  it('limits regenerations per day', async () => {
    const priya = await onboardedUser();
    await priya.post('/api/plans/today', {}).expect(201);
    for (let i = 1; i < env.PLAN_GENERATIONS_PER_DAY; i++) await priya.post('/api/plans/today', { regenerate: true }).expect(200);
    await priya.post('/api/plans/today', { regenerate: true }).expect(429);
  });

  it('still works for a brand-new user with no period, menu or log', async () => {
    const priya = await signedInUser(app);
    const { body } = await priya.post('/api/plans/today').expect(201);
    expect(body.plan.phase).toBe('unknown');
    expect(body.plan.content.insight).toMatch(/Log the date your last period started/);
  });

  it('respects a vegetarian diet and the budget for a ₹0 budget', async () => {
    const priya = await onboardedUser({ dailyExtraBudget: 0 });
    const { body } = await priya.post('/api/plans/today', {}).expect(201);
    expect(body.plan.content.budget).toMatchObject({ total: 0, addOns: [], boosters: [] });
    expect(body.plan.tasks.map((t) => t.type).sort()).toEqual(['sleep', 'workout']);
  });

  it('includes safety alerts for heavy bleeding', async () => {
    const priya = await onboardedUser();
    await priya.put(`/api/logs/${todayKey()}`, { symptoms: ['heavy_bleeding'] }).expect(200);
    const { body } = await priya.post('/api/plans/today', {}).expect(201);
    expect(body.plan.content.safetyAlerts.map((a) => a.code)).toContain('heavy_bleeding_or_severe_pain');
  });
});

describe('nutrition and budget changes', () => {
  it('adds menu nutrition against targets, and what each add-on adds', async () => {
    const priya = await onboardedUser({ weightKg: 60 });
    const { body } = await priya.post('/api/plans/today', {}).expect(201);
    const { nutrition, budget } = body.plan.content;
    const protein = (list) => list.find((n) => n.key === 'protein');
    expect(protein(nutrition.menu)).toMatchObject({ target: 60, unit: 'g', status: 'low' });
    expect(protein(nutrition.withAddOns).value).toBeGreaterThan(protein(nutrition.menu).value);
    expect(nutrition.meals.lunch.items.map((item) => item.name)).toEqual(['Rajma', 'Rice', 'Roti', 'Salad']);
    expect(budget.addOns[0].adds).toEqual(expect.any(Object));
  });

  it('re-chooses add-ons for a new budget without regenerating, keeping ticks that still apply', async () => {
    const priya = await onboardedUser({ dailyExtraBudget: 20 });
    const { body } = await priya.post('/api/plans/today', {}).expect(201);
    await priya.patch(`/api/plans/${todayKey()}/tasks/workout`, { done: true }).expect(200);
    await priya.patch(`/api/plans/${todayKey()}/tasks/booster:flax_seeds`, { done: true }).expect(200);

    const bigger = await priya.put('/api/plans/today/budget', { dailyExtraBudget: 80 }).expect(200);
    const plan = bigger.body.plan;
    expect(bigger.body.user.profile.dailyExtraBudget).toBe(80);
    expect(plan.generationCount).toBe(1);
    expect(plan.content.budget.dailyExtraBudget).toBe(80);
    expect(plan.content.budget.total).toBeGreaterThan(body.plan.content.budget.total);
    expect(plan.content.budget.total).toBeLessThanOrEqual(80);
    expect(plan.content.insight).toBe(body.plan.content.insight);
    expect(plan.tasks.find((t) => t.key === 'workout').done).toBe(true);
    expect(plan.tasks.find((t) => t.key === 'booster:flax_seeds').done).toBe(true);

    const none = await priya.put('/api/plans/today/budget', { dailyExtraBudget: 0 }).expect(200);
    expect(none.body.plan.content.budget).toMatchObject({ total: 0, addOns: [], boosters: [] });
    expect(none.body.plan.tasks.map((t) => t.type).sort()).toEqual(['sleep', 'workout']);
  });

  it('refreshes add-ons when the budget changes from the profile, and works with no plan yet', async () => {
    const priya = await onboardedUser({ dailyExtraBudget: 20 });
    expect((await priya.put('/api/plans/today/budget', { dailyExtraBudget: 30 }).expect(200)).body.plan).toBeNull();
    await priya.post('/api/plans/today', {}).expect(201);
    await priya.put('/api/profile', { dailyExtraBudget: 0 }).expect(200);
    const { body } = await priya.get('/api/plans/today').expect(200);
    expect(body.plan.content.budget.total).toBe(0);
    await priya.put('/api/plans/today/budget', { dailyExtraBudget: -5 }).expect(400);
  });
});

describe('keeping today’s plan in sync with changes', () => {
  const today = async (user) => (await user.get('/api/plans/today').expect(200)).body.plan;

  it('re-plans the workout for new minutes and place, keeping the tick and the AI-free count', async () => {
    const priya = await onboardedUser({ workoutMinutes: 30, workoutSpace: 'room' });
    await priya.post('/api/plans/today', {}).expect(201);
    await priya.patch(`/api/plans/${todayKey()}/tasks/workout`, { done: true }).expect(200);
    const before = await today(priya);

    await priya.put('/api/profile', { workoutMinutes: 15, workoutSpace: 'gym' }).expect(200);
    const after = await today(priya);
    expect(after.content.workout.totalMinutes).toBeLessThan(before.content.workout.totalMinutes);
    expect(after.content.workout.totalMinutes).toBeLessThanOrEqual(15);
    expect(after.content.workout.spaceNote).toMatch(/dumbbells/);
    expect(after.tasks.find((t) => t.key === 'workout')).toMatchObject({ done: true, label: expect.stringContaining(`${after.content.workout.totalMinutes}-minute`) });
    expect(after.generationCount).toBe(1);
    expect(after.content.insight).toBe(before.content.insight);
  });

  it('switches today to winter mode without an AI call, and back', async () => {
    const priya = await onboardedUser({ workoutSpace: 'terrace' });
    await priya.post('/api/plans/today', {}).expect(201);
    const before = await today(priya);
    expect(before.content.winter).toBe(false);
    expect(before.content.healthTips.map((t) => t.id)).not.toContain('air');

    await priya.put('/api/profile', { winterMode: true }).expect(200);
    const winter = await today(priya);
    expect(winter.content.winter).toBe(true);
    expect(winter.content.healthTips.map((t) => t.id)).toContain('air');
    expect(winter.content.workout.spaceNote).toMatch(/indoors/);
    expect(winter.generationCount).toBe(1);
    expect(winter.content.insight).toBe(before.content.insight);

    await priya.put('/api/profile', { winterMode: false }).expect(200);
    expect((await today(priya)).content.healthTips).toEqual(before.content.healthTips);
  });

  it('keeps ticked add-ons and their ticks when winter mode changes the plan', async () => {
    const priya = await onboardedUser();
    await priya.post('/api/plans/today', {}).expect(201);
    const before = await today(priya);
    const ticked = before.tasks.filter((t) => t.type === 'addon' || t.type === 'booster');
    for (const task of ticked) await priya.patch(`/api/plans/${todayKey()}/tasks/${encodeURIComponent(task.key)}`, { done: true }).expect(200);

    await priya.put('/api/profile', { winterMode: true }).expect(200);
    const after = await today(priya);
    for (const task of ticked) expect(after.tasks.find((t) => t.key === task.key)).toMatchObject({ done: true });
    const slots = (plan) => Object.fromEntries(plan.content.budget.addOns.map((item) => [item.id, item.slot]));
    expect(slots(after)).toMatchObject(slots(before));
    const finishedMeals = new Set(Object.values(slots(before)));
    const newInFinishedMeals = after.content.budget.addOns.filter((item) => finishedMeals.has(item.slot) && !after.tasks.find((t) => t.key === `addon:${item.id}`).done);
    expect(newInFinishedMeals).toEqual([]);
    expect(after.content.budget.total).toBeLessThanOrEqual(after.content.budget.dailyExtraBudget);
  });

  it('re-audits a changed menu and recounts its nutrition', async () => {
    const priya = await onboardedUser();
    await priya.post('/api/plans/today', {}).expect(201);
    await priya.put('/api/menu', { default: { ...MENU, snack: 'Samosa, Cold drink' } }).expect(200);
    const plan = await today(priya);
    expect(plan.content.menu.snack).toBe('Samosa, Cold drink');
    expect(plan.content.menuAudit.snack.avoid).toContain('Samosa');
    expect(plan.content.nutrition.meals.snack.items.map((i) => i.name)).toEqual(['Samosa', 'Cold drink']);
    expect(plan.source).toBe('rules');
  });

  it('moves the plan to the new phase when the period date changes', async () => {
    const priya = await onboardedUser();
    await priya.post('/api/plans/today', {}).expect(201);
    expect((await today(priya)).phase).toBe('follicular');
    const [period] = (await priya.get('/api/cycle/periods').expect(200)).body.periods;
    await priya.patch(`/api/cycle/periods/${period.id}`, { startDate: addDays(todayKey(), -1), endDate: null }).expect(200);
    const plan = await today(priya);
    expect(plan.phase).toBe('menstrual');
    expect(plan.content.insight).toMatch(/iron/);
    expect(plan.content.workout.focus).toMatch(/Gentle/);
  });

  it('adds a safety note as soon as a worrying symptom is logged', async () => {
    const priya = await onboardedUser();
    await priya.post('/api/plans/today', {}).expect(201);
    await priya.put(`/api/logs/${todayKey()}`, { symptoms: ['severe_pain'] }).expect(200);
    expect((await today(priya)).content.safetyAlerts.map((a) => a.code)).toContain('heavy_bleeding_or_severe_pain');
  });

  it('keeps a menu sent just for today when other things change', async () => {
    const priya = await onboardedUser();
    const menu = { breakfast: 'Idli, Sambar', lunch: 'Khichdi', snack: 'Fruit', dinner: 'Dal, Roti' };
    await priya.post('/api/plans/today', { menu }).expect(201);
    await priya.put('/api/profile', { dailyExtraBudget: 60 }).expect(200);
    expect((await today(priya)).content.menu).toEqual(menu);
  });
});

describe('plan tasks, history and streak', () => {
  it('ticks tasks, lists plans with completion and counts the streak', async () => {
    const priya = await onboardedUser();
    const { body } = await priya.post('/api/plans/today', {}).expect(201);
    expect((await priya.get('/api/plans/streak').expect(200)).body).toEqual({ streak: 0, todayComplete: false });

    const half = Math.ceil(body.plan.tasks.length / 2);
    for (const task of body.plan.tasks.slice(0, half)) {
      await priya.patch(`/api/plans/${todayKey()}/tasks/${encodeURIComponent(task.key)}`, { done: true }).expect(200);
    }

    expect((await priya.get('/api/plans/streak').expect(200)).body).toEqual({ streak: 1, todayComplete: true });
    const list = await priya.get('/api/plans').expect(200);
    expect(list.body.plans).toEqual([expect.objectContaining({ date: todayKey(), done: half, total: body.plan.tasks.length })]);
    await priya.get('/api/plans/today').expect(200);
  });

  it('returns 404 for missing plans and tasks, and hides other users’ plans', async () => {
    const priya = await onboardedUser();
    const other = await signedInUser(app);
    await priya.get('/api/plans/today').expect(404);
    await priya.post('/api/plans/today', {}).expect(201);
    await priya.patch(`/api/plans/${todayKey()}/tasks/nope`, { done: true }).expect(404);
    await other.get(`/api/plans/${todayKey()}`).expect(404);
    await priya.patch(`/api/plans/${todayKey()}/tasks/workout`, { done: 'yes' }).expect(400);
  });
});
