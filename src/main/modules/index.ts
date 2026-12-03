import type { ReminderBook } from '../services/reminders';
import { ModuleRegistry } from './registry';
import { createSchedulerModule, systemTicker, type Ticker } from './scheduler';

/**
 * Background modules. Chat commands live in src/main/skills.
 * To add a background feature: implement `HelperModule` and register it here.
 */
export function createRegistry(book: ReminderBook, ticker: Ticker = systemTicker): ModuleRegistry {
  return new ModuleRegistry().register(createSchedulerModule(book, ticker));
}

export { ModuleRegistry } from './registry';
export type { HelperModule, ModuleContext, Logger } from './types';
export type { Ticker } from './scheduler';
