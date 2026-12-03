import { ipcMain, type BrowserWindow } from 'electron';
import { IPC_INVOKE } from '../shared/types';
import type { AssistantSession } from './assistant/session';
import type { ConfigStore } from './config';
import { toPublicConfig } from './config';
import { describePrivacyRule } from './privacy';

interface Deps {
  getWindow: () => BrowserWindow | null;
  session: AssistantSession;
  config: ConfigStore;
}

/**
 * One invoke channel. Calls from anything other than the widget window are rejected.
 * The renderer never receives API keys or a way to change the privacy rule.
 */
export function registerIpc({ getWindow, session, config }: Deps): void {
  ipcMain.handle(IPC_INVOKE, async (event, req: unknown) => {
    const win = getWindow();
    if (!win || win.isDestroyed() || event.sender !== win.webContents) throw new Error('Unauthorized sender');
    if (!req || typeof req !== 'object') throw new Error('Bad request');
    const { action, payload } = req as { action?: unknown; payload?: unknown };

    switch (action) {
      case 'bootstrap':
        return {
          history: session.history(),
          config: toPublicConfig(config.get(), process.platform),
          privacy: describePrivacyRule(),
        };
      case 'submit':
        return session.submit(payload);
      case 'clear':
        return session.clear();
      case 'setAlwaysOnTop': {
        if (typeof payload !== 'boolean') throw new Error('Bad request');
        const next = config.update({ widget: { alwaysOnTop: payload } });
        return toPublicConfig(next, process.platform);
      }
      case 'hide':
        win.hide();
        return true;
      default:
        throw new Error('Unknown action');
    }
  });
}
