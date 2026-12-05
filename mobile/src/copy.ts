/** Phone wording for a few desktop sentences. The desktop text itself stays as it is. */

const REPLACEMENTS: readonly (readonly [string, string])[] = [
  [
    'set OPENAI_API_KEY (or ANTHROPIC_API_KEY) in .env and restart.',
    'open Settings and paste an API key. It stays on this phone.',
  ],
  ['Quick notes saved on this computer.', 'Quick notes saved on this phone.'],
  ['Clear the conversation on this computer.', 'Clear the conversation on this phone.'],
  [
    'Timers and reminders that notify you, even if the widget is hidden.',
    'Timers and reminders that notify you, even if you leave the app.',
  ],
];

export function present(text: string): string {
  let next = text;
  for (const [from, to] of REPLACEMENTS) {
    if (next.includes(from)) next = next.split(from).join(to);
  }
  return next;
}

export function backgroundTimerNote(os: string): string | null {
  if (os !== 'web') return null;
  return 'On this website, timers ring while the page is open. The iPhone and Android apps can notify you after you leave.';
}

export function keyStorageNote(os: string): string {
  if (os === 'web') {
    return 'On this website the key stays in this browser. The iPhone and Android apps keep it in the phone’s secure storage.';
  }
  return 'The key stays in this phone’s secure storage. It is not written into the chat.';
}
