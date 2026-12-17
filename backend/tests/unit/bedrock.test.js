import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const send = vi.fn();
vi.mock('@aws-sdk/client-bedrock-runtime', () => ({
  BedrockRuntimeClient: class {
    send = send;
  },
  ConverseCommand: class {
    constructor(input) {
      this.input = input;
    }
  },
}));

const { generateJson } = await import('../../src/services/ai/bedrock.js');

const schema = z.object({ answer: z.string() });
const MODELS = ['apac.amazon.nova-pro-v1:0', 'apac.amazon.nova-lite-v1:0'];
const toolReply = (input) => ({ output: { message: { content: [{ toolUse: { name: 'respond', input } }] } } });
const ask = (extra = {}) => generateJson({ models: MODELS, timeoutMs: 1000, systemInstruction: 'Be brief.', prompt: 'Hi', schema, ...extra });

describe('generateJson (Bedrock Converse)', () => {
  beforeEach(() => send.mockReset());

  it('forces the response tool with the schema and returns the parsed answer', async () => {
    send.mockResolvedValue(toolReply({ answer: 'ok' }));
    await expect(ask()).resolves.toEqual({ data: { answer: 'ok' }, model: MODELS[0] });

    const { input } = send.mock.calls[0][0];
    expect(input.modelId).toBe(MODELS[0]);
    expect(input.toolConfig.toolChoice).toEqual({ tool: { name: 'respond' } });
    expect(input.toolConfig.tools[0].toolSpec.inputSchema.json.properties).toHaveProperty('answer');
    expect(input.system).toEqual([{ text: 'Be brief.' }]);
  });

  it('sends images before the prompt text', async () => {
    send.mockResolvedValue(toolReply({ answer: 'menu' }));
    const image = { format: 'jpeg', source: { bytes: new Uint8Array([1, 2]) } };
    await ask({ images: [image] });
    expect(send.mock.calls[0][0].input.messages[0].content).toEqual([{ image }, { text: 'Hi' }]);
  });

  it('tries the fallback model, and rejects when every model fails or breaks the schema', async () => {
    send.mockRejectedValueOnce(new Error('ThrottlingException')).mockResolvedValueOnce(toolReply({ answer: 'late' }));
    expect((await ask()).model).toBe(MODELS[1]);

    send.mockResolvedValueOnce(toolReply({ wrong: 1 })).mockResolvedValueOnce({ output: { message: { content: [{ text: 'plain text' }] } } });
    await expect(ask()).rejects.toThrow(/nova-pro[\s\S]*nova-lite[\s\S]*no structured response/);
  });
});
