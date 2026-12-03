import { readJsonFile, writeJsonFile } from '../storage/jsonFile';

export interface Note {
  id: string;
  text: string;
  createdAt: number;
}

const MAX_NOTES = 500;
const MAX_TEXT = 2000;

export class NoteBook {
  private notes: Note[] = [];

  constructor(
    private readonly file: string | null,
    private readonly ids: () => string,
    private readonly now: () => number,
  ) {}

  load(): void {
    if (!this.file) return;
    const raw = readJsonFile(this.file);
    if (!Array.isArray(raw)) return;
    this.notes = raw.filter(isNote).slice(-MAX_NOTES);
  }

  list(): readonly Note[] {
    return [...this.notes].sort((a, b) => b.createdAt - a.createdAt);
  }

  add(text: string): Note {
    const clean = text.trim();
    if (!clean) throw new Error('Write something after `note`.');
    if (clean.length > MAX_TEXT) throw new Error('That note is too long (2,000 characters max).');
    if (this.notes.length >= MAX_NOTES) throw new Error('The note list is full (500). Delete one first.');
    const note: Note = { id: this.uniqueId(), text: clean, createdAt: this.now() };
    this.notes.push(note);
    this.save();
    return note;
  }

  search(query: string): Note[] {
    const needle = query.trim().toLowerCase();
    if (!needle) return [...this.list()];
    return this.list().filter((note) => note.text.toLowerCase().includes(needle));
  }

  remove(id: string): boolean {
    const key = id.trim().toLowerCase().replace(/^#/, '');
    const index = this.notes.findIndex((note) => note.id === key);
    if (index < 0) return false;
    this.notes.splice(index, 1);
    this.save();
    return true;
  }

  private uniqueId(): string {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const id = this.ids();
      if (!this.notes.some((note) => note.id === id)) return id;
    }
    return `${this.ids()}${this.notes.length}`;
  }

  private save(): void {
    if (!this.file) return;
    writeJsonFile(this.file, this.notes);
  }
}

function isNote(value: unknown): value is Note {
  if (!value || typeof value !== 'object') return false;
  const note = value as Record<string, unknown>;
  return typeof note.id === 'string' && typeof note.text === 'string' && typeof note.createdAt === 'number';
}
