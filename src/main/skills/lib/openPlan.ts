import { isAbsolute, join, resolve, win32 } from 'node:path';
import { PRIVATE_REFUSAL, isPrivateBrowsingLaunch, isScreenCaptureAppName } from '../../privacy/intents';

export type OpenPlan =
  | { kind: 'refuse'; text: string }
  | { kind: 'url'; url: string }
  | { kind: 'path'; path: string }
  | { kind: 'app'; name: string };

export interface OpenPlanOptions {
  homeDir: string;
  exists: (path: string) => boolean;
}

const USAGE = 'Try `open https://example.com`, `open ~/Documents`, or `open Safari`.';

/** Decide what an `open ...` request should do. Does not touch the OS. */
export function planOpen(input: string, opts: OpenPlanOptions): OpenPlan | null {
  const text = input.trim();
  if (/^open$/i.test(text)) return { kind: 'refuse', text: USAGE };
  const match = text.match(/^open\s+(.+)$/i);
  if (!match?.[1]) return null;
  const target = match[1].trim();
  if (!target) return { kind: 'refuse', text: USAGE };

  if (isPrivateBrowsingLaunch(text)) return { kind: 'refuse', text: PRIVATE_REFUSAL };
  if (target.includes('\0')) return { kind: 'refuse', text: "That path isn't something I can open." };

  const asUrl = classifyUrl(target);
  if (asUrl) {
    if (asUrl.kind === 'path' && !opts.exists(asUrl.path)) {
      return { kind: 'refuse', text: `I couldn't find ${asUrl.path}.` };
    }
    return asUrl;
  }

  if (looksLikePath(target)) {
    const resolved = expandHome(target, opts.homeDir);
    if (opts.exists(resolved)) return { kind: 'path', path: resolved };
    return { kind: 'refuse', text: `I couldn't find ${resolved}.` };
  }

  const inHome = join(opts.homeDir, target);
  if (target.includes('.') && opts.exists(inHome)) return { kind: 'path', path: inHome };

  if (isScreenCaptureAppName(target)) {
    return {
      kind: 'refuse',
      text: 'HelperBot won’t open a screen-capture tool. It never views or records your screen, and that isn’t a setting.',
    };
  }
  if (!isSafeAppName(target)) {
    return { kind: 'refuse', text: `"${target}" doesn't look like an app name I can open.` };
  }
  return { kind: 'app', name: target };
}

export function isSafeAppName(name: string): boolean {
  return /^[\p{L}\p{N}][\p{L}\p{N} .&+'()-]{0,80}$/u.test(name);
}

/** http(s) and mailto only. Browser-internal and script URLs are refused. */
export function assertOpenableUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('That link is not a valid URL.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:' && url.protocol !== 'mailto:') {
    throw new Error('Only http, https, and mailto links can be opened.');
  }
  return url;
}

function classifyUrl(target: string): OpenPlan | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) {
    if (/^file:/i.test(target)) {
      try {
        const fileUrl = new URL(target);
        const path = fileURLToPath(fileUrl);
        return { kind: 'path', path };
      } catch {
        return { kind: 'refuse', text: "That file link isn't something I can open." };
      }
    }
    try {
      const url = assertOpenableUrl(target);
      return { kind: 'url', url: url.toString() };
    } catch (err) {
      return { kind: 'refuse', text: err instanceof Error ? err.message : 'That link cannot be opened.' };
    }
  }
  if (/^[\w.-]+\.[a-z]{2,}(?:[/:?#][^\s]*)?$/i.test(target)) {
    try {
      const url = assertOpenableUrl(`https://${target}`);
      return { kind: 'url', url: url.toString() };
    } catch {
      return null;
    }
  }
  return null;
}

function looksLikePath(target: string): boolean {
  return (
    target.startsWith('~') ||
    target.startsWith('.') ||
    target.startsWith('/') ||
    target.includes('\\') ||
    target.includes('/') ||
    /^[a-zA-Z]:[\\/]/.test(target)
  );
}

export function expandHome(target: string, homeDir: string): string {
  if (target === '~') return homeDir;
  if (target.startsWith('~/') || target.startsWith('~\\')) return join(homeDir, target.slice(2));
  if (isAbsolute(target) || win32.isAbsolute(target)) return target;
  return resolve(homeDir, target);
}

function fileURLToPath(url: URL): string {
  const decoded = decodeURIComponent(url.pathname);
  if (url.hostname && url.hostname !== 'localhost') {
    throw new Error('Remote file links are not opened.');
  }
  return decoded;
}
