import { convertUnits, parseConversionQuery } from '../lib/units';
import type { Skill } from '../types';

const USAGE = 'Try `10 km to miles`, `32 f to c`, `1 GiB to MiB`, or `2 cups to ml`.';

export function createConvertSkill(): Skill {
  return {
    id: 'convert',
    title: 'Convert',
    description: 'Unit conversions for length, mass, temperature, volume, time, data, and speed.',
    examples: ['10 km to miles', '32°F to °C', '1 GiB to MiB'],
    handles(input: string): boolean {
      const text = input.trim();
      if (/^convert\s*$/i.test(text)) return true;
      return parseConversionQuery(text) !== null;
    },
    run(input: string) {
      const query = parseConversionQuery(input);
      if (!query) return { text: USAGE };
      try {
        return { text: convertUnits(query.value, query.from, query.to).text };
      } catch (err) {
        return { text: err instanceof Error ? err.message : 'I could not convert that.' };
      }
    },
  };
}
