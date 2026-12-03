import type { SearchEngine } from '../../shared/types';
import type { ChatTurn } from './ai';
import type { NoteBook } from '../services/notes';
import type { ReminderBook } from '../services/reminders';

export interface SkillOutcome {
  text: string;
  /** Drop older messages before this exchange is stored. */
  clearHistory?: boolean;
}

export interface ClipboardPort {
  readText(): string;
  writeText(text: string): void;
  clear(): void;
}

export interface AiPort {
  enabled: boolean;
  label: string;
  answer(input: string, history: readonly ChatTurn[]): Promise<string>;
}

/** Everything a skill may use. Skills never import Electron. */
export interface SkillContext {
  now: () => Date;
  notes: NoteBook;
  reminders: ReminderBook;
  clipboard: ClipboardPort;
  openUrl(url: string): Promise<void>;
  openPath(path: string): Promise<void>;
  openApp(name: string): Promise<void>;
  platform: NodeJS.Platform;
  homeDir: string;
  exists(path: string): boolean;
  searchEngine: SearchEngine;
  ai: AiPort;
  /** Earlier turns only. The current utterance is passed separately. */
  history: ChatTurn[];
}

export interface Skill {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly examples: readonly string[];
  handles(input: string): boolean;
  run(input: string, ctx: SkillContext): Promise<SkillOutcome> | SkillOutcome;
}
