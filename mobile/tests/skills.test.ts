import { beforeEach, describe, expect, it } from 'vitest';
import { readJsonFile, writeJsonFile } from '../../src/main/storage/jsonFile';
import { planOpen } from '../../src/main/skills/lib/openPlan';
import type { AiSettings } from '../../src/main/skills/ai';
import type { ClipboardPort } from '../../src/main/skills/types';
import type { SearchEngine } from '../../src/shared/types';
import { wantsClipboardRead } from '../src/engine/clipboardIntent';
import { DATA_FILES } from '../src/engine/files';
import { Host } from '../src/engine/host';
import { createNotifier, type NotificationBridge } from '../src/engine/notify';
import { resetFiles } from '../shims/fs';

const NOW = new Date(2026, 11, 3, 20, 0, 0);

interface BridgeSpy extends NotificationBridge {
  scheduled: { id: string; date: number }[];
  cancelled: string[];
  asks: number;
}

function memoryBridge(): BridgeSpy {
  const scheduled: BridgeSpy['scheduled'] = [];
  const cancelled: string[] = [];
  let permission: 'granted' | 'denied' | 'undetermined' = 'undetermined';
  let asks = 0;
  return {
    scheduled,
    cancelled,
    get asks() {
      return asks;
    },
    async getPermission() {
      return permission;
    },
    async requestPermission() {
      asks += 1;
      permission = 'granted';
      return 'granted';
    },
    async schedule(input) {
      scheduled.push({ id: input.identifier, date: input.date.getTime() });
    },
    async cancel(id) {
      cancelled.push(id);
    },
    show() {},
  };
}

function memoryClipboard(): ClipboardPort & { value: string } {
  let value = '';
  return {
    get value() {
      return value;
    },
    readText: () => value,
    writeText: (text) => {
      value = text;
    },
    clear: () => {
      value = '';
    },
  };
}

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function setup(overrides: { searchEngine?: SearchEngine; ai?: AiSettings; ids?: () => string } = {}) {
  const bridge = memoryBridge();
  const clipboard = memoryClipboard();
  const opened: string[] = [];
  let n = 0;
  const host = new Host({
    notifier: createNotifier(bridge, () => NOW.getTime()),
    clipboard,
    openUrl: async (url) => {
      opened.push(url);
    },
    now: () => NOW,
    ids: overrides.ids ?? (() => {
      n += 1;
      return `id${n}`;
    }),
    searchEngine: overrides.searchEngine,
    ai: overrides.ai,
  });
  return { host, bridge, clipboard, opened };
}

beforeEach(() => {
  resetFiles();
});

describe('phone skills', () => {
  it('calculates, converts, and tells the time with the desktop skills', async () => {
    const { host } = setup();
    expect((await host.submit('2 * (3 + 4)')).reply.text).toBe('14');
    expect((await host.submit('20% of 80')).reply.text).toBe('16');
    expect((await host.submit('10 km to miles')).reply.text).toMatch(/6\.2137/);
    expect((await host.submit('time')).reply.text).toMatch(/2026/);
    expect((await host.submit('time in Tokyo')).reply.text).toMatch(/Tokyo/);
  });

  it('saves notes on the phone and still has them after a restart', async () => {
    const first = setup();
    expect((await first.host.submit('note Buy milk')).reply.text).toMatch(/Saved note id1/);
    const second = setup();
    expect((await second.host.submit('notes')).reply.text).toMatch(/Buy milk/);
    expect((await second.host.submit('search notes milk')).reply.text).toMatch(/Buy milk/);
    expect((await second.host.submit('delete note id1')).reply.text).toMatch(/Deleted note id1/);
  });

  it('schedules a timer, lists it, and cancels the alert', async () => {
    const { host, bridge } = setup();
    const timer = await host.submit('timer 25m pomodoro');
    expect(timer.reply.text).toMatch(/Timer id1 set for 25 min — pomodoro/);
    await flush();
    expect(bridge.scheduled).toEqual([{ id: 'id1', date: NOW.getTime() + 25 * 60 * 1000 }]);
    expect(bridge.asks).toBe(1);
    expect((await host.submit('timers')).reply.text).toMatch(/pomodoro/);
    expect((await host.submit('cancel id1')).reply.text).toMatch(/Cancelled id1/);
    await flush();
    expect(bridge.cancelled).toEqual(['id1']);
  });

  it('rings a due timer in the chat when the app opens', () => {
    writeJsonFile(DATA_FILES.reminders, [
      { id: 'id9', kind: 'timer', label: 'stretch', dueAt: 1, createdAt: 1, fired: false },
    ]);
    const { host } = setup();
    host.start();
    expect(host.messages().some((message) => message.text.includes('stretch'))).toBe(true);
    host.stop();
  });

  it('copies, shows, and clears clipboard text', async () => {
    const { host, clipboard } = setup();
    expect(wantsClipboardRead('copy Hello there')).toBe(false);
    expect(wantsClipboardRead('clipboard')).toBe(true);
    expect((await host.submit('copy Hello there')).reply.text).toMatch(/Copied/);
    expect(clipboard.value).toBe('Hello there');
    expect((await host.submit('clipboard')).reply.text).toBe('Hello there');
    expect((await host.submit('clear clipboard')).reply.text).toMatch(/cleared/i);
    expect(clipboard.value).toBe('');
  });

  it('opens web links and searches, and refuses private windows, files, and capture tools', async () => {
    const { host, opened } = setup();
    await host.submit('open https://example.com/docs');
    expect(opened).toEqual(['https://example.com/docs']);
    await host.submit('search electron security');
    expect(opened[1] ?? '').toMatch(/^https:\/\/duckduckgo\.com\/\?q=electron%20security/);
    const safari = await host.submit('open Safari');
    expect(safari.reply.text).toMatch(/can't open Safari/);
    expect(opened).toHaveLength(2);
    const folder = await host.submit('open ~/Desktop');
    expect(folder.reply.text).toMatch(/can't open files or folders/);
    const priv = await host.submit('open Google Chrome --incognito');
    expect(priv.reply.text).toMatch(/private or incognito/);
    const shot = await host.submit('open Screenshot');
    expect(shot.reply.text).toMatch(/screen/);
    expect((await host.submit('open javascript:alert(1)')).reply.text).toMatch(/http, https, and mailto/);
  });

  it('uses a configured search engine', async () => {
    const { host, opened } = setup({ searchEngine: 'google' });
    await host.submit('google weather');
    expect(opened[0] ?? '').toBe('https://www.google.com/search?q=weather');
  });

  it('refuses screen requests before any link opens', async () => {
    const { host, opened } = setup({
      ai: {
        provider: 'openai',
        openaiApiKey: 'sk-test',
        openaiBaseUrl: 'https://api.openai.com/v1',
        openaiModel: 'gpt-test',
        anthropicApiKey: '',
        anthropicModel: 'claude-test',
      },
    });
    const refused = await host.submit("what's on my screen");
    expect(refused.reply.text).toMatch(/never views/);
    expect(opened).toEqual([]);
  });

  it('answers with AI when a key is set, and tells you to open Settings when it is not', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: 'Hello from AI' } }] }),
    })) as unknown as typeof fetch;
    try {
      const ai = setup({
        ai: {
          provider: 'openai',
          openaiApiKey: 'sk-test',
          openaiBaseUrl: 'https://api.openai.com/v1',
          openaiModel: 'gpt-test',
          anthropicApiKey: '',
          anthropicModel: 'claude-test',
        },
      });
      expect((await ai.host.submit('write a two-line pep talk')).reply.text).toBe('Hello from AI');
      expect((await ai.host.submit('timer 5m')).reply.text).toMatch(/^Timer/);
      const local = setup();
      const joke = await local.host.submit('tell me a joke');
      expect(joke.reply.text).toMatch(/Settings/);
      expect(joke.reply.text).not.toMatch(/\.env/);
      expect((await local.host.submit('help notes')).reply.text).toMatch(/saved on this phone/);
    } finally {
      globalThis.fetch = original;
    }
  });

  it('keeps the desktop path planner working through the phone path shim', () => {
    expect(planOpen('open ~/Desktop', { homeDir: '/Users/me', exists: () => true })).toEqual({
      kind: 'path',
      path: '/Users/me/Desktop',
    });
    writeJsonFile('/helperbot/sample.json', { ok: true });
    expect(readJsonFile('/helperbot/sample.json')).toEqual({ ok: true });
  });
});
