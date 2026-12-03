import { SCREEN_REFUSAL, isScreenOrWindowReadRequest } from '../privacy/intents';
import type { Skill, SkillContext, SkillOutcome } from './types';

const MAX_INPUT = 4000;

export async function routeUtterance(input: string, ctx: SkillContext, skills: readonly Skill[]): Promise<SkillOutcome> {
  const text = input.trim();
  if (!text) return { text: 'Type a request, or say `help`.' };
  if (text.length > MAX_INPUT) return { text: 'That message is too long. Try something under 4,000 characters.' };
  if (isScreenOrWindowReadRequest(text)) return { text: SCREEN_REFUSAL };

  for (const skill of skills) {
    if (!skill.handles(text)) continue;
    try {
      return await skill.run(text, ctx);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      return { text: `${skill.title} couldn't finish that. ${message}` };
    }
  }

  if (ctx.ai.enabled) {
    try {
      const answer = await ctx.ai.answer(text, ctx.history);
      return { text: answer };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'the request failed';
      return {
        text: `The AI service didn't answer (${message}). Local commands still work — try \`help\`.`,
      };
    }
  }

  return {
    text: [
      "I don't have a built-in for that, and no AI key is set.",
      'Try `help`, `timer 5m`, `note Buy milk`, `12 * 8`, or `time`.',
      'For free-form answers, set OPENAI_API_KEY (or ANTHROPIC_API_KEY) in .env and restart.',
    ].join(' '),
  };
}
