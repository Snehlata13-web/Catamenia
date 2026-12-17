import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { z } from 'zod';
import { env } from '../../config/env.js';

const RESPONSE_TOOL = 'respond';

let client = null;

function getClient() {
  client ??= new BedrockRuntimeClient({ region: env.BEDROCK_REGION });
  return client;
}

/** The models to try in order: the main one, then the fallback (skipped when empty). */
export function bedrockModels() {
  return [env.BEDROCK_MODEL_ID, env.BEDROCK_FALLBACK_MODEL_ID].filter(Boolean);
}

function toInputSchema(schema) {
  const { $schema: _ignored, ...jsonSchema } = z.toJSONSchema(schema);
  return jsonSchema;
}

/**
 * Forcing a single tool call is the reliable way to get JSON from every Bedrock model: the tool's input
 * schema is the response schema, and the model must fill it in.
 */
async function generateWithModel({ model, timeoutMs, systemInstruction, prompt, images = [], schema, temperature }) {
  const response = await getClient().send(
    new ConverseCommand({
      modelId: model,
      system: [{ text: systemInstruction }],
      messages: [{ role: 'user', content: [...images.map((image) => ({ image })), { text: prompt }] }],
      inferenceConfig: { temperature, maxTokens: 4096 },
      toolConfig: {
        tools: [{ toolSpec: { name: RESPONSE_TOOL, description: 'Return the answer in this exact structure.', inputSchema: { json: toInputSchema(schema) } } }],
        toolChoice: { tool: { name: RESPONSE_TOOL } },
      },
    }),
    { abortSignal: AbortSignal.timeout(timeoutMs) },
  );
  const toolUse = response.output?.message?.content?.find((block) => block.toolUse)?.toolUse;
  if (!toolUse) throw new Error('Bedrock returned no structured response');
  return schema.parse(toolUse.input);
}

/**
 * Asks Bedrock for JSON matching `schema`, trying each model in order. Throws when every model fails
 * (no access, throttling, timeout, or a response that does not match the schema) so callers can fall
 * back to deterministic logic. `images` are Converse image blocks, e.g. { format: 'jpeg', source: { bytes } }.
 */
export async function generateJson({ models = bedrockModels(), timeoutMs = env.AI_TIMEOUT_MS, systemInstruction, prompt, images, schema, temperature = 0.4 }) {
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
