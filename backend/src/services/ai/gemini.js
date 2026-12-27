import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../../config/env.js';

let client = null;

function getClient() {
  if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set');
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return client;
}

/** The models to try in order: the main one, then the fallback (skipped when empty). */
export function geminiModels() {
  return [env.GEMINI_MODEL_ID, env.GEMINI_FALLBACK_MODEL_ID].filter(Boolean);
}

// Gemini 2.5 can turn thinking off; Gemini 3.x Flash-Lite only goes down to "minimal".
export const geminiThinkingConfig = (model) => (model.startsWith('gemini-2.5') ? { thinkingBudget: 0 } : { thinkingLevel: 'MINIMAL' });

function toJsonSchema(schema) {
  const { $schema: _ignored, ...jsonSchema } = z.toJSONSchema(schema);
  return jsonSchema;
}

const toImagePart = (image) => ({
  inlineData: { mimeType: `image/${image.format}`, data: Buffer.from(image.source.bytes).toString('base64') },
});

async function generateWithModel({ model, timeoutMs, systemInstruction, prompt, images = [], schema, temperature }) {
  const response = await getClient().models.generateContent({
    model,
    contents: [{ role: 'user', parts: [...images.map(toImagePart), { text: prompt }] }],
    config: {
      systemInstruction,
      temperature,
      maxOutputTokens: 4096,
      responseMimeType: 'application/json',
      responseJsonSchema: toJsonSchema(schema),
      thinkingConfig: geminiThinkingConfig(model),
      abortSignal: AbortSignal.timeout(timeoutMs),
    },
  });
  if (!response.text) throw new Error('Gemini returned no structured response');
  return schema.parse(JSON.parse(response.text));
}

/**
 * Same contract as the Bedrock `generateJson`: JSON matching `schema`, trying each model in order, and
 * throwing when every model fails so callers can fall back to deterministic logic.
 * `images` use the Converse shape, e.g. { format: 'jpeg', source: { bytes } }.
 */
export async function generateJson({ models = geminiModels(), timeoutMs = env.AI_TIMEOUT_MS, systemInstruction, prompt, images, schema, temperature = 0.4 }) {
  const failures = [];
  for (const model of models) {
    try {
      return { data: await generateWithModel({ model, timeoutMs, systemInstruction, prompt, images, schema, temperature }), model };
    } catch (error) {
      failures.push(`${model}: ${error.message}`);
    }
  }
  throw new Error(failures.join(' | '));
}