const MS = {
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
} as const;

const WORD_UNIT: readonly { re: RegExp; ms: number }[] = [
  { re: /^(?:milliseconds?|msecs?|ms)$/i, ms: MS.ms },
  { re: /^(?:seconds?|secs?|sec|s)$/i, ms: MS.s },
  { re: /^(?:minutes?|mins?|min|m)$/i, ms: MS.m },
  { re: /^(?:hours?|hrs?|hr|h)$/i, ms: MS.h },
  { re: /^(?:days?|d)$/i, ms: MS.d },
];

export const MAX_DURATION_MS = 30 * MS.d;
export const MIN_DURATION_MS = MS.s;

/**
 * Parse a duration into milliseconds.
 * Accepts `90s`, `1h30m`, `1 hour 30 minutes`, and (optionally) a bare number of minutes.
 * Returns null when the text isn't a duration. Zero and negative values are null.
 */
export function parseDuration(input: string, opts?: { bareAsMinutes?: boolean }): number | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;
  const compact = parseCompact(text);
  if (compact !== null) return compact > 0 ? compact : null;
  const words = parseWords(text);
  if (words !== null) return words > 0 ? words : null;
  if (opts?.bareAsMinutes && /^\d+(?:\.\d+)?$/.test(text)) {
    const ms = Number(text) * MS.m;
    return ms > 0 ? ms : null;
  }
  return null;
}

function parseCompact(text: string): number | null {
  if (!/^(?:\d+(?:\.\d+)?[hmsd])+$/i.test(text)) return null;
  let total = 0;
  for (const match of text.matchAll(/(\d+(?:\.\d+)?)([hmsd])/gi)) {
    const amount = Number(match[1]);
    const unit = match[2]?.toLowerCase();
    if (!unit || !Number.isFinite(amount)) return null;
    const ms = MS[unit as keyof typeof MS];
    total += amount * ms;
  }
  return total;
}

function parseWords(text: string): number | null {
  const re = /(\d+(?:\.\d+)?)\s*([a-z]+)/gi;
  const matches = [...text.matchAll(re)];
  if (matches.length === 0) return null;
  const consumed = matches.map((match) => match[0]).join('').replace(/\s+/g, '');
  if (consumed.length !== text.replace(/\s+/g, '').length) return null;
  let total = 0;
  for (const match of matches) {
    const amount = Number(match[1]);
    const word = match[2];
    if (!word || !Number.isFinite(amount)) return null;
    const unit = WORD_UNIT.find((entry) => entry.re.test(word));
    if (!unit) return null;
    total += amount * unit.ms;
  }
  return total;
}

/** A clock time today, or tomorrow if that time has already passed. Local time of `now`. */
export function parseClockTime(input: string, now: Date): Date | null {
  const text = input.trim().toLowerCase();
  let hours: number;
  let minutes = 0;
  if (text === 'noon') hours = 12;
  else if (text === 'midnight') hours = 0;
  else {
    const match = text.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
    if (!match?.[1]) return null;
    hours = Number(match[1]);
    minutes = match[2] ? Number(match[2]) : 0;
    const ampm = match[3]?.toLowerCase();
    if (!Number.isInteger(hours) || !Number.isInteger(minutes) || minutes > 59) return null;
    if (ampm) {
      if (hours < 1 || hours > 12) return null;
      if (ampm === 'pm' && hours !== 12) hours += 12;
      if (ampm === 'am' && hours === 12) hours = 0;
    } else if (hours > 23) return null;
  }
  const due = new Date(now.getTime());
  due.setSeconds(0, 0);
  due.setHours(hours, minutes, 0, 0);
  if (due.getTime() <= now.getTime()) due.setDate(due.getDate() + 1);
  return due;
}

export function formatDuration(ms: number): string {
  const abs = Math.max(0, Math.round(ms / 1000));
  if (abs < 60) return `${abs}s`;
  const minutes = Math.round(abs / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (hours < 48) return rem ? `${hours} hr ${rem} min` : `${hours} hr`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}
