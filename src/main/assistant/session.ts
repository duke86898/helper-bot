import type { ChatMessage } from '../../shared/types';
import { readJsonFile, writeJsonFile } from '../storage/jsonFile';
import { routeUtterance } from '../skills/router';
import type { Skill, SkillContext } from '../skills/types';

const MAX_MESSAGES = 100;

export interface SessionDeps {
  skills: readonly Skill[];
  /** A fresh context. History is filled in by the session. */
  context: () => SkillContext;
  now: () => number;
  ids: () => string;
  /** Null keeps history in memory only (tests). */
  file: string | null;
}

/** Chat transcript plus the skill router. */
export class AssistantSession {
  private messages: ChatMessage[] = [];

  constructor(private readonly deps: SessionDeps) {}

  load(): void {
    if (!this.deps.file) return;
    const raw = readJsonFile(this.deps.file);
    if (!Array.isArray(raw)) return;
    this.messages = raw.filter(isMessage).slice(-MAX_MESSAGES);
  }

  history(): ChatMessage[] {
    return this.messages.map((message) => ({ ...message }));
  }

  clear(): ChatMessage[] {
    this.messages = [];
    this.save();
    return [];
  }

  async submit(raw: unknown): Promise<{ user: ChatMessage; reply: ChatMessage }> {
    if (typeof raw !== 'string') throw new Error('Bad request');
    const text = raw.trim();
    const ctx = this.deps.context();
    ctx.history = this.messages.map((message) => ({ role: message.role, text: message.text }));
    const outcome = await routeUtterance(text, ctx, this.deps.skills);
    if (outcome.clearHistory) this.messages = [];
    const user = this.make('user', text);
    const reply = this.make('assistant', outcome.text);
    if (text) this.messages.push(user);
    this.messages.push(reply);
    this.trim();
    this.save();
    return { user, reply };
  }

  /** A message the app produces on its own, such as a fired reminder. */
  pushAssistant(text: string): ChatMessage {
    const message = this.make('assistant', text);
    this.messages.push(message);
    this.trim();
    this.save();
    return message;
  }

  private make(role: ChatMessage['role'], text: string): ChatMessage {
    return { id: this.deps.ids(), role, text: text.slice(0, 8000), at: this.deps.now() };
  }

  private trim(): void {
    if (this.messages.length > MAX_MESSAGES) this.messages = this.messages.slice(-MAX_MESSAGES);
  }

  private save(): void {
    if (!this.deps.file) return;
    writeJsonFile(this.deps.file, this.messages);
  }
}

function isMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  return (
    typeof message.id === 'string' &&
    (message.role === 'user' || message.role === 'assistant') &&
    typeof message.text === 'string' &&
    typeof message.at === 'number'
  );
}
