import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createRegistry, ModuleRegistry } from '../src/main/modules';
import type { HelperModule, ModuleContext } from '../src/main/modules';
import type { Ticker } from '../src/main/modules';
import { ReminderBook } from '../src/main/services/reminders';
import { NoteBook } from '../src/main/services/notes';
import { AssistantSession } from '../src/main/assistant/session';
import { createSkills } from '../src/main/skills';
import { fakeWorld } from './support';

const fake = (id: string, overrides: Partial<HelperModule> = {}): HelperModule => ({
  id,
  title: id,
  description: `${id} module`,
  start: vi.fn(),
  stop: vi.fn(),
  actions: { ping: () => 'pong' },
  ...overrides,
});

const ctx = { logger: { info() {}, warn() {}, error: vi.fn() }, now: () => 0, services: { showNotification() {} }, onFired() {} } as ModuleContext;

describe('module registry', () => {
  it('starts every module even when one throws, and stops them again', async () => {
    const good = fake('notes');
    const bad = fake('other', {
      start: () => {
        throw new Error('nope');
      },
    });
    const registry = new ModuleRegistry().register(bad).register(good);
    await registry.startAll(ctx);
    expect(good.start).toHaveBeenCalled();
    expect(registry.list().map((mod) => [mod.id, mod.running, mod.error ?? null])).toEqual([
      ['other', false, 'nope'],
      ['notes', true, null],
    ]);
    await registry.stopAll();
    expect(good.stop).toHaveBeenCalled();
    expect(registry.list().every((mod) => !mod.running)).toBe(true);
  });

  it('rejects duplicate ids and routes only declared actions', async () => {
    expect(() => new ModuleRegistry().register(fake('scheduler')).register(fake('scheduler'))).toThrow(/already registered/);
    const registry = new ModuleRegistry().register(fake('scheduler'));
    await expect(registry.invoke('scheduler', 'ping', null)).resolves.toBe('pong');
    for (const action of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'start', 'stop', 'nope']) {
      await expect(registry.invoke('scheduler', action, null)).rejects.toThrow(/Unknown action/);
    }
    await expect(registry.invoke('missing', 'ping', null)).rejects.toThrow(/Unknown module/);
    await expect(registry.invoke(42, 'ping', null)).rejects.toThrow(/Bad request/);
  });

  it('registers only the scheduler, which fires due reminders once', async () => {
    let n = 0;
    const book = new ReminderBook(null, () => `r${(n += 1)}`, () => 0);
    book.add({ kind: 'timer', label: 'tea', dueAt: 1_000 });
    const fns: (() => void)[] = [];
    const ticker: Ticker = {
      every(_ms, fn) {
        fns.push(fn);
        return {
          stop() {
            const index = fns.indexOf(fn);
            if (index >= 0) fns.splice(index, 1);
          },
        };
      },
    };
    const registry = createRegistry(book, ticker);
    expect(registry.list().map((mod) => mod.id)).toEqual(['scheduler']);
    const notifications: string[] = [];
    const fired: string[] = [];
    await registry.startAll({
      logger: ctx.logger,
      now: () => 1_000,
      services: {
        showNotification: ({ body }) => notifications.push(body),
      },
      onFired: (item) => fired.push(item.label),
    });
    expect(notifications).toEqual(['tea']);
    expect(fired).toEqual(['tea']);
    fns[0]?.();
    expect(notifications).toEqual(['tea']);
    await expect(registry.invoke('scheduler', 'cancel', 'nope')).resolves.toBe(false);
    await registry.stopAll();
    expect(fns).toEqual([]);
  });
});

describe('assistant session', () => {
  it('stores the exchange, caps history, and reloads it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'helperbot-session-'));
    const world = fakeWorld();
    const session = new AssistantSession({
      skills: createSkills(),
      context: () => world.ctx,
      now: () => 1_700_000_000_000,
      ids: (() => {
        let n = 0;
        return () => `m${(n += 1)}`;
      })(),
      file: join(dir, 'history.json'),
    });
    const first = await session.submit('2+2');
    expect(first.reply.text).toBe('4');
    expect(session.history()).toHaveLength(2);
    const reloaded = new AssistantSession({
      skills: createSkills(),
      context: () => world.ctx,
      now: () => 0,
      ids: () => 'x',
      file: join(dir, 'history.json'),
    });
    reloaded.load();
    expect(reloaded.history().map((message) => message.text)).toEqual(['2+2', '4']);
    await session.submit('clear chat');
    expect(session.history().map((message) => message.text)).toEqual(['clear chat', 'Cleared the conversation.']);
  });

  it('persists notes across NoteBook instances', () => {
    const dir = mkdtempSync(join(tmpdir(), 'helperbot-notes-'));
    const file = join(dir, 'notes.json');
    const first = new NoteBook(file, () => 'abc123', () => 10);
    first.add('Buy milk');
    const second = new NoteBook(file, () => 'zzz999', () => 11);
    second.load();
    expect(second.list().map((note) => note.text)).toEqual(['Buy milk']);
    expect(second.search('milk')).toHaveLength(1);
    expect(second.remove('abc123')).toBe(true);
    expect(second.list()).toEqual([]);
  });
});
