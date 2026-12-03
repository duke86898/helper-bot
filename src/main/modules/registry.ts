import type { HelperModule, ModuleContext } from './types';

export interface ModuleInfo {
  id: string;
  title: string;
  description: string;
  running: boolean;
  error?: string;
}

interface Entry {
  module: HelperModule;
  running: boolean;
  error?: string;
}

/** Owns module lifecycle and routes calls to declared handlers only. */
export class ModuleRegistry {
  private readonly entries = new Map<string, Entry>();

  register(module: HelperModule): this {
    if (this.entries.has(module.id)) throw new Error(`Module "${module.id}" is already registered`);
    this.entries.set(module.id, { module, running: false });
    return this;
  }

  get<T extends HelperModule = HelperModule>(id: string): T | undefined {
    return this.entries.get(id)?.module as T | undefined;
  }

  list(): ModuleInfo[] {
    return [...this.entries.values()].map(({ module, running, error }) => ({
      id: module.id,
      title: module.title,
      description: module.description,
      running,
      ...(error ? { error } : {}),
    }));
  }

  /** Starts every module. One module failing never prevents the others from starting. */
  async startAll(ctx: ModuleContext): Promise<void> {
    for (const entry of this.entries.values()) {
      try {
        await entry.module.start(ctx);
        entry.running = true;
        delete entry.error;
      } catch (err) {
        entry.running = false;
        entry.error = err instanceof Error ? err.message : String(err);
        ctx.logger.error(`module ${entry.module.id} failed to start`, err);
      }
    }
  }

  async stopAll(): Promise<void> {
    for (const entry of [...this.entries.values()].reverse()) {
      try {
        await entry.module.stop();
      } catch {
        /* shutting down: ignore */
      }
      entry.running = false;
    }
  }

  /** Route a call. Only own, declared actions are reachable (no prototype / inherited keys). */
  async invoke(moduleId: unknown, action: unknown, payload: unknown): Promise<unknown> {
    if (typeof moduleId !== 'string' || typeof action !== 'string') throw new Error('Bad request');
    const entry = this.entries.get(moduleId);
    if (!entry) throw new Error(`Unknown module: ${moduleId}`);
    if (!Object.prototype.hasOwnProperty.call(entry.module.actions, action)) {
      throw new Error(`Unknown action: ${moduleId}.${action}`);
    }
    const handler = entry.module.actions[action];
    if (typeof handler !== 'function') throw new Error(`Unknown action: ${moduleId}.${action}`);
    return handler(payload);
  }
}
