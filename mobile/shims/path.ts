/**
 * A small path helper for the phone bundle.
 * The desktop skills import `node:path`. Phones do not have that module, so Metro
 * (and the phone tests) point `node:path` here. It only has to support the calls
 * in `src/main/skills/lib/openPlan.ts` and `src/main/storage/jsonFile.ts`.
 */

export function normalize(p: string): string {
  const drive = p.match(/^[A-Za-z]:/)?.[0] ?? '';
  const absolute = p.startsWith('/') || drive !== '' || p.startsWith('\\\\');
  const parts: string[] = [];
  for (const part of p.split(/[\\/]+/)) {
    if (!part || part === '.') continue;
    if (/^[A-Za-z]:$/.test(part)) continue;
    if (part === '..') {
      parts.pop();
      continue;
    }
    parts.push(part);
  }
  const body = parts.join('/');
  if (drive) return body ? `${drive}/${body}` : `${drive}/`;
  if (absolute) return `/${body}`;
  return body || '.';
}

export function isAbsolute(p: string): boolean {
  return p.startsWith('/') || /^[A-Za-z]:[\\/]/.test(p);
}

export function join(...parts: string[]): string {
  const usable = parts.filter((part) => part !== '');
  if (usable.length === 0) return '.';
  return normalize(usable.join('/'));
}

export function resolve(...parts: string[]): string {
  let out = '';
  for (const part of parts) {
    if (!part) continue;
    if (isAbsolute(part)) out = part;
    else out = out ? `${out}/${part}` : part;
  }
  if (!out) return '/';
  if (!isAbsolute(out)) out = `/${out}`;
  return normalize(out);
}

export function dirname(p: string): string {
  const normalized = normalize(p);
  const slash = normalized.lastIndexOf('/');
  if (slash < 0) return '.';
  if (slash === 0) return '/';
  return normalized.slice(0, slash);
}

export const win32 = {
  isAbsolute(p: string): boolean {
    return /^[A-Za-z]:[\\/]/.test(p) || p.startsWith('\\\\');
  },
};

export const posix = { normalize, isAbsolute, join, resolve, dirname };
