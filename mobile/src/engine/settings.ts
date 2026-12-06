import type { AiProviderChoice, AiSettings } from '../../../src/main/skills/ai';
import type { SearchEngine } from '../../../src/shared/types';

export interface SecretStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface PhoneSettings {
  ai: AiSettings;
  searchEngine: SearchEngine;
}

const OPENAI_KEY = 'helperbot.openaiApiKey';
const ANTHROPIC_KEY = 'helperbot.anthropicApiKey';
const PROVIDER = 'helperbot.aiProvider';
const OPENAI_MODEL = 'helperbot.openaiModel';
const ANTHROPIC_MODEL = 'helperbot.anthropicModel';
const SEARCH = 'helperbot.searchEngine';

export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';
export const DEFAULT_ANTHROPIC_MODEL = 'claude-3-5-haiku-latest';
export const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1';

export function defaultPhoneSettings(): PhoneSettings {
  return {
    searchEngine: 'duckduckgo',
    ai: {
      provider: 'auto',
      openaiApiKey: '',
      openaiBaseUrl: DEFAULT_OPENAI_BASE_URL,
      openaiModel: DEFAULT_OPENAI_MODEL,
      anthropicApiKey: '',
      anthropicModel: DEFAULT_ANTHROPIC_MODEL,
    },
  };
}

function parseProvider(value: string | null): AiProviderChoice {
  if (value === 'openai' || value === 'anthropic' || value === 'off' || value === 'auto') return value;
  return 'auto';
}

export async function loadPhoneSettings(store: SecretStore): Promise<PhoneSettings> {
  const [openaiApiKey, anthropicApiKey, provider, openaiModel, anthropicModel, search] = await Promise.all([
    store.get(OPENAI_KEY),
    store.get(ANTHROPIC_KEY),
    store.get(PROVIDER),
    store.get(OPENAI_MODEL),
    store.get(ANTHROPIC_MODEL),
    store.get(SEARCH),
  ]);
  const defaults = defaultPhoneSettings();
  return {
    searchEngine: search === 'google' ? 'google' : 'duckduckgo',
    ai: {
      provider: parseProvider(provider),
      openaiApiKey: openaiApiKey?.trim() ?? '',
      openaiBaseUrl: defaults.ai.openaiBaseUrl,
      openaiModel: openaiModel?.trim() || defaults.ai.openaiModel,
      anthropicApiKey: anthropicApiKey?.trim() ?? '',
      anthropicModel: anthropicModel?.trim() || defaults.ai.anthropicModel,
    },
  };
}

export async function savePhoneSettings(store: SecretStore, settings: PhoneSettings): Promise<void> {
  const ai: AiSettings = {
    ...settings.ai,
    openaiApiKey: settings.ai.openaiApiKey.trim().slice(0, 500),
    anthropicApiKey: settings.ai.anthropicApiKey.trim().slice(0, 500),
    openaiModel: settings.ai.openaiModel.trim().slice(0, 100),
    anthropicModel: settings.ai.anthropicModel.trim().slice(0, 100),
    openaiBaseUrl: DEFAULT_OPENAI_BASE_URL,
  };
  await Promise.all([
    putSecret(store, OPENAI_KEY, ai.openaiApiKey),
    putSecret(store, ANTHROPIC_KEY, ai.anthropicApiKey),
    putSecret(store, PROVIDER, ai.provider),
    putSecret(store, OPENAI_MODEL, ai.openaiModel),
    putSecret(store, ANTHROPIC_MODEL, ai.anthropicModel),
    putSecret(store, SEARCH, settings.searchEngine),
  ]);
}

async function putSecret(store: SecretStore, key: string, value: string): Promise<void> {
  if (!value) {
    await store.remove(key);
    return;
  }
  await store.set(key, value);
}
