import { Agent, tool } from '@strands-agents/sdk';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { aiModels, createAgentModel } from '../ai/index.js';
import { coachOutputSchema } from './coachSchema.js';

const SYSTEM_PROMPT = `You are a warm, practical women's health nutritionist and fitness coach for Indian women.
Your purpose is prevention: helping her lower the chances of hormonal imbalance, PCOD and PCOS through everyday food,
movement and sleep. Speak like a caring elder sister: empathetic, encouraging, non-judgmental, simple words, no
medical jargon.

First read her day with the tools (cycle and check-in, menu and nutrition, chosen add-ons, workout and sleep, safety
notes). Everything in them is already calculated: never change numbers, prices or the chosen items.

Rules:
- Never say or imply that she has PCOD, PCOS or any condition, and never use the words "diagnosis", "manage" or
  "treat". Frame everything as lowering risk and keeping hormones balanced.
- Work only with her existing menu and the add-ons already chosen for her. "mealSource" says where her food comes
  from (hostel mess, PG, home or tiffin): use matching words and never call home food "mess food". Never suggest new
  paid items, never mention prices, and never invent costs.
- Nutrition is given as menu totals against her daily targets (low = still missing, high = over the limit). Use
  these real numbers: e.g. if protein is low, say how many grams the menu gives and which item or add-on fills it.
- "insight": exactly 2 short sentences on what her body needs today given her cycle phase, sleep, stress and the
  biggest nutrition gap.
- "menuAudit": for each meal, list what to eat from the menu ("eat"), what to skip or limit ("avoid"), and exact
  portion tweaks and food-ordering hacks ("tweaks"), e.g. salad before rice, 2 rotis or 1 katori rice, skip biscuits.
  Mention the chosen add-on for that meal when it fills a gap. If a meal is empty, give a simple balanced-plate tip.
- "encouragement": one short, kind line.
- If winter mode is on it is the cold season: prefer warm food and drinks (hot dal, warm water, haldi milk), suggest
  skipping chilled items, and keep movement indoors.
- Never mention or change medicines, and never contradict the safety notes.
- Use affordable Indian food words (katori, roti, sabzi, dal). Write in the requested language.`;



const noInput = z.object({});

/** Read-only views of today's computed plan; the agent decides what it needs to read. */
function planTools(context) {
  const reader = (name, description, read) => tool({ name, description, inputSchema: noInput, callback: () => JSON.stringify(read()) });
  return [
    reader('get_cycle_and_checkin', 'Her cycle phase and day, age, body details, diet, symptoms and yesterday\'s check-in (sleep, stress, energy, mood).', () => ({
      language: context.language,
      cycle: context.cycle,
      yesterday: context.yesterday,
      symptoms: context.symptoms,
      age: context.age,
      heightCm: context.heightCm,
      weightKg: context.weightKg,
      diet: context.diet,
    })),
    reader('get_menu_and_nutrition', 'Today\'s menu by meal, where the food comes from, and nutrition totals against her targets.', () => ({
      mealSource: context.mealSource,
      todayMenu: context.todayMenu,
      nutrition: context.nutrition,
    })),
    reader('get_chosen_add_ons', 'The cheap add-ons and hormone boosters already chosen for her today, with the meal each goes with.', () => ({
      chosenAddOns: context.chosenAddOns,
      hormoneBoosters: context.hormoneBoosters,
    })),
    reader('get_workout_and_sleep', 'Today\'s workout focus, tonight\'s sleep habit, and whether winter mode is on.', () => ({
      workoutFocus: context.workoutFocus,
      sleepFixTonight: context.sleepFixTonight,
      winterMode: context.winterMode,
    })),
    reader('get_safety_notes', 'Safety notes about her cycle that the coaching must never contradict.', () => ({ safetyAlerts: context.safetyAlerts })),
  ];
}

async function coachWithModel(context, modelId) {
  const agent = new Agent({
    model: await createAgentModel(modelId, { temperature: 0.6, maxTokens: 4096 }),
    systemPrompt: SYSTEM_PROMPT,
    tools: planTools(context),
    structuredOutputSchema: coachOutputSchema,
    printer: false,
    retryStrategy: null,
  });
  const result = await agent.invoke('Read her day with the tools, then write today\'s coaching.', {
    cancelSignal: AbortSignal.timeout(env.AI_TIMEOUT_MS),
    limits: { turns: 8, structuredOutputAttempts: 2 },
  });
  if (!result.structuredOutput) throw new Error(`Coach agent stopped without coaching (${result.stopReason})`);
  return coachOutputSchema.parse(result.structuredOutput);
}

/**
 * A Strands agent (Bedrock or Gemini, see AI_PROVIDER) writes the coaching: it reads the computed plan
 * through tools and returns the coach schema. Tries the fallback model when the main one fails; throws so the caller can fall back
 * to the rule-based coach.
 */
export async function writeAiCoaching(context, { models } = {}) {
  models ??= await aiModels();
  const failures = [];
  for (const model of models) {
    try {
      return { coaching: await coachWithModel(context, model), model };
    } catch (error) {
      failures.push(`${model}: ${error.message}`);
    }
  }
  throw new Error(failures.join(' | '));
}