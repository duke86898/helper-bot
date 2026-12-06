import { describe, expect, it } from 'vitest';
import type { Reminder } from '../../src/main/services/reminders';
import { backgroundTimerNote } from '../src/copy';
import { createNotifier, webNotificationBridge, type NotificationBridge } from '../src/engine/notify';

const future: Reminder = {
  id: 'id1',
  kind: 'timer',
  label: 'stretch',
  dueAt: 5_000,
  createdAt: 1,
  fired: false,
};

function spyBridge(): NotificationBridge & { scheduled: string[]; asked: boolean } {
  const scheduled: string[] = [];
  let asked = false;
  return {
    scheduled,
    get asked() {
      return asked;
    },
    async getPermission() {
      return 'undetermined';
    },
    async requestPermission() {
      asked = true;
      return 'denied';
    },
    async schedule(input) {
      scheduled.push(input.identifier);
    },
    async cancel() {},
    show() {},
  };
}

describe('notifications', () => {
  it('does not schedule a background alert on the website', async () => {
    expect(backgroundTimerNote('web')).toMatch(/while the page is open/);
    expect(backgroundTimerNote('ios')).toBeNull();
    const bridge = webNotificationBridge();
    expect(await bridge.getPermission()).toBe('denied');
    await expect(
      bridge.schedule({ identifier: 'id1', title: 'Timer', body: 'stretch', date: new Date(5_000) }),
    ).resolves.toBeUndefined();
    const notifier = createNotifier(bridge, () => 1_000);
    await notifier.schedule(future, 'user');
  });

  it('asks only when the person sets a timer, and skips alerts that are already due', async () => {
    const bridge = spyBridge();
    const notifier = createNotifier(bridge, () => 1_000);
    await notifier.schedule(future, 'restore');
    expect(bridge.asked).toBe(false);
    expect(bridge.scheduled).toEqual([]);
    await notifier.schedule(future, 'user');
    expect(bridge.asked).toBe(true);
    expect(bridge.scheduled).toEqual([]);
    await notifier.schedule({ ...future, dueAt: 500 }, 'user');
    expect(bridge.scheduled).toEqual([]);
  });

  it('schedules a future timer after permission is granted', async () => {
    const bridge = spyBridge();
    bridge.requestPermission = async () => 'granted';
    const notifier = createNotifier(bridge, () => 1_000);
    await notifier.schedule(future, 'user');
    expect(bridge.scheduled).toEqual(['id1']);
  });

  it('still saves a timer when the phone has no notification bridge', async () => {
    const notifier = createNotifier(null, () => 1_000);
    await expect(notifier.schedule(future, 'user')).resolves.toBeUndefined();
    notifier.show('Timer', 'stretch');
  });
});
