import type { Reminder } from '../../../src/main/services/reminders';

export type ScheduleReason = 'user' | 'restore';
export type Permission = 'granted' | 'denied' | 'undetermined';

export interface ScheduledNotification {
  identifier: string;
  title: string;
  body: string;
  date: Date;
}

/**
 * What the phone's notification system can do.
 * The website passes a bridge that can show a page notification, not a locked-screen alert.
 */
export interface NotificationBridge {
  getPermission(): Promise<Permission>;
  requestPermission(): Promise<Exclude<Permission, 'undetermined'>>;
  schedule(input: ScheduledNotification): Promise<void>;
  cancel(identifier: string): Promise<void>;
  show(title: string, body: string): void;
}

export interface Notifier {
  schedule(item: Reminder, reason: ScheduleReason): Promise<void>;
  cancel(id: string): Promise<void>;
  show(title: string, body: string): void;
}

export function createNotifier(bridge: NotificationBridge | null, now: () => number = Date.now): Notifier {
  return {
    async schedule(item, reason) {
      if (!bridge) return;
      if (item.dueAt <= now()) return;
      try {
        const permission = reason === 'user' ? await bridge.requestPermission() : await bridge.getPermission();
        if (permission !== 'granted') return;
        const title = item.kind === 'timer' ? 'Timer' : 'Reminder';
        await bridge.schedule({
          identifier: item.id,
          title,
          body: item.label,
          date: new Date(item.dueAt),
        });
      } catch {
        /* the reminder is still saved, and the in-app timer still runs */
      }
    },
    async cancel(id) {
      if (!bridge) return;
      try {
        await bridge.cancel(id);
      } catch {
        /* cancelling a missing alert is fine */
      }
    },
    show(title, body) {
      try {
        bridge?.show(title, body);
      } catch {
        /* the chat line is the backup */
      }
    },
  };
}

/** Page notifications while the site is open. No locked-screen alert. */
export function webNotificationBridge(): NotificationBridge {
  return {
    async getPermission() {
      if (typeof Notification === 'undefined') return 'denied';
      if (Notification.permission === 'granted') return 'granted';
      if (Notification.permission === 'denied') return 'denied';
      return 'undetermined';
    },
    async requestPermission() {
      if (typeof Notification === 'undefined') return 'denied';
      try {
        const result = await Notification.requestPermission();
        return result === 'granted' ? 'granted' : 'denied';
      } catch {
        return 'denied';
      }
    },
    async schedule() {
      /* background alerts are not available on the website */
    },
    async cancel() {},
    show(title, body) {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      new Notification(title, { body });
    },
  };
}
