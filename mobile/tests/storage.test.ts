import { existsSync } from 'fs';
import { writeFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { dumpFiles, resetFiles } from '../shims/fs';
import { bindFilePersistence, DATA_FILES, hydrateFiles, storageKey, type Kv } from '../src/engine/files';
import { Host } from '../src/engine/host';
import { createNotifier } from '../src/engine/notify';
import { defaultPhoneSettings, loadPhoneSettings, savePhoneSettings, type SecretStore } from '../src/engine/settings';

function mapStore(initial?: Record<string, string>): SecretStore & Kv & { dump(): Record<string, string> } {
  const values = new Map(Object.entries(initial ?? {}));
  return {
    async get(key) {
      return values.get(key) ?? null;
    },
    async set(key, value) {
      values.set(key, value);
    },
    async remove(key) {
      values.delete(key);
    },
    dump() {
      return Object.fromEntries(values);
    },
  };
}

beforeEach(() => {
  resetFiles();
});

describe('phone storage', () => {
  it('keeps the desktop JSON files in memory, not on the computer disk', () => {
    writeFileSync('/helperbot/only-in-memory.txt', 'hi');
    expect(existsSync('/helperbot/only-in-memory.txt')).toBe(false);
    expect(dumpFiles()['/helperbot/only-in-memory.txt']).toBe('hi');
  });

  it('saves notes into device storage and loads them again', async () => {
    const kv = mapStore();
    bindFilePersistence(kv);
    let n = 0;
    const host = new Host({
      notifier: createNotifier(null),
      clipboard: { readText: () => '', writeText() {}, clear() {} },
      openUrl: async () => undefined,
      ids: () => {
        n += 1;
        return `id${n}`;
      },
    });
    await host.submit('note Eggs');
    await Promise.resolve();
    const saved = kv.dump();
    expect(saved[storageKey(DATA_FILES.notes)]).toContain('Eggs');
    expect(JSON.stringify(saved)).not.toContain('sk-');

    resetFiles();
    await hydrateFiles(kv);
    const again = new Host({
      notifier: createNotifier(null),
      clipboard: { readText: () => '', writeText() {}, clear() {} },
      openUrl: async () => undefined,
      ids: () => 'zz',
    });
    expect((await again.submit('notes')).reply.text).toMatch(/Eggs/);
  });

  it('stores API keys only in the secret store', async () => {
    const secrets = mapStore();
    const plain = mapStore();
    const settings = defaultPhoneSettings();
    settings.ai.openaiApiKey = '  sk-test-key  ';
    settings.ai.provider = 'openai';
    settings.searchEngine = 'google';
    await savePhoneSettings(secrets, settings);
    expect(plain.dump()).toEqual({});
    expect(JSON.stringify(dumpFiles())).not.toContain('sk-test-key');
    const loaded = await loadPhoneSettings(secrets);
    expect(loaded.ai.openaiApiKey).toBe('sk-test-key');
    expect(loaded.ai.provider).toBe('openai');
    expect(loaded.searchEngine).toBe('google');
    expect(loaded.ai.openaiBaseUrl).toBe('https://api.openai.com/v1');

    settings.ai.openaiApiKey = '   ';
    await savePhoneSettings(secrets, settings);
    expect(await secrets.get('helperbot.openaiApiKey')).toBeNull();
  });
});
