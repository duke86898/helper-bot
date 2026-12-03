import { createCalculateSkill } from './builtins/calculate';
import { createChatSkill } from './builtins/chat';
import { createClipboardSkill } from './builtins/clipboard';
import { createConvertSkill } from './builtins/convert';
import { createDatetimeSkill } from './builtins/datetime';
import { createHelpSkill } from './builtins/help';
import { createNotesSkill } from './builtins/notes';
import { createOpenSkill } from './builtins/open';
import { createReminderSkill } from './builtins/reminders';
import { createSearchSkill } from './builtins/search';
import type { Skill } from './types';

export type { AiPort, ClipboardPort, Skill, SkillContext, SkillOutcome } from './types';

/**
 * The skill list, first match wins.
 * To add a command: implement `Skill`, register it here, and give it examples for `help`.
 */
export function createSkills(): Skill[] {
  const skills: Skill[] = [];
  skills.push(
    createHelpSkill(() => skills),
    createReminderSkill(),
    createNotesSkill(),
    createConvertSkill(),
    createCalculateSkill(),
    createDatetimeSkill(),
    createClipboardSkill(),
    createSearchSkill(),
    createOpenSkill(),
    createChatSkill(),
  );
  return skills;
}
