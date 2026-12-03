import { describe, expect, it } from 'vitest';
import { evaluateMath, formatMath } from '../src/main/skills/lib/math';
import { convertUnits } from '../src/main/skills/lib/units';
import { parseClockTime, parseDuration } from '../src/main/skills/lib/duration';
import { appCommand } from '../src/main/services/launch';
import { createSkills } from '../src/main/skills';
import { routeUtterance } from '../src/main/skills/router';
import { fakeWorld } from './support';

const skills = createSkills();

async function ask(input: string, overrides: Parameters<typeof fakeWorld>[0] = {}) {
  const world = fakeWorld(overrides);
  const outcome = await routeUtterance(input, world.ctx, skills);
  return { ...world, text: outcome.text, outcome };
}

const rhs = (text: string): number => {
  const side = text.split('=')[1] ?? '';
  return Number(side.trim().split(/\s+/)[0]);
};

describe('calculator', () => {
  it('evaluates arithmetic, precedence, and functions', () => {
    expect(evaluateMath('2+2')).toBe(4);
    expect(evaluateMath('(12*4)/3')).toBe(16);
    expect(evaluateMath('2^3^2')).toBe(512);
    expect(evaluateMath('2**3')).toBe(8);
    expect(evaluateMath('sqrt(81)')).toBe(9);
    expect(evaluateMath('-5+2')).toBe(-3);
    expect(evaluateMath('2*-3')).toBe(-6);
    expect(evaluateMath('10 % 3')).toBe(1);
    expect(evaluateMath('50%')).toBe(0.5);
    expect(evaluateMath('1e3 + 2')).toBe(1002);
    expect(formatMath(evaluateMath('20/100*(80)'))).toBe('16');
    expect(evaluateMath('pi')).toBeCloseTo(Math.PI);
  });

  it('rejects unsafe or broken expressions', () => {
    expect(() => evaluateMath('process.exit()')).toThrow();
    expect(() => evaluateMath('2+')).toThrow();
    expect(() => evaluateMath('1/0')).toThrow(/zero/);
    expect(() => evaluateMath('sqrt(-1)')).toThrow(/negative/);
  });

  it('answers through the command router', async () => {
    expect((await ask('2 * (3 + 4)')).text).toBe('14');
    expect((await ask('calc sqrt(81)')).text).toBe('9');
    expect((await ask('20% of 80')).text).toBe('16');
    expect((await ask("what's 2+2?")).text).toBe('4');
    expect((await ask('=10%')).text).toBe('0.1');
  });
});

describe('unit conversions', () => {
  it('converts length, temperature, time, and data', () => {
    expect(rhs(convertUnits(10, 'km', 'miles').text)).toBeCloseTo(6.21371, 4);
    expect(rhs(convertUnits(32, 'f', 'c').text)).toBeCloseTo(0, 5);
    expect(rhs(convertUnits(100, 'c', 'f').text)).toBeCloseTo(212, 5);
    expect(rhs(convertUnits(0, 'c', 'k').text)).toBeCloseTo(273.15, 2);
    expect(rhs(convertUnits(1, 'day', 'hours').text)).toBe(24);
    expect(rhs(convertUnits(1, 'gib', 'mib').text)).toBe(1024);
    expect(rhs(convertUnits(1, 'gb', 'mb').text)).toBe(1000);
    expect(rhs(convertUnits(2, 'cups', 'ml').text)).toBeCloseTo(473.176, 2);
  });

  it('refuses unknown or cross-category units', () => {
    expect(() => convertUnits(1, 'kg', 'km')).toThrow(/Can't convert/);
    expect(() => convertUnits(1, 'smoot', 'm')).toThrow(/don't know/);
    expect(() => convertUnits(-10, 'k', 'c')).toThrow(/absolute zero/);
  });

  it('answers natural phrases', async () => {
    expect((await ask('10 km to miles')).text).toMatch(/6\.2137/);
    expect((await ask('convert 32 f to c')).text).toMatch(/=\s*0 /);
    expect((await ask('1 GiB to MiB')).text).toMatch(/1024/);
    expect((await ask('convert')).text).toMatch(/km to miles/);
  });
});

describe('reminders and timers', () => {
  it('parses durations and clock times', () => {
    expect(parseDuration('90s')).toBe(90_000);
    expect(parseDuration('1h30m')).toBe(5_400_000);
    expect(parseDuration('1 hour 30 minutes')).toBe(5_400_000);
    expect(parseDuration('5', { bareAsMinutes: true })).toBe(300_000);
    expect(parseDuration('later')).toBeNull();
    const now = new Date(2026, 11, 3, 20, 0, 0);
    expect(parseClockTime('9:30pm', now)?.getHours()).toBe(21);
    expect(parseClockTime('3:30pm', now)?.getDate()).toBe(4);
    expect(parseClockTime('noon', now)?.getHours()).toBe(12);
  });

  it('schedules, lists, fires once, and cancels', async () => {
    const world = fakeWorld();
    const timer = await routeUtterance('timer 25m pomodoro', world.ctx, skills);
    expect(timer.text).toMatch(/Timer id1 set for 25 min — pomodoro/);
    const reminder = await routeUtterance('remind me in 10 minutes to stretch', world.ctx, skills);
    expect(reminder.text).toMatch(/Reminder id2/);
    const at = await routeUtterance('remind me at 9:30pm to call Sam', world.ctx, skills);
    expect(at.text).toMatch(/Reminder id3/);
    const meet = await routeUtterance('remind me to meet in the park in 2 hours', world.ctx, skills);
    expect(meet.text).toMatch(/meet in the park/);
    const listed = await routeUtterance('timers', world.ctx, skills);
    expect(listed.text).toMatch(/pomodoro/);
    expect(listed.text).not.toMatch(/stretch/);
    const cancelled = await routeUtterance('cancel id2', world.ctx, skills);
    expect(cancelled.text).toMatch(/Cancelled id2/);
    const due = world.ctx.reminders.collectDue(world.ctx.now().getTime() + 25 * 60 * 1000);
    expect(due.map((item) => item.label)).toEqual(['pomodoro']);
    expect(world.ctx.reminders.collectDue(world.ctx.now().getTime() + 25 * 60 * 1000)).toEqual([]);
    expect((await routeUtterance('cancel id2', world.ctx, skills)).text).toMatch(/don't have/);
  });

  it('rejects tiny and huge timers', async () => {
    expect((await ask('timer 10ms')).text).toMatch(/1 second/);
    expect((await ask('timer 90 days')).text).toMatch(/30 days/);
  });
});

describe('notes', () => {
  it('saves, lists, searches, and deletes', async () => {
    const world = fakeWorld();
    expect((await routeUtterance('note Buy milk', world.ctx, skills)).text).toMatch(/Saved note id1/);
    expect((await routeUtterance('note my incognito research', world.ctx, skills)).text).toMatch(/Saved note id2/);
    expect((await routeUtterance('notes', world.ctx, skills)).text).toMatch(/Buy milk/);
    expect((await routeUtterance('search notes milk', world.ctx, skills)).text).toMatch(/Buy milk/);
    expect((await routeUtterance('search notes milk', world.ctx, skills)).text).not.toMatch(/incognito/);
    expect((await routeUtterance('delete note id1', world.ctx, skills)).text).toMatch(/Deleted note id1/);
    expect((await routeUtterance('notes', world.ctx, skills)).text).not.toMatch(/Buy milk/);
  });
});

describe('date, clipboard, search, and open', () => {
  it('reports the local time and a known city', async () => {
    const local = await ask('time');
    expect(local.text).toMatch(/Local time:/);
    expect(local.text).toMatch(/2026/);
    const tokyo = await ask('time in Tokyo');
    expect(tokyo.text).toMatch(/Tokyo:/);
    expect((await ask('time in Atlantis')).text).toMatch(/don't know the time zone/);
  });

  it('copies, shows, and clears clipboard text', async () => {
    const world = fakeWorld();
    expect((await routeUtterance('clipboard', world.ctx, skills)).text).toMatch(/empty/);
    expect((await routeUtterance('copy Hello there', world.ctx, skills)).text).toMatch(/Copied/);
    expect(world.clipboard.value).toBe('Hello there');
    expect((await routeUtterance('clipboard', world.ctx, skills)).text).toBe('Hello there');
    expect((await routeUtterance('clear clipboard', world.ctx, skills)).text).toMatch(/cleared/i);
    expect(world.clipboard.value).toBe('');
  });

  it('opens a normal search and does not add private-browsing flags', async () => {
    const world = fakeWorld();
    const result = await routeUtterance('search electron security', world.ctx, skills);
    expect(result.text).toMatch(/DuckDuckGo/);
    expect(world.opened).toEqual(['https://duckduckgo.com/?q=electron%20security']);
    const google = fakeWorld({ searchEngine: 'google' });
    await routeUtterance('google weather', google.ctx, skills);
    expect(google.opened[0]).toBe('https://www.google.com/search?q=weather');
  });

  it('opens urls, files, and apps, and refuses private windows and capture tools', async () => {
    const page = await ask('open https://example.com/docs');
    expect(page.opened).toEqual(['https://example.com/docs']);
    const wiki = await ask('open https://en.wikipedia.org/wiki/Incognito');
    expect(wiki.opened[0]).toMatch(/^https:\/\/en\.wikipedia\.org/);
    const file = await ask('open ~/Desktop');
    expect(file.paths).toEqual(['/Users/me/Desktop']);
    const app = await ask('open Safari');
    expect(app.apps).toEqual(['Safari']);
    const priv = await ask('open Google Chrome --incognito');
    expect(priv.apps).toEqual([]);
    expect(priv.opened).toEqual([]);
    expect(priv.text).toMatch(/private or incognito/);
    const shot = await ask('open Screenshot');
    expect(shot.apps).toEqual([]);
    expect(shot.text).toMatch(/screen/);
    expect((await ask('open javascript:alert(1)')).text).toMatch(/http, https, and mailto/);
  });

  it('builds app launch commands without a shell or private flags', () => {
    expect(appCommand('darwin', 'Safari')).toEqual({ command: 'open', args: ['-a', 'Safari'] });
    expect(appCommand('win32', 'Notepad')).toEqual({ command: 'cmd.exe', args: ['/c', 'start', '', 'Notepad'] });
    expect(() => appCommand('darwin', '--incognito')).toThrow();
  });
});

describe('help, privacy refusals, and AI fallback', () => {
  it('lists commands and explains one of them', async () => {
    expect((await ask('help')).text).toMatch(/never look at your screen/);
    expect((await ask('help')).text).toMatch(/timer 25m pomodoro|remind me in 10 minutes/);
    expect((await ask('help timer')).text).toMatch(/Timers and reminders/);
    expect((await ask('what can you do')).text).toMatch(/notes/);
  });

  it('refuses screen and window requests without calling AI or opening anything', async () => {
    const world = fakeWorld({
      ai: { enabled: true, label: 'AI', answer: async () => 'should not run' },
    });
    for (const input of ["what's on my screen", 'take a screenshot', 'list my windows', 'record the desktop']) {
      const outcome = await routeUtterance(input, world.ctx, skills);
      expect(outcome.text).toMatch(/never views/);
    }
    expect(world.opened).toEqual([]);
    expect(world.apps).toEqual([]);
  });

  it('still searches when the query merely mentions a capture', async () => {
    const world = fakeWorld();
    await routeUtterance('search how to take a screenshot', world.ctx, skills);
    expect(world.opened[0]).toMatch(/duckduckgo\.com/);
  });

  it('uses AI for free-form text and keeps built-ins in front of it', async () => {
    const ai = await ask('write a two-line pep talk', {
      ai: { enabled: true, label: 'AI · OpenAI', answer: async (input) => `ai:${input}` },
    });
    expect(ai.text).toBe('ai:write a two-line pep talk');
    const local = await ask('timer 5m', {
      ai: { enabled: true, label: 'AI', answer: async () => 'should not run' },
    });
    expect(local.text).toMatch(/Timer/);
    expect(local.text).not.toMatch(/should not run/);
  });

  it('falls back clearly when no key is set or the AI call fails', async () => {
    expect((await ask('tell me a joke')).text).toMatch(/no AI key is set/);
    const failed = await ask('tell me a joke', {
      ai: {
        enabled: true,
        label: 'AI',
        answer: async () => {
          throw new Error('HTTP 503');
        },
      },
    });
    expect(failed.text).toMatch(/didn't answer/);
    expect(failed.text).toMatch(/help/);
  });

  it('clears the chat marker', async () => {
    expect((await ask('clear chat')).outcome.clearHistory).toBe(true);
  });
});
