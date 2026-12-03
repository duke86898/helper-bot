import { MAX_DURATION_MS, MIN_DURATION_MS, parseClockTime, parseDuration } from './duration';

export type ReminderCommand =
  | { kind: 'list'; which: 'reminders' | 'timers' | 'all' }
  | { kind: 'cancel'; id: string }
  | { kind: 'timer'; ms: number; label: string }
  | { kind: 'reminder'; dueAt: number; label: string }
  | { kind: 'invalid'; text: string };

const LOOKS =
  /^(?:remind me(?:\b.+)?|reminders?|list reminders?|timers?|list timers?|scheduled|list scheduled|what(?:'s| is) scheduled|timer(?:\b.+)?|set\s+(?:a\s+)?timer(?:\b.+)?|set\s+(?:a\s+)?reminder(?:\b.+)?|cancel(?:\s+(?:the\s+)?(?:reminder|timer))?\s+#?[a-z0-9]{3,12})\s*$/i;

export function looksLikeReminderCommand(input: string): boolean {
  return LOOKS.test(input.trim());
}

export function parseReminderCommand(input: string, now: Date): ReminderCommand | null {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!looksLikeReminderCommand(text)) return null;

  if (/^(?:reminders|list reminders)$/i.test(text)) return { kind: 'list', which: 'reminders' };
  if (/^(?:timers|list timers)$/i.test(text)) return { kind: 'list', which: 'timers' };
  if (/^(?:scheduled|list scheduled|what(?:'s| is) scheduled)$/i.test(text)) return { kind: 'list', which: 'all' };

  const cancel = text.match(/^cancel(?:\s+(?:the\s+)?(?:reminder|timer))?\s+#?([a-z0-9]{3,12})\s*$/i);
  if (cancel?.[1]) return { kind: 'cancel', id: cancel[1].toLowerCase() };

  const timer = text.match(/^(?:set\s+(?:a\s+)?)?timer\s+(?:for\s+)?(.+)$/i);
  if (timer?.[1]) return parseTimerTail(timer[1]);

  const reminder =
    text.match(/^remind me\s+(.+)$/i) ?? text.match(/^set\s+(?:a\s+)?reminder\s+(.+)$/i);
  if (reminder?.[1]) return parseReminderTail(reminder[1], now);

  return {
    kind: 'invalid',
    text: 'Try `timer 5m`, `remind me in 10 minutes to stretch`, `reminders`, or `cancel` plus an id.',
  };
}

function parseTimerTail(tail: string): ReminderCommand {
  const split = splitDuration(tail, true);
  if (!split) {
    return { kind: 'invalid', text: 'Tell me how long. For example: `timer 5m` or `timer 25 minutes pomodoro`.' };
  }
  const range = checkRange(split.ms);
  if (range) return { kind: 'invalid', text: range };
  return { kind: 'timer', ms: split.ms, label: split.label || 'Timer' };
}

function parseReminderTail(tail: string, now: Date): ReminderCommand {
  if (/^in\s+/i.test(tail)) {
    const rest = tail.replace(/^in\s+/i, '');
    for (const part of splitKeyword(rest, 'to')) {
      const ms = parseDuration(part.left);
      if (ms && part.right) {
        const range = checkRange(ms);
        if (range) return { kind: 'invalid', text: range };
        return { kind: 'reminder', dueAt: now.getTime() + ms, label: part.right };
      }
    }
  }
  if (/^to\s+/i.test(tail)) {
    const rest = tail.replace(/^to\s+/i, '');
    for (const part of [...splitKeyword(rest, 'in')].reverse()) {
      const ms = parseDuration(part.right);
      if (ms && part.left) {
        const range = checkRange(ms);
        if (range) return { kind: 'invalid', text: range };
        return { kind: 'reminder', dueAt: now.getTime() + ms, label: part.left };
      }
    }
    for (const part of [...splitKeyword(rest, 'at')].reverse()) {
      const when = parseClockTime(part.right, now);
      if (when && part.left) return { kind: 'reminder', dueAt: when.getTime(), label: part.left };
    }
  }
  if (/^at\s+/i.test(tail)) {
    const rest = tail.replace(/^at\s+/i, '');
    for (const part of splitKeyword(rest, 'to')) {
      const when = parseClockTime(part.left, now);
      if (when && part.right) return { kind: 'reminder', dueAt: when.getTime(), label: part.right };
    }
  }
  return {
    kind: 'invalid',
    text: 'Try `remind me in 10 minutes to stretch` or `remind me at 3:30pm to call Sam`.',
  };
}

function checkRange(ms: number): string | null {
  if (ms < MIN_DURATION_MS) return 'The shortest timer is 1 second.';
  if (ms > MAX_DURATION_MS) return 'The longest I can schedule is 30 days.';
  return null;
}

function splitDuration(tail: string, bareAsMinutes: boolean): { ms: number; label: string } | null {
  const parts = tail.trim().split(/\s+/);
  for (let count = parts.length; count >= 1; count -= 1) {
    const candidate = parts.slice(0, count).join(' ');
    const ms = parseDuration(candidate, { bareAsMinutes });
    if (ms !== null) return { ms, label: parts.slice(count).join(' ').trim() };
  }
  return null;
}

function splitKeyword(input: string, keyword: string): { left: string; right: string }[] {
  const lower = input.toLowerCase();
  const needle = ` ${keyword} `;
  const out: { left: string; right: string }[] = [];
  let from = 0;
  while (from < lower.length) {
    const at = lower.indexOf(needle, from);
    if (at < 0) break;
    out.push({
      left: input.slice(0, at).trim(),
      right: input.slice(at + needle.length).trim(),
    });
    from = at + needle.length;
  }
  return out;
}
