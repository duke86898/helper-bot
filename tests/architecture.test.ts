import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', 'release', 'out', 'build', '.git', '.vitest', '.expo', 'web-build']);
const CODE_EXT = /\.(ts|tsx|js|mjs|cjs|html|css|json|md)$/;

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    if (SKIP_DIRS.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    if (name === 'package-lock.json') return [];
    return CODE_EXT.test(name) ? [path] : [];
  });

const files = walk(ROOT);
const read = (file: string): string => readFileSync(file, 'utf8');
const rel = (file: string): string => relative(ROOT, file);
const srcFiles = files.filter((file) => rel(file).startsWith('src/'));

/** Screen-capture API names, assembled so this test does not contain the identifiers it forbids. */
const captureApis = [
  ['desktop', 'Capturer'],
  ['capture', 'Page'],
  ['getUser', 'Media'],
  ['getDisplay', 'Media'],
  ['media', 'Devices'],
  ['getMedia', 'AccessStatus'],
  ['setDisplay', 'MediaRequestHandler'],
  ['capture', 'VisibleTab'],
  ['screen', 'capture'],
  ['CGWindow', 'List'],
  ['CGDisplay', 'CreateImage'],
  ['Screen', 'CaptureKit'],
  ['beginFrame', 'Subscription'],
  ['desktop', 'Capture'],
  ['take', 'Screenshot'],
  ['node-', 'screenshots'],
  ['screenshot-', 'desktop'],
  ['x11', 'grab'],
  ['gdi', 'grab'],
].map((parts) => new RegExp(`\\b${parts.join('')}\\b`, 'i'));

describe('architecture', () => {
  it('fails if a screen-capture API is used anywhere in the codebase', () => {
    const hits = files.flatMap((file) =>
      captureApis.filter((pattern) => pattern.test(read(file))).map((pattern) => `${rel(file)} matches ${pattern}`),
    );
    expect(hits).toEqual([]);
  });

  it('does not ship the walker, calendar, or game-release features', () => {
    expect(existsSync(join(ROOT, 'src/main/modules/companion'))).toBe(false);
    expect(existsSync(join(ROOT, 'src/renderer/companion'))).toBe(false);
    expect(existsSync(join(ROOT, 'src/main/modules/events'))).toBe(false);
    expect(existsSync(join(ROOT, 'src/main/modules/gameReleases'))).toBe(false);
    const feature = [/setIgnoreMouseEvents/, /\bwander\b/, /gameReleases/, /node-ical/, /rawg/i];
    const hits = srcFiles.filter((file) => feature.some((pattern) => pattern.test(read(file)))).map(rel);
    expect(hits).toEqual([]);
    const pkg = JSON.parse(read(join(ROOT, 'package.json'))) as { dependencies?: Record<string, string> };
    expect(pkg.dependencies?.['node-ical']).toBeUndefined();
  });

  it('locks down the widget window and the preload bridge', () => {
    const main = read(join(ROOT, 'src/main/index.ts'));
    expect(main).toMatch(/contextIsolation:\s*true/);
    expect(main).toMatch(/nodeIntegration:\s*false/);
    expect(main).toMatch(/sandbox:\s*true/);
    expect(main).not.toMatch(/contextIsolation:\s*false|nodeIntegration:\s*true|sandbox:\s*false|webSecurity:\s*false|offscreen:\s*true/);
    const preload = read(join(ROOT, 'src/preload/index.ts'));
    expect(preload).toContain('contextBridge.exposeInMainWorld');
    expect(preload).not.toMatch(/nodeIntegration/);
  });

  it('has no insecure webPreferences and renderers avoid HTML injection', () => {
    const bad = srcFiles.filter((file) =>
      /nodeIntegration:\s*true|contextIsolation:\s*false|enableRemoteModule|allowRunningInsecureContent|webviewTag:\s*true/.test(read(file)),
    );
    expect(bad.map(rel)).toEqual([]);
    const rendererTs = srcFiles.filter((file) => file.includes(`${join('src', 'renderer')}`) && file.endsWith('.ts'));
    for (const file of rendererTs) {
      expect(read(file)).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function/);
    }
    for (const file of srcFiles.filter((item) => item.endsWith('.html'))) {
      expect(read(file)).toMatch(/Content-Security-Policy/);
      expect(read(file)).toMatch(/default-src 'none'/);
    }
  });

  it('does not enumerate other applications’ windows', () => {
    const capturer = ['desktop', 'Capturer'].join('');
    const offenders = srcFiles.filter((file) =>
      new RegExp(`RawWindowInfo|WindowSource|listAllowedBrowserWindows|${capturer}`).test(read(file)),
    );
    expect(offenders.map(rel)).toEqual([]);
  });

  it('keeps the privacy module free of config, env, and settings', () => {
    const privacyFiles = srcFiles.filter((file) => file.includes(`${join('src', 'main', 'privacy')}`));
    expect(privacyFiles.length).toBeGreaterThan(0);
    for (const file of privacyFiles) {
      const code = read(file).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(code).not.toMatch(/process\.env|from ['"]\.\.\/config|ConfigStore|settings\.json/);
    }
  });
});
