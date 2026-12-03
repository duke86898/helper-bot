/**
 * Optional free-form answers. Built-in commands do not use this.
 * No tools are sent, and nothing about the screen is attached — the app has nothing to attach.
 */

export type AiProviderChoice = 'auto' | 'openai' | 'anthropic' | 'off';

export interface AiSettings {
  provider: AiProviderChoice;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
  anthropicApiKey: string;
  anthropicModel: string;
}

export interface ResolvedAi {
  enabled: boolean;
  provider: 'openai' | 'anthropic' | 'off';
  label: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export const AI_SYSTEM_PROMPT = [
  'You are HelperBot, a concise desktop helper.',
  'You cannot see the user\'s screen, desktop, or other applications\' windows. Never claim that you can, and never ask them to share a capture of the screen.',
  'You cannot open or inspect private or incognito browser windows. Do not give instructions that would make HelperBot do that.',
  'The app itself handles timers, reminders, notes, calculations, unit conversions, opening normal http(s) links and apps, web search, clipboard text, and the date and time.',
  'You have no tools. Answer in plain text. Keep answers short.',
].join(' ');

const HISTORY_TURNS = 8;
const MAX_TURN_CHARS = 2000;
const MAX_ANSWER_CHARS = 8000;

export class AiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiError';
  }
}

/** https anywhere, or http only on localhost. Anything else disables the client. */
export function isSafeAiBaseUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    const local = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
    if (url.protocol === 'https:') return true;
    return url.protocol === 'http:' && local;
  } catch {
    return false;
  }
}

export function resolveAi(ai: AiSettings): ResolvedAi {
  if (ai.provider === 'off') return { enabled: false, provider: 'off', label: 'Local skills' };

  const openAiReady = ai.openaiApiKey.trim() !== '' && isSafeAiBaseUrl(ai.openaiBaseUrl);
  const anthropicReady = ai.anthropicApiKey.trim() !== '';

  if (ai.provider === 'openai') {
    if (!openAiReady) return { enabled: false, provider: 'off', label: 'Local skills' };
    return { enabled: true, provider: 'openai', label: 'AI · OpenAI' };
  }
  if (ai.provider === 'anthropic') {
    if (!anthropicReady) return { enabled: false, provider: 'off', label: 'Local skills' };
    return { enabled: true, provider: 'anthropic', label: 'AI · Anthropic' };
  }
  if (openAiReady) return { enabled: true, provider: 'openai', label: 'AI · OpenAI' };
  if (anthropicReady) return { enabled: true, provider: 'anthropic', label: 'AI · Anthropic' };
  return { enabled: false, provider: 'off', label: 'Local skills' };
}

export interface AiClient {
  readonly enabled: boolean;
  readonly label: string;
  answer(input: string, history: readonly ChatTurn[]): Promise<string>;
}

type FetchLike = (input: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

function recentHistory(history: readonly ChatTurn[]): ChatTurn[] {
  const clean: ChatTurn[] = [];
  for (const turn of history) {
    if (turn.role !== 'user' && turn.role !== 'assistant') continue;
    if (typeof turn.text !== 'string' || turn.text.trim() === '') continue;
    clean.push({ role: turn.role, text: turn.text.slice(0, MAX_TURN_CHARS) });
  }
  return clean.slice(-HISTORY_TURNS * 2);
}

function disabled(label: string): AiClient {
  return {
    enabled: false,
    label,
    answer(): Promise<string> {
      return Promise.reject(new AiError('AI is not configured.'));
    },
  };
}

export function createAiClient(ai: AiSettings, fetchImpl: FetchLike = fetch as unknown as FetchLike): AiClient {
  const resolved = resolveAi(ai);
  if (!resolved.enabled || resolved.provider === 'off') return disabled(resolved.label);

  return {
    enabled: true,
    label: resolved.label,
    async answer(input: string, history: readonly ChatTurn[]): Promise<string> {
      const turns = recentHistory(history);
      try {
        if (resolved.provider === 'anthropic') return await completeAnthropic(ai, turns, input, fetchImpl);
        return await completeOpenAi(ai, turns, input, fetchImpl);
      } catch (err) {
        if (err instanceof AiError) throw err;
        const message = err instanceof Error ? err.message : 'network error';
        if (ai.openaiApiKey && message.includes(ai.openaiApiKey)) throw new AiError('The AI request failed.');
        if (ai.anthropicApiKey && message.includes(ai.anthropicApiKey)) throw new AiError('The AI request failed.');
        throw new AiError(message.slice(0, 180) || 'The AI request failed.');
      }
    },
  };
}

async function completeOpenAi(ai: AiSettings, history: ChatTurn[], input: string, fetchImpl: FetchLike): Promise<string> {
  const base = ai.openaiBaseUrl.replace(/\/$/, '');
  const messages = [
    { role: 'system', content: AI_SYSTEM_PROMPT },
    ...history.map((turn) => ({ role: turn.role, content: turn.text })),
    { role: 'user', content: input },
  ];
  const response = await fetchImpl(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${ai.openaiApiKey}`,
    },
    body: JSON.stringify({ model: ai.openaiModel, temperature: 0.3, messages }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new AiError(`The AI service returned HTTP ${response.status}.`);
  const body = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
  const content = body.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || content.trim() === '') throw new AiError('The AI service returned an empty answer.');
  return content.trim().slice(0, MAX_ANSWER_CHARS);
}

async function completeAnthropic(ai: AiSettings, history: ChatTurn[], input: string, fetchImpl: FetchLike): Promise<string> {
  const messages = [
    ...history.map((turn) => ({ role: turn.role, content: turn.text })),
    { role: 'user' as const, content: input },
  ];
  const response = await fetchImpl('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ai.anthropicApiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: ai.anthropicModel,
      max_tokens: 800,
      system: AI_SYSTEM_PROMPT,
      messages,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new AiError(`The AI service returned HTTP ${response.status}.`);
  const body = (await response.json()) as { content?: { text?: unknown }[] };
  const text = body.content?.[0]?.text;
  if (typeof text !== 'string' || text.trim() === '') throw new AiError('The AI service returned an empty answer.');
  return text.trim().slice(0, MAX_ANSWER_CHARS);
}
