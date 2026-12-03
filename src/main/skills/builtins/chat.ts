import type { Skill } from '../types';

export function createChatSkill(): Skill {
  return {
    id: 'chat',
    title: 'Chat',
    description: 'Clear the conversation on this computer.',
    examples: ['clear chat'],
    handles: (input) => /^(?:clear|clear chat|reset chat)$/i.test(input.trim()),
    run: () => ({ text: 'Cleared the conversation.', clearHistory: true }),
  };
}
