import { buildSearchUrl } from '../lib/searchUrl';
import type { SearchEngine } from '../../../shared/types';
import type { Skill } from '../types';

export function createSearchSkill(): Skill {
  return {
    id: 'search',
    title: 'Search',
    description: 'Open a web search in your browser.',
    examples: ['search electron security', 'google weather'],
    handles(input: string): boolean {
      return /^(?:search|google|ddg|duckduckgo|look up|lookup)\b/i.test(input.trim());
    },
    async run(input, ctx) {
      const match = input.trim().match(/^(search|google|ddg|duckduckgo|look up|lookup)\b[:\s]*(.*)$/i);
      const command = match?.[1]?.toLowerCase() ?? 'search';
      const query = (match?.[2] ?? '').trim();
      if (!query) return { text: 'What should I search for?' };
      if (query.length > 500) return { text: 'That search is too long.' };
      const engine = engineFor(command, ctx.searchEngine);
      const url = buildSearchUrl(query, engine);
      await ctx.openUrl(url);
      return { text: `Opened a ${engine === 'google' ? 'Google' : 'DuckDuckGo'} search for “${query}”.` };
    },
  };
}

function engineFor(command: string, configured: SearchEngine): SearchEngine {
  if (command === 'google') return 'google';
  if (command === 'ddg' || command === 'duckduckgo') return 'duckduckgo';
  return configured;
}
