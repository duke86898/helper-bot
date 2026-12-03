import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import * as electron from 'electron';
import {
  BrowserWindow,
  Menu,
  Notification,
  app,
  globalShortcut,
  screen,
  session,
  shell,
  type MenuItemConstructorOptions,
} from 'electron';
import { AssistantSession } from './assistant/session';
import { ConfigStore, toPublicConfig } from './config';
import { registerIpc } from './ipc';
import { createRegistry } from './modules';
import type { Logger, ModuleContext } from './modules';
import { hardenWebContents, installProcessGuards } from './privacy';
import { resolveAi, createAiClient, type ChatTurn } from './skills/ai';
import { createSkills } from './skills';
import { assertOpenableUrl } from './skills/lib/openPlan';
import { launchApp } from './services/launch';
import { makeId } from './services/ids';
import { NoteBook } from './services/notes';
import { ReminderBook } from './services/reminders';
import { createTray } from './tray';
import { readJsonFile, writeJsonFile } from './storage/jsonFile';
import { DEFAULT_WIDGET_SIZE, sanitizeBounds, type WindowBounds } from './windowState';
import { IPC_EVENT, type HelperBotEvent } from '../shared/types';

const DEV = process.argv.includes('--dev');
const DIST = join(__dirname, '..');
const RENDERER_DIR = join(DIST, 'renderer');
const ASSETS_DIR = join(DIST, 'assets');

const logger: Logger = {
  info: (message, ...rest) => console.log(`[helperbot] ${message}`, ...rest),
  warn: (message, ...rest) => console.warn(`[helperbot] ${message}`, ...rest),
  error: (message, ...rest) => console.error(`[helperbot] ${message}`, ...rest),
};

let mainWindow: BrowserWindow | null = null;
let quitting = false;
let trayAvailable = false;
let userDataDir = '';
let config: ConfigStore | null = null;
let refreshTray: () => void = () => {};
let saveTimer: NodeJS.Timeout | null = null;

if (process.platform === 'win32') app.setAppUserModelId('com.helperbot.desktop');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
  void app.whenReady().then(boot).catch((err: unknown) => {
    logger.error('failed to start', err);
    app.quit();
  });
}

function emit(event: HelperBotEvent): void {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(IPC_EVENT, event);
}

function showWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    if (!app.isReady() || !config) return;
    mainWindow = createWidgetWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function toggleWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible() || !mainWindow.isFocused()) {
    showWindow();
    return;
  }
  mainWindow.hide();
}

function setPinned(pinned: boolean): void {
  config?.update({ widget: { alwaysOnTop: pinned } });
}

function applyPinned(pinned: boolean): void {
  const win = mainWindow;
  if (!win || win.isDestroyed()) return;
  win.setAlwaysOnTop(pinned, 'floating');
  win.setVisibleOnAllWorkspaces(pinned, { visibleOnFullScreen: pinned });
}

function defaultBounds(): WindowBounds {
  const area = screen.getPrimaryDisplay().workArea;
  const width = Math.min(DEFAULT_WIDGET_SIZE.width, Math.max(340, area.width - 48));
  const height = Math.min(DEFAULT_WIDGET_SIZE.height, Math.max(420, area.height - 48));
  return {
    width,
    height,
    x: Math.round(area.x + area.width - width - 24),
    y: Math.round(area.y + Math.max(16, area.height - height - 24)),
  };
}

function boundsOnScreen(bounds: WindowBounds): WindowBounds {
  const visible = screen.getAllDisplays().some((display) => {
    const area = display.workArea;
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;
    return centerX >= area.x && centerX <= area.x + area.width && centerY >= area.y && centerY <= area.y + area.height;
  });
  return visible ? bounds : defaultBounds();
}

function scheduleSave(win: BrowserWindow): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (win.isDestroyed() || !userDataDir) return;
    writeJsonFile(join(userDataDir, 'window-state.json'), win.getBounds());
  }, 200);
}

function createWidgetWindow(): BrowserWindow {
  const saved = sanitizeBounds(readJsonFile(join(userDataDir, 'window-state.json')));
  const bounds = saved ? boundsOnScreen(saved) : defaultBounds();
  const win = new BrowserWindow({
    ...bounds,
    minWidth: 340,
    minHeight: 420,
    show: false,
    frame: false,
    title: 'HelperBot',
    backgroundColor: '#16140f',
    roundedCorners: true,
    autoHideMenuBar: true,
    fullscreenable: false,
    webPreferences: {
      preload: join(DIST, 'preload', 'index.js'),
      contextIsolation: true, // renderer JS cannot touch preload or Electron internals
      nodeIntegration: false, // no Node in the renderer
      sandbox: true,
      webSecurity: true,
      devTools: DEV,
      webviewTag: false,
    },
  });
  hardenWebContents(win.webContents);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  // Close hides to the tray so timers keep running. Quit lives in the tray and the app menu.
  win.on('close', (event) => {
    scheduleSave(win);
    if (!quitting && trayAvailable) {
      event.preventDefault();
      win.hide();
    }
  });
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });
  win.on('move', () => scheduleSave(win));
  win.on('resize', () => scheduleSave(win));
  win.once('ready-to-show', () => {
    applyPinned(config?.get().widget.alwaysOnTop ?? false);
    win.show();
  });
  void win.loadFile(join(RENDERER_DIR, 'widget', 'index.html'));
  if (DEV) win.webContents.openDevTools({ mode: 'detach' });
  return win;
}

function installMenu(): void {
  const template: MenuItemConstructorOptions[] = [
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' as const }] : []),
    { role: 'editMenu' },
    {
      label: 'Window',
      submenu: [
        { label: 'Show HelperBot', click: () => showWindow() },
        { label: 'Hide HelperBot', click: () => mainWindow?.hide() },
        {
          label: 'Pin on Top',
          type: 'checkbox',
          checked: config?.get().widget.alwaysOnTop ?? false,
          click: (item) => setPinned(item.checked),
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function registerShortcut(accelerator: string): void {
  try {
    const ok = globalShortcut.register(accelerator, () => toggleWindow());
    if (!ok) logger.warn(`shortcut ${accelerator} is already taken; use the tray icon`);
  } catch (err) {
    logger.warn('shortcut unavailable', err);
  }
}

async function boot(): Promise<void> {
  // The app never needs camera, microphone, or display capture. Deny every permission.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  installProcessGuards(electron, session.defaultSession);

  userDataDir = app.getPath('userData');
  config = new ConfigStore({
    userDataDir,
    envFiles: [join(userDataDir, '.env'), join(app.getAppPath(), '.env'), join(process.cwd(), '.env')],
    env: process.env,
  });
  const store = config;

  const notes = new NoteBook(join(userDataDir, 'notes.json'), makeId, () => Date.now());
  notes.load();
  const reminders = new ReminderBook(join(userDataDir, 'reminders.json'), makeId, () => Date.now());
  reminders.load();

  const ai = {
    get enabled(): boolean {
      return resolveAi(store.get().ai).enabled;
    },
    get label(): string {
      return resolveAi(store.get().ai).label;
    },
    answer(input: string, history: readonly ChatTurn[]): Promise<string> {
      return createAiClient(store.get().ai).answer(input, history);
    },
  };

  const assistant = new AssistantSession({
    skills: createSkills(),
    context: () => ({
      now: () => new Date(),
      notes,
      reminders,
      clipboard: {
        readText: () => electron.clipboard.readText(),
        writeText: (text: string) => electron.clipboard.writeText(text),
        clear: () => electron.clipboard.clear(),
      },
      openUrl: async (url: string) => {
        const safe = assertOpenableUrl(url);
        await shell.openExternal(safe.toString());
      },
      openPath: async (path: string) => {
        const error = await shell.openPath(path);
        if (error) throw new Error(error);
      },
      openApp: (name: string) => launchApp(process.platform, name),
      platform: process.platform,
      homeDir: homedir(),
      exists: (path: string) => existsSync(path),
      get searchEngine() {
        return store.get().widget.searchEngine;
      },
      ai,
      history: [],
    }),
    now: () => Date.now(),
    ids: () => `m${makeId()}`,
    file: join(userDataDir, 'history.json'),
  });
  assistant.load();

  const registry = createRegistry(reminders);
  registerIpc({
    getWindow: () => mainWindow,
    session: assistant,
    config: store,
  });

  installMenu();
  mainWindow = createWidgetWindow();

  try {
    const tray = createTray({
      assetsDir: ASSETS_DIR,
      isPinned: () => store.get().widget.alwaysOnTop,
      setPinned,
      toggleWindow,
      showWindow,
      quit: () => app.quit(),
    });
    refreshTray = tray.refresh;
    trayAvailable = true;
  } catch (err) {
    logger.warn('tray unavailable; closing the window will quit the app', err);
  }

  store.onChange((next) => {
    applyPinned(next.widget.alwaysOnTop);
    refreshTray();
    installMenu();
    emit({ type: 'config:updated', config: toPublicConfig(next, process.platform) });
  });

  const moduleCtx: ModuleContext = {
    logger,
    now: () => Date.now(),
    services: {
      showNotification: ({ title, body }) => {
        if (Notification.isSupported()) new Notification({ title, body }).show();
      },
    },
    onFired: (item) => {
      const text = item.kind === 'timer' ? `Timer done — ${item.label}` : `Reminder — ${item.label}`;
      emit({ type: 'chat:message', message: assistant.pushAssistant(text) });
    },
  };
  await registry.startAll(moduleCtx);
  registerShortcut(store.get().shortcut);

  app.on('activate', () => showWindow());
  app.on('before-quit', () => {
    quitting = true;
  });
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    void registry.stopAll();
  });
  app.on('window-all-closed', () => {
    if (!trayAvailable && process.platform !== 'darwin') app.quit();
  });
}
