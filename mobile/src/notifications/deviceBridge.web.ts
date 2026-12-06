import { webNotificationBridge, type NotificationBridge } from '../engine/notify';

/** The website can ring only while the page is open. */
export function deviceBridge(): NotificationBridge {
  return webNotificationBridge();
}
