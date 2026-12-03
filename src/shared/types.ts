/** Types shared by the main process, the preload bridge, and the widget renderer. */

export const IPC_INVOKE = 'helperbot:invoke';
export const IPC_EVENT = 'helperbot:event';

export type SearchEngine = 'duckduckgo' | 'google';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  at: number;
}

export interface PublicConfig {
  widget: {
    alwaysOnTop: boolean;
    searchEngine: SearchEngine;
  };
  /** Status for the widget. Never includes an API key or other secret. */
  ai: {
    enabled: boolean;
    provider: string;
  };
  shortcut: string;
  shortcutLabel: string;
}

export interface PrivacyDescription {
  summary: string;
  configurable: false;
  screenViewing: 'forbidden';
  otherAppWindows: 'forbidden';
  privateBrowserWindows: 'forbidden';
}

export interface Bootstrap {
  history: ChatMessage[];
  config: PublicConfig;
  privacy: PrivacyDescription;
}

export type HelperBotEvent =
  | { type: 'config:updated'; config: PublicConfig }
  | { type: 'chat:message'; message: ChatMessage };

export interface HelperBotApi {
  bootstrap: () => Promise<Bootstrap>;
  submit: (text: string) => Promise<{ user: ChatMessage; reply: ChatMessage }>;
  clear: () => Promise<ChatMessage[]>;
  setAlwaysOnTop: (pinned: boolean) => Promise<PublicConfig>;
  hide: () => Promise<boolean>;
  onEvent: (listener: (event: HelperBotEvent) => void) => () => void;
}
