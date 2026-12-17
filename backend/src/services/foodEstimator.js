import { z } from 'zod';
import { env } from '../config/env.js';
import { NUTRIENT_KEYS } from '../data/dishes.js';
import { batchGet, batchWrite } from '../db/index.js';
import { generateJson } from './ai/bedrock.js';

// Each menu analysis estimates at most this many new foods, so a long or junk menu cannot burn the AI quota.
const MAX_NEW_ESTIMATES = 8;
const FOOD_TAGS = ['refined', 'fried', 'sweet', 'caffeine', 'probiotic', 'highGI', 'wholeGrain'];

const SYSTEM_INSTRUCTION = `You are an Indian nutrition database. For each input, decide if it is a food or drink eaten
in India. If it is, give its common name and the nutrition of ONE typical serving as served in an Indian hostel mess,
PG or home (e.g. 1 katori, 1 piece, 1 plate), using IFCT (NIN) style values. If it is not a food, set isFood to false
and use zeros. Tags: refined (maida, white flour, processed), fried, sweet (added sugar), caffeine, probiotic
(fermented or curd), highGI (raises blood sugar fast), wholeGrain.`;

const nutrientRange = (max) => z.number().min(0).max(max);

const estimateSchema = z.object({
  foods: z.array(
    z.object({
      input: z.string(),
      isFood: z.boolean(),
      name: z.string().trim().min(1).max(60),
      serving: z.string().trim().max(40),
      kcal: nutrientRange(1500),
      protein: nutrientRange(80),
      carbs: nutrientRange(250),
      fiber: nutrientRange(40),
      fat: nutrientRange(100),
      iron: nutrientRange(40),
      calcium: nutrientRange(1500),
      sugar: nutrientRange(150),
      tags: z.array(z.enum(FOOD_TAGS)).max(FOOD_TAGS.length),
    }),
  ),
});

function toEstimate(row) {
  return { isFood: row.isFood, name: row.name, serving: row.serving, nutrition: row.nutrition, tags: row.tags };
}

const ESTIMATE_SK = 'ESTIMATE';
const estimateKey = (key) => ({ pk: `FOOD#${key}`, sk: ESTIMATE_SK });

async function cachedEstimates(keys) {
  if (keys.length === 0) return [];
  return batchGet([...new Set(keys)].map(estimateKey));
}

async function cacheEstimates(rows) {
  const createdAt = new Date().toISOString();
  await batchWrite(rows.map((row) => ({ PutRequest: { Item: { ...estimateKey(row.key), ...row, createdAt } } })));
}

async function estimateWithAi(keys) {
  const { data, model } = await generateJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt: `Estimate these items. Return one entry per input, in the same order, with "input" copied exactly.\n${JSON.stringify(keys)}`,
    schema: estimateSchema,
    temperature: 0.2,
  });
  const byInput = new Map(data.foods.map((food) => [food.input.trim().toLowerCase(), food]));
  return keys
    .filter((key) => byInput.has(key))
    .map((key) => {
      const food = byInput.get(key);
      return {
        key,
        isFood: food.isFood,
        name: food.name,
        serving: food.serving || '1 serving',
        nutrition: Object.fromEntries(NUTRIENT_KEYS.map((nutrient) => [nutrient, food[nutrient]])),
        tags: food.isFood ? food.tags : [],
        model,
      };
    });
}

/**
 * Nutrition estimates for foods outside the dish catalogue (keys are normalised names). Uses the
 * shared cache first and asks Bedrock only for new names; when the AI is unavailable those foods are
 * simply left out and shown as "not counted".
 */
export async function resolveFoodEstimates(keys) {
  const estimates = new Map((await cachedEstimates(keys)).map((row) => [row.key, toEstimate(row)]));
  const missing = keys.filter((key) => !estimates.has(key)).slice(0, MAX_NEW_ESTIMATES);
  if (missing.length === 0 || !env.AI_ENABLED) return estimates;

  try {
    const fresh = await estimateWithAi(missing);
    if (fresh.length > 0) await cacheEstimates(fresh);
    for (const row of fresh) estimates.set(row.key, toEstimate(row));
  } catch (error) {
    console.warn(`Food estimate failed, leaving ${missing.length} item(s) uncounted: ${error.message}`);
  }
  return estimates;
}
