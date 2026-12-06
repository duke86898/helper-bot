import { onWrite, seedFile } from '../../shims/fs';

/** Virtual paths the desktop storage classes read and write. */
export const DATA_FILES = {
  notes: '/helperbot/notes.json',
  reminders: '/helperbot/reminders.json',
  session: '/helperbot/session.json',
} as const;

const ALL_FILES: readonly string[] = [DATA_FILES.notes, DATA_FILES.reminders, DATA_FILES.session];

export interface Kv {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export function storageKey(file: string): string {
  return `helperbot.file:${file}`;
}

export async function hydrateFiles(kv: Kv): Promise<void> {
  const rows = await Promise.all(ALL_FILES.map(async (file) => [file, await kv.get(storageKey(file))] as const));
  for (const [file, raw] of rows) {
    if (typeof raw === 'string') seedFile(file, raw);
  }
}

/** Copy each save into device storage. Temp files never reach this listener. */
export function bindFilePersistence(kv: Kv): () => void {
  return onWrite((file, contents) => {
    if (!ALL_FILES.includes(file)) return;
    void kv.set(storageKey(file), contents);
  });
}
