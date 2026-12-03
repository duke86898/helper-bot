import { formatDuration } from '../lib/duration';
import { parseReminderCommand } from '../lib/reminderParse';
import type { Reminder } from '../../services/reminders';
import type { Skill, SkillContext } from '../types';

export function createReminderSkill(): Skill {
  return {
    id: 'reminders',
    title: 'Reminders',
    description: 'Timers and reminders that notify you, even if the widget is hidden.',
    examples: ['remind me in 10 minutes to stretch', 'timer 25m pomodoro', 'reminders', 'cancel ab12cd'],
    handles: (input) => parseReminderCommand(input, new Date(0)) !== null,
    run(input, ctx) {
      const command = parseReminderCommand(input, ctx.now());
      if (!command) return { text: 'Try `timer 5m` or `remind me in 10 minutes to stretch`.' };
      if (command.kind === 'invalid') return { text: command.text };
      if (command.kind === 'list') return { text: renderList(ctx, command.which) };
      if (command.kind === 'cancel') {
        const removed = ctx.reminders.cancel(command.id);
        return removed
          ? { text: `Cancelled ${command.id}.` }
          : { text: `I don't have an active timer or reminder with id ${command.id}.` };
      }
      if (command.kind === 'timer') {
        const item = ctx.reminders.add({
          kind: 'timer',
          label: command.label,
          dueAt: ctx.now().getTime() + command.ms,
        });
        return { text: `Timer ${item.id} set for ${formatDuration(command.ms)} — ${item.label}.` };
      }
      const item = ctx.reminders.add({ kind: 'reminder', label: command.label, dueAt: command.dueAt });
      const when = formatWhen(item.dueAt, ctx.now().getTime());
      return { text: `Reminder ${item.id} set ${when} — ${item.label}.` };
    },
  };
}

function renderList(ctx: SkillContext, which: 'reminders' | 'timers' | 'all'): string {
  const now = ctx.now().getTime();
  if (which === 'timers') return formatItems(ctx.reminders.listActive('timer'), now, 'No timers set.');
  if (which === 'reminders') return formatItems(ctx.reminders.listActive('reminder'), now, 'No reminders set.');
  const items = ctx.reminders.listActive();
  return formatItems(items, now, 'Nothing scheduled. Try `timer 5m` or `remind me in 10 minutes to stretch`.');
}

function formatItems(items: readonly Reminder[], now: number, empty: string): string {
  if (items.length === 0) return empty;
  return items
    .map((item) => {
      const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(item.dueAt));
      return `${item.id} · ${item.kind} · ${item.label} · ${clock} · ${formatWhen(item.dueAt, now)}`;
    })
    .join('\n');
}

function formatWhen(dueAt: number, now: number): string {
  const delta = dueAt - now;
  if (delta <= 0) return 'due';
  return `in ${formatDuration(delta)}`;
}
