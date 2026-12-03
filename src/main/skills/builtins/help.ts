import type { Skill } from '../types';

export function createHelpSkill(all: () => readonly Skill[]): Skill {
  return {
    id: 'help',
    title: 'Help',
    description: 'List what HelperBot can do.',
    examples: ['help', 'help timer', 'what can you do'],
    handles(input: string): boolean {
      const text = input.trim();
      if (/^(?:help|commands|\?|what can you do)\s*$/i.test(text)) return true;
      return /^help\s+\S+\s*$/i.test(text);
    },
    run(input: string) {
      const text = input.trim();
      const skills = all();
      const specific = text.match(/^help\s+(\S+)\s*$/i);
      if (specific?.[1] && !/^(?:help|commands)$/i.test(text)) {
        const query = specific[1].toLowerCase();
        const matches = (item: Skill): boolean => {
          if (item.id === 'help') return false;
          if (item.id === query || item.title.toLowerCase() === query) return true;
          const words = `${item.id} ${item.examples.join(' ')}`.toLowerCase().split(/[^a-z0-9]+/);
          return words.includes(query);
        };
        const skill = skills.find((item) => item.id === query || item.title.toLowerCase() === query) ?? skills.find(matches);
        if (!skill || skill.id === 'help') {
          return { text: `I don't have a command called "${specific[1]}". Say \`help\` for the list.` };
        }
        const examples = skill.examples.map((example) => `  ${example}`).join('\n');
        return { text: `${skill.title} — ${skill.description}\n${examples}` };
      }
      const lines = ['I can help with everyday things, and I never look at your screen.', ''];
      for (const skill of skills) {
        if (skill.id === 'help') continue;
        lines.push(`${skill.title.toLowerCase()} — ${skill.description}`);
        const example = skill.examples[0];
        if (example) lines.push(`  ${example}`);
      }
      lines.push('', 'Say `help` plus a name (for example `help notes`) for more.');
      lines.push('Free-form questions use AI when an API key is set. Without one, I stick to these commands.');
      return { text: lines.join('\n') };
    },
  };
}
