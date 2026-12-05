import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { NotificationBridge } from '../engine/notify';

let installed = false;
let channelReady: Promise<void> | null = null;

function installHandler(): void {
  if (installed) return;
  installed = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (!channelReady) {
    channelReady = Notifications.setNotificationChannelAsync('default', {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    }).then(() => undefined);
  }
  return channelReady;
}

function permissionOf(status: Notifications.PermissionStatus): 'granted' | 'denied' | 'undetermined' {
  if (status === Notifications.PermissionStatus.GRANTED) return 'granted';
  if (status === Notifications.PermissionStatus.DENIED) return 'denied';
  return 'undetermined';
}

/** Local alerts on iPhone and Android. Nothing here reads the screen. */
export function deviceBridge(): NotificationBridge {
  installHandler();
  return {
    async getPermission() {
      const current = await Notifications.getPermissionsAsync();
      return permissionOf(current.status);
    },
    async requestPermission() {
      const current = await Notifications.getPermissionsAsync();
      if (current.status === Notifications.PermissionStatus.GRANTED) return 'granted';
      const next = await Notifications.requestPermissionsAsync();
      return next.status === Notifications.PermissionStatus.GRANTED ? 'granted' : 'denied';
    },
    async schedule(input) {
      await ensureAndroidChannel();
      await Notifications.scheduleNotificationAsync({
        identifier: input.identifier,
        content: { title: input.title, body: input.body, sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: input.date },
      });
    },
    async cancel(identifier) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    },
    show() {
      /* the scheduled alert already rings; the chat line is added beside it */
    },
  };
}
