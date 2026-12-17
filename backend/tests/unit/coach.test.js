import { beforeEach, describe, expect, it, vi } from 'vitest';
import { coachOutputSchema } from '../../src/services/coach/coachSchema.js';
import { writeRuleBasedCoaching } from '../../src/services/coach/ruleBasedCoach.js';
import { analyzeMenu } from '../../src/services/menuAnalysis.js';

const invoke = vi.fn();
const agents = [];
vi.mock('@strands-agents/sdk', () => ({
  Agent: class {
    constructor(config) {
      this.config = config;
      agents.push(this);
    }
    invoke = invoke;
  },
  BedrockModel: class {
    constructor(options) {
      this.options = options;
    }
  },
  tool: (spec) => spec,
}));

const { writeAiCoaching } = await import('../../src/services/coach/coachAgent.js');

const MENU = { breakfast: 'Poha, Chai', lunch: 'Rajma, Rice, Roti, Salad', snack: 'Biscuits', dinner: '' };
const meal = { verdict: 'good', eat: ['Dal'], avoid: [], tweaks: ['Eat salad first'] };
const VALID_AI_OUTPUT = {
  insight: 'Estrogen is rising. Focus on protein today.',
  menuAudit: { breakfast: meal, lunch: meal, snack: meal, dinner: meal },
  encouragement: 'You are doing great!',
};
const MODELS = ['apac.amazon.nova-pro-v1:0', 'apac.amazon.nova-lite-v1:0'];
const CONTEXT = { language: 'english', cycle: { phase: 'follicular' }, todayMenu: MENU, chosenAddOns: [{ name: 'Roasted chana' }], winterMode: true, safetyAlerts: [] };

describe('writeRuleBasedCoaching', () => {
  const coach = (overrides = {}) =>
    writeRuleBasedCoaching({
      cycleStatus: { phase: 'follicular' },
      log: { sleepHours: 7, stress: 'low' },
      menuAnalysis: analyzeMenu(MENU),
      addOnsBySlot: { snack: [{ name: 'Roasted chana' }] },
      planDate: '2026-12-11',
      ...overrides,
    });

  it('produces output that matches the coach schema', () => {
    expect(() => coachOutputSchema.parse(coach())).not.toThrow();
  });

  it('swaps the refined snack for the chosen add-on', () => {
    const { snack } = coach().menuAudit;
    expect(snack.verdict).toBe('needs_changes');
    expect(snack.avoid).toEqual(['Biscuits']);
    expect(snack.tweaks.join(' ')).toContain('roasted chana');
  });

  it('gives food-ordering and portion tweaks for lunch and a tip for an empty dinner', () => {
    const { lunch, dinner } = coach().menuAudit;
    expect(lunch.tweaks.join(' ')).toMatch(/salad or sabzi first/);
    expect(lunch.tweaks.join(' ')).toMatch(/2 rotis or 1 small katori of rice/);
    expect(dinner.tweaks[0]).toMatch(/Menu not added/);
  });

  it('names the biggest nutrition gap with real numbers', () => {
    const nutrition = [{ key: 'protein', kind: 'min', status: 'low', value: 41.2, target: 55 }];
    expect(coach({ nutrition }).insight).toMatch(/about 41 g of your 55 g protein/);
    expect(coach().insight).toMatch(/lower the chances of hormonal imbalance/);
  });

  it('mentions cortisol after a short or stressful night', () => {
    expect(coach({ log: { sleepHours: 5 } }).insight).toMatch(/cortisol/);
  });
});

describe('writeAiCoaching (Strands agent on Bedrock)', () => {
  beforeEach(() => {
    invoke.mockReset();
    agents.length = 0;
  });

  it('gives the agent read-only plan tools and returns its structured coaching', async () => {
    invoke.mockResolvedValue({ structuredOutput: VALID_AI_OUTPUT, stopReason: 'endTurn' });
    await expect(writeAiCoaching(CONTEXT, { models: MODELS })).resolves.toEqual({ coaching: VALID_AI_OUTPUT, model: MODELS[0] });

    const { config } = agents[0];
    expect(config.model.options).toMatchObject({ modelId: MODELS[0], region: 'ap-southeast-2' });
    expect(config.structuredOutputSchema).toBe(coachOutputSchema);
    expect(config.printer).toBe(false);
    const tools = Object.fromEntries(config.tools.map((t) => [t.name, t]));
    expect(Object.keys(tools)).toEqual(['get_cycle_and_checkin', 'get_menu_and_nutrition', 'get_chosen_add_ons', 'get_workout_and_sleep', 'get_safety_notes']);
    expect(JSON.parse(tools.get_menu_and_nutrition.callback({})).todayMenu).toEqual(MENU);
    expect(JSON.parse(tools.get_workout_and_sleep.callback({})).winterMode).toBe(true);
    expect(invoke.mock.calls[0][1].limits).toMatchObject({ turns: 8 });
  });

  it('tries the fallback model when the main model fails', async () => {
    invoke.mockRejectedValueOnce(new Error('ThrottlingException')).mockResolvedValueOnce({ structuredOutput: VALID_AI_OUTPUT });
    const result = await writeAiCoaching(CONTEXT, { models: MODELS });
    expect(result.model).toBe(MODELS[1]);
    expect(agents.map((agent) => agent.config.model.options.modelId)).toEqual(MODELS);
  });

  it('rejects when every model fails or stops without coaching', async () => {
    invoke.mockResolvedValueOnce({ stopReason: 'limitTurns' }).mockResolvedValueOnce({ structuredOutput: { insight: 'only this' } });
    await expect(writeAiCoaching(CONTEXT, { models: MODELS })).rejects.toThrow(/nova-pro[\s\S]*limitTurns[\s\S]*nova-lite/);
  });
});
