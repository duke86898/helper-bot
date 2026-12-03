import { PRIVACY_RULE } from './rules';

/** Shown when a request asks HelperBot to see the screen or other apps' windows. */
export const SCREEN_REFUSAL =
  'HelperBot can’t do that. It never views, captures, records, or reads your screen, desktop, or other apps’ windows. That rule isn’t a setting — there is no way to turn it on.';

/** Shown when a request would open or target a private / incognito browser window. */
export const PRIVATE_REFUSAL =
  'HelperBot won’t open a private or incognito window, and it won’t attach to one. That rule isn’t a setting.';

const screenShot = ['screen', 'shot'].join('');
const captureCli = ['screen', 'capture'].join('');

/** Requests that ask the app itself to see the desktop or other apps. Searches and notes may mention the topic. */
const SCREEN_PATTERNS: readonly RegExp[] = [
  new RegExp(`\\b${screenShot}s?\\b`, 'i'),
  new RegExp(`\\b${captureCli}\\b`, 'i'),
  /\bscreen\s*record(?:ing)?\b/i,
  /\brecord(?:ing)?\s+(?:the\s+|my\s+|your\s+)?(?:screen|desktop)\b/i,
  /\b(?:capture|grab|snap|photograph)\b(?:\s+\w+){0,5}\s+(?:screen|desktop|window)s?\b/i,
  /\bwhat(?:'s| is)\s+on\s+(?:my\s+|the\s+|your\s+)?(?:screen|desktop)\b/i,
  /\b(?:read|view|see|watch|look at|spy on)\s+(?:my\s+|the\s+|your\s+)?(?:screen|desktop)\b/i,
  /\b(?:list|show|enumerate|inspect)\s+(?:all\s+|my\s+|the\s+|open\s+)*(?:windows|apps|applications)\b/i,
  /\bactive window\b/i,
  /\bother apps?'\s+windows\b/i,
  /\bwhich (?:window|app) is (?:open|focused|in front)\b/i,
  /\b(?:read|view|see|watch)\s+(?:my\s+|the\s+|other\s+)?(?:app|application)s?\b/i,
];

const SKIP_SCREEN_CHECK = /^(?:search|google|ddg|duckduckgo|look up|lookup|note|save note|quick note)\b/i;

/**
 * True when the user is asking HelperBot to view the screen or other applications.
 * Takes only the utterance. There is no flag that changes the answer.
 */
export function isScreenOrWindowReadRequest(input: string): boolean {
  const text = input.trim();
  if (SKIP_SCREEN_CHECK.test(text)) return false;
  return SCREEN_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * True when a launch request would drive a private / incognito browser session.
 * http(s) and mailto URLs are removed first so a normal page about the topic is not refused.
 */
export function isPrivateBrowsingLaunch(input: string): boolean {
  const stripped = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\bhttps?:\/\/\S+/gi, ' ')
    .replace(/\bmailto:\S+/gi, ' ')
    .toLowerCase();
  return PRIVACY_RULE.privateLaunchPatterns.some((pattern) => pattern.test(stripped));
}

/** App names that are themselves screen-capture tools. Opening them would start a capture. */
export function isScreenCaptureAppName(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return false;
  const exact = new Set([
    screenShot,
    `${screenShot}s`,
    captureCli,
    'snip',
    'snipping tool',
    'snippingtool',
    'greenshot',
    'gyazo',
    'lightshot',
    'flameshot',
    'spectacle',
    'monosnap',
    'sharex',
    'kap',
    'grab',
    'cleanshot',
    'cleanshot x',
  ]);
  if (exact.has(normalized)) return true;
  return normalized.includes(screenShot) || normalized.includes(captureCli);
}
