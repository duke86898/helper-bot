import { readJsonFile, writeJsonFile } from '../storage/jsonFile';

export interface Reminder {
  id: string;
  kind: 'reminder' | 'timer';
  label: string;
  dueAt: number;
  createdAt: number;
  fired: boolean;
}

export class ReminderBook {
  private items: Reminder[] = [];

  constructor(
    private readonly file: string | null,
    private readonly ids: () => string,
    private readonly now: () => number,
  ) {}

  load(): void {
    if (!this.file) return;
    const raw = readJsonFile(this.file);
    if (!Array.isArray(raw)) return;
    this.items = raw.filter(isReminder);
  }

  listActive(kind?: Reminder['kind']): Reminder[] {
    return this.items
      .filter((item) => !item.fired && (kind === undefined || item.kind === kind))
      .sort((a, b) => a.dueAt - b.dueAt);
  }

  add(input: { kind: Reminder['kind']; label: string; dueAt: number }): Reminder {
    const label = input.label.trim().slice(0, 200);
    if (!label) throw new Error('That reminder needs a description.');
    const item: Reminder = {
      id: this.uniqueId(),
      kind: input.kind,
      label,
      dueAt: input.dueAt,
      createdAt: this.now(),
      fired: false,
    };
    this.items.push(item);
    this.save();
    return item;
  }

  cancel(id: string): boolean {
    const key = id.trim().toLowerCase().replace(/^#/, '');
    const index = this.items.findIndex((item) => item.id === key && !item.fired);
    if (index < 0) return false;
    this.items.splice(index, 1);
    this.save();
    return true;
  }

  /** Mark due items fired, persist, and return the ones that just fired. Safe to call more than once. */
  collectDue(now: number): Reminder[] {
    const due = this.items.filter((item) => !item.fired && item.dueAt <= now);
    if (due.length === 0) return [];
    for (const item of due) item.fired = true;
    this.items = this.items.filter((item) => !item.fired || now - item.dueAt < 24 * 60 * 60 * 1000);
    this.save();
    return due;
  }

  private uniqueId(): string {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const id = this.ids();
      if (!this.items.some((item) => item.id === id)) return id;
    }
    return `${this.ids()}${this.items.length}`;
  }

  private save(): void {
    if (!this.file) return;
    writeJsonFile(this.file, this.items);
  }
}

function isReminder(value: unknown): value is Reminder {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    (item.kind === 'reminder' || item.kind === 'timer') &&
    typeof item.label === 'string' &&
    typeof item.dueAt === 'number' &&
    typeof item.createdAt === 'number' &&
    typeof item.fired === 'boolean'
  );
}
