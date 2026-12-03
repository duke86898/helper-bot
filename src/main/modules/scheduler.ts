import type { ReminderBook } from '../services/reminders';
import type { HelperModule, ModuleContext } from './types';

export interface Ticker {
  every(ms: number, fn: () => void): { stop(): void };
}

export const systemTicker: Ticker = {
  every(ms, fn) {
    const id = setInterval(fn, ms);
    if (typeof id === 'object' && id !== null && 'unref' in id && typeof id.unref === 'function') id.unref();
    return { stop: () => clearInterval(id) };
  },
};

/** Fires due timers and reminders. The book is shared with the reminders skill. */
export function createSchedulerModule(book: ReminderBook, ticker: Ticker = systemTicker): HelperModule {
  let handle: { stop(): void } | null = null;
  let current: ModuleContext | null = null;

  const pump = (): void => {
    if (!current) return;
    try {
      const due = book.collectDue(current.now());
      for (const item of due) {
        const title = item.kind === 'timer' ? 'Timer' : 'Reminder';
        current.services.showNotification({ title, body: item.label });
        current.onFired(item);
      }
    } catch (err) {
      current.logger.error('scheduler pump failed', err);
    }
  };

  return {
    id: 'scheduler',
    title: 'Reminders',
    description: 'Fires timers and reminders with desktop notifications.',
    start(ctx) {
      current = ctx;
      pump();
      handle = ticker.every(500, pump);
    },
    stop() {
      handle?.stop();
      handle = null;
      current = null;
    },
    actions: {
      list: () => book.listActive().map((item) => ({ ...item })),
      cancel: (payload: unknown) => {
        if (typeof payload !== 'string') throw new Error('Bad request');
        return book.cancel(payload);
      },
    },
  };
}
