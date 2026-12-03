import { formatInstant, parseDateTimeRequest, resolveZone } from '../lib/zones';
import type { Skill } from '../types';

export function createDatetimeSkill(): Skill {
  return {
    id: 'datetime',
    title: 'Date and time',
    description: 'The current date and time, here or in another city.',
    examples: ['time', 'date', 'time in Tokyo'],
    handles: (input) => parseDateTimeRequest(input) !== null,
    run(input, ctx) {
      const parsed = parseDateTimeRequest(input);
      if (!parsed) return { text: 'Try `time` or `time in Tokyo`.' };
      const zone = parsed.zone ? resolveZone(parsed.zone) : localZone();
      if (!zone) {
        return { text: `I don't know the time zone "${parsed.zone}". Try a city like Tokyo, or an IANA name like America/New_York.` };
      }
      const label = parsed.zone ?? 'Local time';
      return { text: `${label}: ${formatInstant(ctx.now(), zone)}` };
    },
  };
}

function localZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}
