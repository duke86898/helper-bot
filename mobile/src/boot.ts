import { Platform } from 'react-native';
import type { ChatMessage, SearchEngine } from '../../src/shared/types';
import { backgroundTimerNote } from './copy';
import { bindFilePersistence, hydrateFiles } from './engine/files';
import { Host } from './engine/host';
import { createNotifier } from './engine/notify';
import { loadPhoneSettings, savePhoneSettings, type PhoneSettings } from './engine/settings';
import { deviceBridge } from './notifications/deviceBridge';
import { createClipboard } from './platform/clipboard';
import { openExternalUrl } from './platform/openUrl';
import { asyncKv } from './storage/asyncKv';
import { deviceSecretStore } from './storage/deviceStore';

export interface AppSnapshot {
  ready: boolean;
  error: string | null;
  messages: ChatMessage[];
  aiLabel: string;
  searchEngine: SearchEngine;
  platformNote: string | null;
}

const listeners = new Set<() => void>();
let host: Host | null = null;
let settings: PhoneSettings | null = null;
let hydrated = false;
let persistenceBound = false;
let starting: Promise<void> | null = null;

let snapshot: AppSnapshot = {
  ready: false,
  error: null,
  messages: [],
  aiLabel: 'Local skills',
  searchEngine: 'duckduckgo',
  platformNote: backgroundTimerNote(Platform.OS),
};

export function subscribeApp(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot(): AppSnapshot {
  return snapshot;
}

function publish(next: AppSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener();
}

function refresh(): void {
  publish({
    ready: host !== null,
    error: null,
    messages: host ? host.messages() : [],
    aiLabel: host ? host.aiLabel() : 'Local skills',
    searchEngine: host ? host.getSearchEngine() : 'duckduckgo',
    platformNote: backgroundTimerNote(Platform.OS),
  });
}

export function bootApp(): Promise<void> {
  if (host) return Promise.resolve();
  if (!starting) starting = start().finally(() => {
    starting = null;
  });
  return starting;
}

async function start(): Promise<void> {
  try {
    if (!hydrated) {
      await hydrateFiles(asyncKv);
      hydrated = true;
    }
    if (!persistenceBound) {
      bindFilePersistence(asyncKv);
      persistenceBound = true;
    }
    settings = await loadPhoneSettings(deviceSecretStore());
    const clipboard = createClipboard();
    const platform = Platform.OS === 'ios' ? 'darwin' : Platform.OS === 'android' ? 'android' : 'linux';
    const next = new Host({
      notifier: createNotifier(deviceBridge(), () => Date.now()),
      clipboard: clipboard.port,
      refreshClipboard: clipboard.refresh,
      openUrl: openExternalUrl,
      platform,
      ai: settings.ai,
      searchEngine: settings.searchEngine,
      onChange: refresh,
    });
    host = next;
    next.start();
    refresh();
  } catch (err) {
    publish({
      ...snapshot,
      ready: false,
      error: err instanceof Error ? err.message : 'HelperBot could not start.',
    });
  }
}

export function currentSettings(): PhoneSettings | null {
  if (!settings) return null;
  return { searchEngine: settings.searchEngine, ai: { ...settings.ai } };
}

export async function submitText(text: string): Promise<void> {
  if (!host) throw new Error('HelperBot is not ready yet.');
  await host.submit(text);
}

export function clearChat(): void {
  host?.clear();
}

export async function saveSettings(next: PhoneSettings): Promise<void> {
  const store = deviceSecretStore();
  try {
    await savePhoneSettings(store, next);
    settings = await loadPhoneSettings(store);
  } catch {
    throw new Error('Could not save those settings on this device.');
  }
  host?.updateSettings(settings.ai, settings.searchEngine);
}
