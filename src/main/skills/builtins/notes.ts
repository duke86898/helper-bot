import type { Note } from '../../services/notes';
import type { Skill } from '../types';

export function createNotesSkill(): Skill {
  return {
    id: 'notes',
    title: 'Notes',
    description: 'Quick notes saved on this computer.',
    examples: ['note Buy milk', 'notes', 'search notes milk', 'delete note ab12cd'],
    handles(input: string): boolean {
      return /^(?:notes?|list notes|search notes|find notes|delete note|remove note|save note|quick note)\b/i.test(input.trim());
    },
    run(input, ctx) {
      const text = input.trim().replace(/\s+/g, ' ');
      if (/^(?:notes|list notes)$/i.test(text)) return { text: formatNotes(ctx.notes.list(), 'No notes yet. Try `note Buy milk`.') };

      const search = text.match(/^(?:search|find) notes\s+(.+)$/i);
      if (search?.[1]) {
        const found = ctx.notes.search(search[1]);
        return { text: formatNotes(found, `No notes match "${search[1].trim()}".`) };
      }

      const remove = text.match(/^(?:delete|remove) note\s+#?([a-z0-9]+)\s*$/i);
      if (remove?.[1]) {
        return ctx.notes.remove(remove[1])
          ? { text: `Deleted note ${remove[1].toLowerCase()}.` }
          : { text: `I don't have a note with id ${remove[1]}.` };
      }

      const add = text.match(/^(?:note|save note|quick note)\s+([\s\S]+)$/i);
      if (add?.[1]) {
        try {
          const note = ctx.notes.add(add[1]);
          return { text: `Saved note ${note.id}.\n${note.text}` };
        } catch (err) {
          return { text: err instanceof Error ? err.message : 'Could not save that note.' };
        }
      }

      return { text: 'Try `note Buy milk`, `notes`, `search notes milk`, or `delete note` plus an id.' };
    },
  };
}

function formatNotes(notes: readonly Note[], empty: string): string {
  if (notes.length === 0) return empty;
  const lines = notes.slice(0, 30).map((note) => `${note.id} · ${note.text}`);
  if (notes.length > 30) lines.push(`…and ${notes.length - 30} more. Search to narrow it down.`);
  return lines.join('\n');
}
