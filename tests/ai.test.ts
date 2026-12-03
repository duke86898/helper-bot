import { describe, expect, it, vi } from 'vitest';
import { AI_SYSTEM_PROMPT, AiError, createAiClient, isSafeAiBaseUrl, resolveAi, type AiSettings } from '../src/main/skills/ai';

const base: AiSettings = {
  provider: 'auto',
  openaiApiKey: '',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiModel: 'gpt-test',
  anthropicApiKey: '',
  anthropicModel: 'claude-test',
};

describe('AI client', () => {
  it('stays off without a key and rejects unsafe base URLs', () => {
    expect(resolveAi(base).enabled).toBe(false);
    expect(resolveAi({ ...base, provider: 'off', openaiApiKey: 'sk-x' }).enabled).toBe(false);
    expect(isSafeAiBaseUrl('https://api.openai.com/v1')).toBe(true);
    expect(isSafeAiBaseUrl('http://localhost:11434/v1')).toBe(true);
    expect(isSafeAiBaseUrl('http://example.com/v1')).toBe(false);
    expect(isSafeAiBaseUrl('file:///tmp/x')).toBe(false);
    expect(resolveAi({ ...base, provider: 'openai', openaiApiKey: 'sk-x', openaiBaseUrl: 'http://example.com' }).enabled).toBe(false);
  });

  it('prefers OpenAI in auto mode and can select Anthropic', () => {
    expect(resolveAi({ ...base, openaiApiKey: 'sk-x', anthropicApiKey: 'ant' }).provider).toBe('openai');
    expect(resolveAi({ ...base, anthropicApiKey: 'ant' }).provider).toBe('anthropic');
    expect(resolveAi({ ...base, provider: 'anthropic', openaiApiKey: 'sk-x', anthropicApiKey: 'ant' }).provider).toBe('anthropic');
  });

  it('sends text only, with the screen rule in the system prompt, and no tools', async () => {
    const bodies: unknown[] = [];
    const fetchImpl = vi.fn(async (_url: string, init: { body: string; headers: Record<string, string> }) => {
      bodies.push(JSON.parse(init.body) as unknown);
      expect(init.headers.authorization).toBe('Bearer sk-secret');
      return {
        ok: true,
        status: 200,
        json: async () => ({ choices: [{ message: { content: 'Hello from AI' } }] }),
      };
    });
    const client = createAiClient({ ...base, provider: 'openai', openaiApiKey: 'sk-secret' }, fetchImpl);
    expect(client.enabled).toBe(true);
    await expect(client.answer('What is a pomodoro?', [{ role: 'user', text: 'earlier' }])).resolves.toBe('Hello from AI');
    const body = bodies[0] as { tools?: unknown; messages: { role: string; content: string }[] };
    expect(body.tools).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain('image_url');
    expect(JSON.stringify(body)).not.toContain(['desktop', 'Capturer'].join(''));
    expect(body.messages[0]?.content).toBe(AI_SYSTEM_PROMPT);
    expect(AI_SYSTEM_PROMPT).toMatch(/cannot see the user's screen/i);
    expect(AI_SYSTEM_PROMPT).toMatch(/private or incognito/i);
    expect(body.messages.map((message) => message.role)).toEqual(['system', 'user', 'user']);
  });

  it('calls Anthropic without putting the key in the error', async () => {
    const key = 'ant-secret-key';
    const fetchImpl = vi.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: key }),
    }));
    const client = createAiClient({ ...base, provider: 'anthropic', anthropicApiKey: key }, fetchImpl);
    await expect(client.answer('Hi', [])).rejects.toThrow(/HTTP 401/);
    try {
      await client.answer('Hi', []);
    } catch (err) {
      expect(err).toBeInstanceOf(AiError);
      expect(String(err)).not.toContain(key);
    }
  });

  it('strips a key if a transport error echoes it', async () => {
    const key = 'sk-super-secret';
    const fetchImpl = vi.fn(async () => {
      throw new Error(`connect ${key} failed`);
    });
    const client = createAiClient({ ...base, openaiApiKey: key, provider: 'openai' }, fetchImpl);
    await expect(client.answer('Hi', [])).rejects.toThrow(/failed/);
    try {
      await client.answer('Hi', []);
    } catch (err) {
      expect(String(err)).not.toContain(key);
    }
  });
});
