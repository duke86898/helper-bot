import type { ChatMessage, HelperBotEvent, PublicConfig } from '../../shared/types';

const api = window.helperbot;

const log = mustGet('log');
const input = mustGet('input') as HTMLTextAreaElement;
const form = mustGet('composer') as HTMLFormElement;
const send = mustGet('send') as HTMLButtonElement;
const pin = mustGet('pin') as HTMLButtonElement;
const hide = mustGet('hide') as HTMLButtonElement;
const statusEl = mustGet('status');
const shortcutEl = mustGet('shortcut');
const chips = mustGet('chips');

const seen = new Set<string>();
let config: PublicConfig | null = null;
let busy = false;
const queued: ChatMessage[] = [];

const suggestions: { label: string; submit?: string; prefill?: string }[] = [
  { label: 'Time', submit: 'time' },
  { label: '5 min timer', submit: 'timer 5m' },
  { label: 'Note', prefill: 'note ' },
  { label: '15% of 80', submit: '15% of 80' },
  { label: 'Help', submit: 'help' },
];

for (const suggestion of suggestions) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = suggestion.label;
  button.addEventListener('click', () => {
    if (suggestion.prefill) {
      input.value = suggestion.prefill;
      resizeInput();
      input.focus();
      return;
    }
    if (suggestion.submit) void sendText(suggestion.submit);
  });
  chips.append(button);
}

pin.addEventListener('click', () => {
  if (!config) return;
  void api.setAlwaysOnTop(!config.widget.alwaysOnTop).then(applyConfig).catch(() => undefined);
});

hide.addEventListener('click', () => {
  void api.hide();
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void sendText(input.value);
});

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    void sendText(input.value);
  } else if (event.key === 'Escape') {
    if (input.value) {
      input.value = '';
      resizeInput();
    } else {
      void api.hide();
    }
  }
});

input.addEventListener('input', resizeInput);

api.onEvent((event: HelperBotEvent) => {
  if (event.type === 'config:updated') {
    applyConfig(event.config);
    return;
  }
  if (event.type === 'chat:message') {
    if (busy) queued.push(event.message);
    else appendMessage(event.message);
  }
});

void bootstrap();

async function bootstrap(): Promise<void> {
  try {
    const data = await api.bootstrap();
    applyConfig(data.config);
    shortcutEl.textContent = data.config.shortcutLabel;
    const privacy = document.getElementById('privacy');
    if (privacy) privacy.title = data.privacy.summary;
    renderAll(data.history);
    for (const message of queued.splice(0)) appendMessage(message);
  } catch {
    renderAll([]);
    appendText('assistant', 'HelperBot couldn’t load. Quit and start it again.');
  }
  input.focus();
}

async function sendText(raw: string): Promise<void> {
  const text = raw.trim();
  if (!text || busy) return;
  busy = true;
  input.value = '';
  resizeInput();
  send.disabled = true;
  const pending = document.createElement('div');
  pending.className = 'bubble assistant pending';
  pending.textContent = 'Thinking…';
  const showPending = window.setTimeout(() => {
    removeEmpty();
    log.append(pending);
    stickToBottom();
  }, 180);
  try {
    const result = await api.submit(text);
    window.clearTimeout(showPending);
    pending.remove();
    appendMessage(result.user);
    appendMessage(result.reply);
    for (const message of queued.splice(0)) appendMessage(message);
  } catch {
    window.clearTimeout(showPending);
    pending.remove();
    appendText('assistant', 'HelperBot couldn’t answer that just now.');
  } finally {
    busy = false;
    send.disabled = false;
    input.focus();
  }
}

function applyConfig(next: PublicConfig): void {
  config = next;
  statusEl.textContent = next.ai.provider;
  pin.setAttribute('aria-pressed', next.widget.alwaysOnTop ? 'true' : 'false');
  pin.textContent = next.widget.alwaysOnTop ? 'Pinned' : 'Pin';
  shortcutEl.textContent = next.shortcutLabel;
}

function renderAll(messages: readonly ChatMessage[]): void {
  log.replaceChildren();
  seen.clear();
  if (messages.length === 0) {
    log.append(emptyState());
    return;
  }
  for (const message of messages) appendMessage(message);
}

function appendMessage(message: ChatMessage): void {
  if (seen.has(message.id)) return;
  seen.add(message.id);
  removeEmpty();
  log.append(bubble(message.role, message.text));
  stickToBottom();
}

function appendText(role: ChatMessage['role'], text: string): void {
  removeEmpty();
  log.append(bubble(role, text));
  stickToBottom();
}

function bubble(role: ChatMessage['role'], text: string): HTMLElement {
  const node = document.createElement('div');
  node.className = `bubble ${role}`;
  node.textContent = text;
  return node;
}

function emptyState(): HTMLElement {
  const node = document.createElement('div');
  node.className = 'empty';
  const title = document.createElement('strong');
  title.textContent = 'What do you need?';
  const body = document.createElement('p');
  body.textContent = 'A timer, a note, a sum, the time somewhere, or a link to open. This window stays on your desktop and never looks at your screen.';
  node.append(title, body);
  return node;
}

function removeEmpty(): void {
  log.querySelector('.empty')?.remove();
}

function stickToBottom(): void {
  log.scrollTop = log.scrollHeight;
}

function resizeInput(): void {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
}

function mustGet(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node;
}

declare global {
  interface Window {
    helperbot: import('../../shared/types').HelperBotApi;
  }
}
