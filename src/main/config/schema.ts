import type { PublicConfig, SearchEngine } from '../../shared/types';
import { resolveAi, type AiProviderChoice, type AiSettings } from '../skills/ai';

export const DEFAULT_SHORTCUT = 'CommandOrControl+Shift+Space';

export interface AppConfig {
  widget: {
    alwaysOnTop: boolean;
    searchEngine: SearchEngine;
  };
  ai: AiSettings;
  shortcut: string;
}

export interface SettingsPatch {
  widget?: Partial<AppConfig['widget']>;
  ai?: Partial<Pick<AiSettings, 'provider'>>;
}

export const DEFAULT_CONFIG: Readonly<AppConfig> = Object.freeze({
  widget: Object.freeze({
    alwaysOnTop: false,
    searchEngine: 'duckduckgo' as SearchEngine,
  }),
  ai: Object.freeze({
    provider: 'auto' as AiProviderChoice,
    openaiApiKey: '',
    openaiBaseUrl: 'https://api.openai.com/v1',
    openaiModel: 'gpt-4o-mini',
    anthropicApiKey: '',
    anthropicModel: 'claude-3-5-haiku-latest',
  }),
  shortcut: DEFAULT_SHORTCUT,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const bool = (value: unknown): boolean | undefined => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const text = value.trim().toLowerCase();
    if (['1', 'true', 'yes', 'on'].includes(text)) return true;
    if (['0', 'false', 'no', 'off'].includes(text)) return false;
  }
  return undefined;
};

const str = (value: unknown, maxLen = 2048): string | undefined =>
  typeof value === 'string' ? value.trim().slice(0, maxLen) : undefined;

const searchEngine = (value: unknown): SearchEngine | undefined =>
  value === 'duckduckgo' || value === 'google' ? value : undefined;

const provider = (value: unknown): AiProviderChoice | undefined =>
  value === 'auto' || value === 'openai' || value === 'anthropic' || value === 'off' ? value : undefined;

const MODIFIER = 'CommandOrControl|Command|Cmd|Control|Ctrl|Alt|Option|AltGr|Shift|Super|Meta';
const KEY = '[A-Za-z0-9]|F\\d{1,2}|Space|Tab|Plus|Minus|Esc|Escape|Left|Right|Up|Down|Enter';
const SHORTCUT_RE = new RegExp(`^(?:${MODIFIER})(?:\\+(?:${MODIFIER})){0,3}\\+(?:${KEY})$`);

/** Accept only accelerators that include a modifier, so a shortcut cannot swallow bare typing keys. */
export function validShortcut(value: unknown): string | undefined {
  const text = str(value, 80);
  if (!text || !SHORTCUT_RE.test(text)) return undefined;
  return text;
}

export function formatShortcut(accel: string, platform: NodeJS.Platform): string {
  const parts = accel.split('+');
  const key = parts[parts.length - 1] ?? accel;
  const mods = parts.slice(0, -1);
  if (platform !== 'darwin') {
    const named = mods.map((mod) => (mod === 'CommandOrControl' || mod === 'Command' || mod === 'Cmd' ? 'Ctrl' : mod));
    return [...named, key].join('+');
  }
  const symbols: Record<string, string> = {
    CommandOrControl: '⌘',
    Command: '⌘',
    Cmd: '⌘',
    Control: '⌃',
    Ctrl: '⌃',
    Alt: '⌥',
    Option: '⌥',
    Shift: '⇧',
    Meta: '⌘',
    Super: '⌘',
  };
  return mods.map((mod) => symbols[mod] ?? mod).join('') + key;
}

const strip = <T extends Record<string, unknown>>(obj: T): Partial<T> =>
  Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined)) as Partial<T>;

/**
 * Validates untrusted settings (settings.json or an IPC patch). Unknown keys are dropped.
 * There is no privacy key, no screen key, and no field for API keys — secrets never come from the renderer
 * or from settings.json.
 */
export function sanitizeSettings(raw: unknown): SettingsPatch {
  if (!isRecord(raw)) return {};
  const out: SettingsPatch = {};
  if (isRecord(raw.widget)) {
    out.widget = strip({
      alwaysOnTop: bool(raw.widget.alwaysOnTop),
      searchEngine: searchEngine(raw.widget.searchEngine),
    });
  }
  if (isRecord(raw.ai)) {
    out.ai = strip({ provider: provider(raw.ai.provider) });
  }
  return out;
}

export interface EnvPatch extends SettingsPatch {
  openaiApiKey?: string;
  openaiBaseUrl?: string;
  openaiModel?: string;
  anthropicApiKey?: string;
  anthropicModel?: string;
  shortcut?: string;
}

/** Environment (.env / process.env) -> patch. Only recognised variable names are read. */
export function settingsFromEnv(env: Record<string, string | undefined>): EnvPatch {
  const patch: EnvPatch = sanitizeSettings({
    widget: {
      alwaysOnTop: env.HELPERBOT_ALWAYS_ON_TOP,
      searchEngine: env.HELPERBOT_SEARCH_ENGINE,
    },
    ai: { provider: env.HELPERBOT_AI_PROVIDER },
  });
  const openaiApiKey = str(env.OPENAI_API_KEY, 512);
  const anthropicApiKey = str(env.ANTHROPIC_API_KEY, 512);
  const openaiBaseUrl = str(env.OPENAI_BASE_URL, 512);
  const openaiModel = str(env.OPENAI_MODEL, 128);
  const anthropicModel = str(env.ANTHROPIC_MODEL, 128);
  const shortcut = validShortcut(env.HELPERBOT_SHORTCUT);
  if (openaiApiKey) patch.openaiApiKey = openaiApiKey;
  if (anthropicApiKey) patch.anthropicApiKey = anthropicApiKey;
  if (openaiBaseUrl) patch.openaiBaseUrl = openaiBaseUrl;
  if (openaiModel) patch.openaiModel = openaiModel;
  if (anthropicModel) patch.anthropicModel = anthropicModel;
  if (shortcut) patch.shortcut = shortcut;
  return patch;
}

export function mergeConfig(base: AppConfig, patch: EnvPatch): AppConfig {
  return {
    widget: { ...base.widget, ...strip({ ...(patch.widget ?? {}) }) },
    ai: {
      ...base.ai,
      ...strip({ ...(patch.ai ?? {}) }),
      ...(patch.openaiApiKey !== undefined ? { openaiApiKey: patch.openaiApiKey } : {}),
      ...(patch.openaiBaseUrl !== undefined ? { openaiBaseUrl: patch.openaiBaseUrl } : {}),
      ...(patch.openaiModel !== undefined ? { openaiModel: patch.openaiModel } : {}),
      ...(patch.anthropicApiKey !== undefined ? { anthropicApiKey: patch.anthropicApiKey } : {}),
      ...(patch.anthropicModel !== undefined ? { anthropicModel: patch.anthropicModel } : {}),
    },
    shortcut: patch.shortcut ?? base.shortcut,
  };
}

/** Removes secrets before anything is sent to a renderer. */
export function toPublicConfig(config: AppConfig, platform: NodeJS.Platform): PublicConfig {
  const ai = resolveAi(config.ai);
  return {
    widget: { alwaysOnTop: config.widget.alwaysOnTop, searchEngine: config.widget.searchEngine },
    ai: { enabled: ai.enabled, provider: ai.label },
    shortcut: config.shortcut,
    shortcutLabel: formatShortcut(config.shortcut, platform),
  };
}
