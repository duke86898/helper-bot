import * as Clipboard from 'expo-clipboard';
import type { ClipboardPort } from '../../../src/main/skills/types';

/**
 * The desktop clipboard skill reads text synchronously.
 * The phone clipboard is asynchronous, so we keep the latest text in memory
 * and refresh it only when a command is about to read it.
 */
export function createClipboard(): { port: ClipboardPort; refresh: () => Promise<void> } {
  let value = '';
  return {
    port: {
      readText: () => value,
      writeText: (text) => {
        value = text;
        void Clipboard.setStringAsync(text).catch(() => undefined);
      },
      clear: () => {
        value = '';
        void Clipboard.setStringAsync('').catch(() => undefined);
      },
    },
    refresh: async () => {
      try {
        const hasText = await Clipboard.hasStringAsync();
        if (!hasText) {
          value = '';
          return;
        }
        value = await Clipboard.getStringAsync();
      } catch {
        /* keep the last text we copied inside HelperBot */
      }
    },
  };
}
