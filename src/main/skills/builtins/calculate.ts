import { MathParseError, evaluateMath, extractExpression, formatMath } from '../lib/math';
import type { Skill } from '../types';

const USAGE = 'Try `2 * (3 + 4)`, `calc sqrt(81)`, or `20% of 80`. Trig functions use radians.';

export function createCalculateSkill(): Skill {
  return {
    id: 'calculate',
    title: 'Calculate',
    description: 'Arithmetic, percents, and a few functions (sqrt, sin, log, …).',
    examples: ['2 * (3 + 4)', '20% of 80', 'calc sqrt(81)'],
    handles(input: string): boolean {
      const text = input.trim();
      if (/^(?:calc(?:ulate)?)\s*$/i.test(text) || /^=\s*$/.test(text)) return true;
      return extractExpression(text) !== null;
    },
    run(input: string) {
      const expression = extractExpression(input);
      if (!expression) return { text: USAGE };
      try {
        return { text: formatMath(evaluateMath(expression)) };
      } catch (err) {
        const message = err instanceof MathParseError ? err.message : 'I could not calculate that.';
        return { text: message };
      }
    },
  };
}
