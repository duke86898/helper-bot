import { planOpen } from '../lib/openPlan';
import type { Skill } from '../types';

export function createOpenSkill(): Skill {
  return {
    id: 'open',
    title: 'Open',
    description: 'Open a normal http(s) link, a file, or an app. Never a private browser window.',
    examples: ['open https://example.com', 'open ~/Documents', 'open Safari'],
    handles: (input) => /^open\b/i.test(input.trim()),
    async run(input, ctx) {
      const plan = planOpen(input, { homeDir: ctx.homeDir, exists: ctx.exists });
      if (!plan) return { text: 'Try `open https://example.com`, `open ~/Documents`, or `open Safari`.' };
      if (plan.kind === 'refuse') return { text: plan.text };
      try {
        if (plan.kind === 'url') {
          await ctx.openUrl(plan.url);
          return { text: `Opened ${plan.url}` };
        }
        if (plan.kind === 'path') {
          await ctx.openPath(plan.path);
          return { text: `Opened ${plan.path}` };
        }
        await ctx.openApp(plan.name);
        return { text: `Opening ${plan.name}.` };
      } catch (err) {
        return { text: err instanceof Error ? err.message : 'Could not open that.' };
      }
    },
  };
}
