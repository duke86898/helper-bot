import type { Reminder } from '../services/reminders';

export interface Logger {
  info(message: string, ...rest: unknown[]): void;
  warn(message: string, ...rest: unknown[]): void;
  error(message: string, ...rest: unknown[]): void;
}

/** What a background module may use. Modules never import Electron singletons from each other. */
export interface ModuleContext {
  logger: Logger;
  now: () => number;
  services: {
    showNotification(opts: { title: string; body: string }): void;
  };
  /** Record a fired timer or reminder in the chat. */
  onFired(item: Reminder): void;
}

/** An action a module exposes. Arguments are untrusted and must be validated by the handler. */
export type ActionHandler = (payload: unknown) => unknown | Promise<unknown>;

/**
 * A long-running HelperBot feature. Add one by implementing this and registering it in
 * src/main/modules/index.ts. Chat commands are skills (src/main/skills), not modules.
 */
export interface HelperModule {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  start(ctx: ModuleContext): Promise<void> | void;
  stop(): Promise<void> | void;
  /** Actions callable through the registry. Anything not listed here is unreachable. */
  readonly actions: Readonly<Record<string, ActionHandler>>;
}
