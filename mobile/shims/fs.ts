/**
 * In-memory stand-in for the few `node:fs` calls the desktop storage uses.
 * Notes, reminders, and the chat transcript keep their desktop classes.
 * On a phone those classes write here, and the app copies the files into device storage.
 * This module never reads the real disk.
 */

import { normalize } from './path';

const files = new Map<string, string>();
const listeners = new Set<(file: string, contents: string) => void>();

function asText(data: unknown): string {
  if (typeof data === 'string') return data;
  if (data instanceof Uint8Array) return new TextDecoder().decode(data);
  return String(data);
}

export function readFileSync(file: string, _encoding?: unknown): string {
  const hit = files.get(normalize(file));
  if (hit === undefined) {
    const error = new Error(`ENOENT: no such file, open '${file}'`) as NodeJS.ErrnoException;
    error.code = 'ENOENT';
    throw error;
  }
  return hit;
}

export function writeFileSync(file: string, data: unknown, _options?: unknown): void {
  files.set(normalize(file), asText(data));
}

export function mkdirSync(_path: string, _options?: unknown): void {}

export function renameSync(from: string, to: string): void {
  const data = readFileSync(from);
  const dest = normalize(to);
  files.set(dest, data);
  files.delete(normalize(from));
  for (const listener of listeners) {
    try {
      listener(dest, data);
    } catch {
      /* a storage listener must not lose the note that was just saved */
    }
  }
}

export function seedFile(file: string, contents: string): void {
  files.set(normalize(file), contents);
}

export function resetFiles(): void {
  files.clear();
  listeners.clear();
}

export function dumpFiles(): Record<string, string> {
  return Object.fromEntries(files);
}

export function onWrite(listener: (file: string, contents: string) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
