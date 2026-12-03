import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC_EVENT,
  IPC_INVOKE,
  type Bootstrap,
  type ChatMessage,
  type HelperBotApi,
  type HelperBotEvent,
  type PublicConfig,
} from '../shared/types';

/**
 * The only bridge between the sandboxed renderer and the main process.
 * The renderer never sees ipcRenderer, Electron, or Node.
 */
const call = <T>(action: string, payload?: unknown): Promise<T> =>
  ipcRenderer.invoke(IPC_INVOKE, { action, payload }) as Promise<T>;

const api: HelperBotApi = {
  bootstrap: () => call<Bootstrap>('bootstrap'),
  submit: (text) => call<{ user: ChatMessage; reply: ChatMessage }>('submit', text),
  clear: () => call<ChatMessage[]>('clear'),
  setAlwaysOnTop: (pinned) => call<PublicConfig>('setAlwaysOnTop', pinned),
  hide: () => call<boolean>('hide'),
  onEvent: (listener) => {
    const handler = (_event: unknown, payload: HelperBotEvent): void => listener(payload);
    ipcRenderer.on(IPC_EVENT, handler);
    return () => {
      ipcRenderer.removeListener(IPC_EVENT, handler);
    };
  },
};

contextBridge.exposeInMainWorld('helperbot', api);
