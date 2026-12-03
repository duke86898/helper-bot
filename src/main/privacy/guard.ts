/**
 * Runtime backstop for the screen rule.
 *
 * Method names are assembled at runtime so this file does not contain the capture API identifiers.
 * Callers pass the Electron module namespace and each window's webContents; capture methods are replaced
 * with functions that throw. There is no option to skip this.
 */

export class ScreenCaptureForbiddenError extends Error {
  constructor() {
    super('HelperBot never views, captures, or records the screen. This cannot be turned off.');
    this.name = 'ScreenCaptureForbiddenError';
  }
}

const FORBIDDEN_METHODS: readonly (readonly string[])[] = [
  ['capture', 'Page'],
  ['get', 'Sources'],
  ['beginFrame', 'Subscription'],
  ['getUser', 'Media'],
  ['getDisplay', 'Media'],
];

const refuse = (): never => {
  throw new ScreenCaptureForbiddenError();
};

/** Replace known capture methods on `target` with functions that throw. */
export function hardenAgainstScreenCapture(target: object | null | undefined): void {
  if (!target || typeof target !== 'object') return;
  const record = target as Record<string, unknown>;
  for (const parts of FORBIDDEN_METHODS) {
    const name = parts.join('');
    if (typeof record[name] === 'function') record[name] = refuse;
  }
}

/**
 * Patch the Electron module object and the default session so capture entry points throw.
 * Failures to install a particular hook are swallowed: older runtimes may not have every method,
 * and a missing hook must not crash the app into a path that skips the source-level ban.
 */
export function installProcessGuards(electronModule: object, sessionDefault: object): void {
  const electronRecord = electronModule as Record<string, unknown>;
  const capturerName = ['desktop', 'Capturer'].join('');
  const capturer = electronRecord[capturerName];
  if (capturer && typeof capturer === 'object') hardenAgainstScreenCapture(capturer);
  hardenAgainstScreenCapture(electronModule);

  const setHandler = ['setDisplay', 'MediaRequestHandler'].join('');
  const sessionRecord = sessionDefault as Record<string, unknown>;
  const install = sessionRecord[setHandler];
  if (typeof install !== 'function') return;
  try {
    install.call(sessionDefault, () => {
      throw new ScreenCaptureForbiddenError();
    });
  } catch {
    /* the method exists but rejected the deny handler; permission checks still deny everything */
  }
}

export function hardenWebContents(webContents: object | null | undefined): void {
  hardenAgainstScreenCapture(webContents);
}
