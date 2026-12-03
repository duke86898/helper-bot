import { NoteBook } from '../src/main/services/notes';
import { ReminderBook } from '../src/main/services/reminders';
import type { SkillContext } from '../src/main/skills/types';

export interface FakeWorld {
  ctx: SkillContext;
  opened: string[];
  apps: string[];
  paths: string[];
  clipboard: { value: string };
  aiCalls: string[];
}

export function fakeWorld(overrides: Partial<SkillContext> = {}): FakeWorld {
  const opened: string[] = [];
  const apps: string[] = [];
  const paths: string[] = [];
  const clipboard = { value: '' };
  const aiCalls: string[] = [];
  let n = 0;
  const ids = (): string => {
    n += 1;
    return `id${n}`;
  };
  const notes = new NoteBook(null, ids, () => 1_700_000_000_000);
  const reminders = new ReminderBook(null, ids, () => 1_700_000_000_000);
  const ctx: SkillContext = {
    now: () => new Date(2026, 11, 3, 20, 0, 0),
    notes,
    reminders,
    clipboard: {
      readText: () => clipboard.value,
      writeText: (text) => {
        clipboard.value = text;
      },
      clear: () => {
        clipboard.value = '';
      },
    },
    openUrl: async (url) => {
      opened.push(url);
    },
    openPath: async (path) => {
      paths.push(path);
    },
    openApp: async (name) => {
      apps.push(name);
    },
    platform: 'darwin',
    homeDir: '/Users/me',
    exists: (path) => path === '/Users/me/Desktop' || path === '/Users/me/notes.txt' || path === '/tmp/a.txt',
    searchEngine: 'duckduckgo',
    ai: {
      enabled: false,
      label: 'Local skills',
      answer: async (input) => {
        aiCalls.push(input);
        return `ai:${input}`;
      },
    },
    history: [],
    ...overrides,
  };
  return { ctx, opened, apps, paths, clipboard, aiCalls };
}
