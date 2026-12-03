import type { Skill } from '../types';

const MAX_COPY = 100_000;
const MAX_SHOW = 2000;

export function createClipboardSkill(): Skill {
  return {
    id: 'clipboard',
    title: 'Clipboard',
    description: 'Copy text, show clipboard text, or clear it. Text only.',
    examples: ['copy Hello', 'clipboard', 'clear clipboard'],
    handles(input: string): boolean {
      return /^(?:clipboard|clip|paste|copy\b|clear clipboard|clipboard clear|show clipboard|what(?:'s| is) (?:on|in) (?:my |the )?clipboard)\b/i.test(
        input.trim(),
      );
    },
    run(input, ctx) {
      const text = input.trim();
      if (/^(?:clear clipboard|clipboard clear)$/i.test(text)) {
        ctx.clipboard.clear();
        return { text: 'Clipboard cleared.' };
      }
      const copy = text.match(/^copy(?:\s+|:\s*)([\s\S]+)$/i);
      if (copy?.[1]) {
        const value = copy[1];
        if (value.length > MAX_COPY) return { text: 'That is too long to copy.' };
        ctx.clipboard.writeText(value);
        return { text: 'Copied to the clipboard.' };
      }
      if (/^copy\s*$/i.test(text)) return { text: 'Say what to copy. For example: `copy Hello`.' };
      const current = ctx.clipboard.readText();
      if (!current) return { text: 'The clipboard is empty.' };
      if (current.length <= MAX_SHOW) return { text: current };
      return { text: `${current.slice(0, MAX_SHOW)}\n…truncated ${current.length - MAX_SHOW} characters.` };
    },
  };
}
