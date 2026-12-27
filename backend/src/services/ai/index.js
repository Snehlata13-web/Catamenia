import { BedrockModel } from '@strands-agents/sdk';
import { env } from '../../config/env.js';
import * as bedrock from './bedrock.js';

const useGemini = () => env.AI_PROVIDER === 'gemini';
const loadGemini = () => import('./gemini.js');

/** The text models to try in order for the configured provider. */
export async function aiModels() {
  return useGemini() ? (await loadGemini()).geminiModels() : bedrock.bedrockModels();
}

/** The models that read menu photos. Gemini models read images themselves. */
export async function visionModels() {
  return useGemini() ? (await loadGemini()).geminiModels() : [env.BEDROCK_VISION_MODEL_ID];
}

/** JSON matching `schema` from the configured provider; see bedrock.js / gemini.js for the contract. */
export async function generateJson(options) {
  return useGemini() ? (await loadGemini()).generateJson(options) : bedrock.generateJson(options);
}

/** A Strands model for the coach agent on the configured provider. */
export async function createAgentModel(modelId, { temperature, maxTokens }) {
  if (!useGemini()) return new BedrockModel({ region: env.BEDROCK_REGION, modelId, temperature, maxTokens });
  const [{ GoogleModel }, { geminiThinkingConfig }] = await Promise.all([import('@strands-agents/sdk/models/google'), loadGemini()]);
  return new GoogleModel({
    apiKey: env.GEMINI_API_KEY,
    modelId,
    params: { temperature, maxOutputTokens: maxTokens, thinkingConfig: geminiThinkingConfig(modelId) },
  });
}

export const providerName = () => env.AI_PROVIDER;