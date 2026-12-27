import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const generateContent = vi.fn();
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

process.env.GEMINI_API_KEY = 'test-key';
const { generateJson } = await import('../../src/services/ai/gemini.js');

const schema = z.object({ answer: z.string() });
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const ask = (extra = {}) => generateJson({ models: MODELS, timeoutMs: 1000, systemInstruction: 'Be brief.', prompt: 'Hi', schema, ...extra });

describe('generateJson (Gemini)', () => {
  beforeEach(() => generateContent.mockReset());

  it('asks for JSON matching the schema and returns the parsed answer', async () => {
    generateContent.mockResolvedValue({ text: '{"answer":"ok"}' });
    await expect(ask()).resolves.toEqual({ data: { answer: 'ok' }, model: MODELS[0] });

    const [request] = generateContent.mock.calls[0];
    expect(request.model).toBe(MODELS[0]);
    expect(request.config.systemInstruction).toBe('Be brief.');
    expect(request.config.responseMimeType).toBe('application/json');
    expect(request.config.responseJsonSchema.properties).toHaveProperty('answer');
    expect(request.config.thinkingConfig).toEqual({ thinkingLevel: 'MINIMAL' });
  });

  it('sends images as base64 inline data before the prompt text', async () => {
    generateContent.mockResolvedValue({ text: '{"answer":"menu"}' });
    await ask({ images: [{ format: 'jpeg', source: { bytes: new Uint8Array([1, 2]) } }] });

    const { parts } = generateContent.mock.calls[0][0].contents[0];
    expect(parts[0]).toEqual({ inlineData: { mimeType: 'image/jpeg', data: Buffer.from([1, 2]).toString('base64') } });
    expect(parts[1]).toEqual({ text: 'Hi' });
  });

  it('falls back to the next model when one fails', async () => {
    generateContent.mockRejectedValueOnce(new Error('quota exceeded')).mockResolvedValueOnce({ text: '{"answer":"ok"}' });
    await expect(ask()).resolves.toEqual({ data: { answer: 'ok' }, model: MODELS[1] });
  });

  it('throws with every failure when all models fail or the JSON does not match', async () => {
    generateContent.mockRejectedValueOnce(new Error('quota exceeded')).mockResolvedValueOnce({ text: '{"wrong":1}' });
    await expect(ask()).rejects.toThrow(/gemini-3\.5-flash-lite: quota exceeded \| gemini-3\.1-flash-lite:/);
  });
});