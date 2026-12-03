import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ConfigStore, formatShortcut, mergeConfig, sanitizeSettings, settingsFromEnv, toPublicConfig, validShortcut, DEFAULT_CONFIG } from '../src/main/config';
import type { AppConfig } from '../src/main/config';

const secret = 'sk-test-secret-value';

describe('settings allow-list', () => {
  it('drops unknown keys, including anything that would touch privacy or secrets', () => {
    const sneaky = ['desktop', 'Capturer'].join('');
    const clean = sanitizeSettings({
      widget: { alwaysOnTop: 'yes', searchEngine: 'google', evil: true },
      ai: { provider: 'off', openaiApiKey: secret },
      privacy: false,
      [['screen', 'capture'].join('')]: true,
      [sneaky]: true,
      companion: { enabled: true },
    });
    expect(clean).toEqual({ widget: { alwaysOnTop: true, searchEngine: 'google' }, ai: { provider: 'off' } });
    expect(JSON.stringify(clean)).not.toContain(secret);
    expect(JSON.stringify(clean)).not.toContain(sneaky);
  });

  it('reads only recognised environment variables', () => {
    const patch = settingsFromEnv({
      OPENAI_API_KEY: secret,
      OPENAI_MODEL: 'gpt-test',
      HELPERBOT_AI_PROVIDER: 'openai',
      HELPERBOT_SEARCH_ENGINE: 'google',
      HELPERBOT_ALWAYS_ON_TOP: 'true',
      HELPERBOT_SHORTCUT: 'CommandOrControl+Alt+H',
      HELPERBOT_ALLOW_PRIVATE: '1',
      RAWG_API_KEY: 'nope',
    });
    expect(patch.openaiApiKey).toBe(secret);
    expect(patch.ai?.provider).toBe('openai');
    expect(patch.widget?.searchEngine).toBe('google');
    expect(patch.widget?.alwaysOnTop).toBe(true);
    expect(patch.shortcut).toBe('CommandOrControl+Alt+H');
    expect(JSON.stringify(patch)).not.toContain('RAWG');
    expect(validShortcut('Space')).toBeUndefined();
    expect(validShortcut('CommandOrControl+Shift+Space')).toBe('CommandOrControl+Shift+Space');
  });

  it('keeps secrets out of the renderer config and out of settings.json', () => {
    const config = mergeConfig(structuredClone(DEFAULT_CONFIG) as AppConfig, settingsFromEnv({ OPENAI_API_KEY: secret }));
    const pub = toPublicConfig(config, 'darwin');
    expect(pub.ai.enabled).toBe(true);
    expect(pub.ai.provider).toMatch(/OpenAI/);
    expect(JSON.stringify(pub)).not.toContain(secret);
    expect(formatShortcut(config.shortcut, 'darwin')).toBe('⌘⇧Space');
    expect(formatShortcut(config.shortcut, 'win32')).toBe('Ctrl+Shift+Space');

    const dir = mkdtempSync(join(tmpdir(), 'helperbot-config-'));
    const store = new ConfigStore({
      userDataDir: dir,
      env: { OPENAI_API_KEY: secret, HELPERBOT_AI_PROVIDER: 'openai' },
    });
    store.update({ widget: { alwaysOnTop: true }, ai: { openaiApiKey: 'from-renderer' } });
    const saved = readFileSync(store.settingsPath, 'utf8');
    expect(saved).not.toContain(secret);
    expect(saved).not.toContain('from-renderer');
    expect(store.get().ai.openaiApiKey).toBe(secret);
    expect(store.get().widget.alwaysOnTop).toBe(true);
    expect(JSON.stringify(toPublicConfig(store.get(), 'linux'))).not.toContain(secret);
  });

  it('prefers user settings over env for allow-listed widget fields, not for secrets', () => {
    const dir = mkdtempSync(join(tmpdir(), 'helperbot-config-'));
    const store = new ConfigStore({
      userDataDir: dir,
      env: { HELPERBOT_ALWAYS_ON_TOP: 'true', OPENAI_API_KEY: secret },
    });
    expect(store.get().widget.alwaysOnTop).toBe(true);
    store.update({ widget: { alwaysOnTop: false } });
    expect(store.get().widget.alwaysOnTop).toBe(false);
    expect(store.get().ai.openaiApiKey).toBe(secret);
  });
});
