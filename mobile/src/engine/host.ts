import { AssistantSession } from '../../../src/main/assistant/session';
import { createSchedulerModule } from '../../../src/main/modules/scheduler';
import type { ModuleContext } from '../../../src/main/modules/types';
import { makeId } from '../../../src/main/services/ids';
import { NoteBook } from '../../../src/main/services/notes';
import { ReminderBook } from '../../../src/main/services/reminders';
import { createAiClient, resolveAi, type AiSettings } from '../../../src/main/skills/ai';
import { createSkills } from '../../../src/main/skills';
import type { ClipboardPort, SkillContext } from '../../../src/main/skills/types';
import type { ChatMessage, SearchEngine } from '../../../src/shared/types';
import { present } from '../copy';
import { wantsClipboardRead } from './clipboardIntent';
import { DATA_FILES } from './files';
import type { Notifier } from './notify';

export interface HostDeps {
  notifier: Notifier;
  clipboard: ClipboardPort;
  refreshClipboard?: () => Promise<void>;
  openUrl: (url: string) => Promise<void>;
  now?: () => Date;
  ids?: () => string;
  platform?: NodeJS.Platform;
  homeDir?: string;
  searchEngine?: SearchEngine;
  ai?: AiSettings;
  onChange?: () => void;
}

const skills = createSkills();

/**
 * The phone's copy of the desktop helper.
 * Skills, reminders, notes, and the chat transcript are the desktop classes.
 * Opening files and Mac apps is refused here because a phone cannot do those.
 */
export class Host {
  readonly notes: NoteBook;
  readonly reminders: ReminderBook;
  readonly session: AssistantSession;
  private aiSettings: AiSettings;
  private searchEngine: SearchEngine;
  private scheduler: ReturnType<typeof createSchedulerModule> | null = null;
  private readonly now: () => Date;
  private readonly ids: () => string;

  constructor(private readonly deps: HostDeps) {
    this.now = deps.now ?? (() => new Date());
    this.ids = deps.ids ?? makeId;
    this.aiSettings = deps.ai ?? {
      provider: 'auto',
      openaiApiKey: '',
      openaiBaseUrl: 'https://api.openai.com/v1',
      openaiModel: 'gpt-4o-mini',
      anthropicApiKey: '',
      anthropicModel: 'claude-3-5-haiku-latest',
    };
    this.searchEngine = deps.searchEngine ?? 'duckduckgo';
    const nowMs = () => this.now().getTime();
    this.notes = new NoteBook(DATA_FILES.notes, this.ids, nowMs);
    this.reminders = new ReminderBook(DATA_FILES.reminders, this.ids, nowMs);
    const add = this.reminders.add.bind(this.reminders);
    const cancel = this.reminders.cancel.bind(this.reminders);
    this.reminders.add = (input) => {
      const item = add(input);
      void this.deps.notifier.schedule(item, 'user');
      return item;
    };
    this.reminders.cancel = (id) => {
      const removed = cancel(id);
      if (removed) void this.deps.notifier.cancel(id);
      return removed;
    };
    this.notes.load();
    this.reminders.load();
    this.session = new AssistantSession({
      skills,
      context: () => this.buildContext(),
      now: nowMs,
      ids: this.ids,
      file: DATA_FILES.session,
    });
    this.session.load();
  }

  /** Start ringing timers that are already due, and keep checking. */
  start(): void {
    if (this.scheduler) return;
    const scheduler = createSchedulerModule(this.reminders);
    const ctx: ModuleContext = {
      logger: { info() {}, warn() {}, error() {} },
      now: () => this.now().getTime(),
      services: {
        showNotification: ({ title, body }) => this.deps.notifier.show(title, body),
      },
      onFired: (item) => {
        const title = item.kind === 'timer' ? 'Timer' : 'Reminder';
        this.session.pushAssistant(`${title}: ${item.label}`);
        this.emit();
      },
    };
    scheduler.start(ctx);
    this.scheduler = scheduler;
    const waiting = this.reminders.listActive();
    void Promise.all(waiting.map((item) => this.deps.notifier.schedule(item, 'restore')));
  }

  stop(): void {
    this.scheduler?.stop();
    this.scheduler = null;
  }

  aiLabel(): string {
    return resolveAi(this.aiSettings).label;
  }

  getSearchEngine(): SearchEngine {
    return this.searchEngine;
  }

  messages(): ChatMessage[] {
    return this.session.history().map((message) =>
      message.role === 'assistant' ? { ...message, text: present(message.text) } : message,
    );
  }

  async submit(raw: string): Promise<{ user: ChatMessage; reply: ChatMessage }> {
    if (this.deps.refreshClipboard && wantsClipboardRead(raw)) await this.deps.refreshClipboard();
    const result = await this.session.submit(raw);
    this.emit();
    return {
      user: result.user,
      reply: { ...result.reply, text: present(result.reply.text) },
    };
  }

  clear(): void {
    this.session.clear();
    this.emit();
  }

  updateSettings(ai: AiSettings, searchEngine: SearchEngine): void {
    this.aiSettings = ai;
    this.searchEngine = searchEngine;
    this.emit();
  }

  private emit(): void {
    this.deps.onChange?.();
  }

  private buildContext(): SkillContext {
    const client = createAiClient(this.aiSettings);
    return {
      now: this.now,
      notes: this.notes,
      reminders: this.reminders,
      clipboard: this.deps.clipboard,
      openUrl: (url) => this.deps.openUrl(url),
      openPath: async () => {
        throw new Error("This phone can't open files or folders. Paste a web link instead.");
      },
      openApp: async (name) => {
        throw new Error(`This phone can't open ${name}. Paste a web link, or say search and what you're looking for.`);
      },
      platform: this.deps.platform ?? 'linux',
      homeDir: this.deps.homeDir ?? '/',
      exists: () => true,
      searchEngine: this.searchEngine,
      ai: client,
      history: [],
    };
  }
}
