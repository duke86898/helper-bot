import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', 'web-build', '.expo', '.git']);
const CODE_EXT = /\.(ts|tsx|js|mjs|cjs|html|css|json|md)$/;

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    if (SKIP_DIRS.has(name) || name === 'package-lock.json') return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return CODE_EXT.test(name) ? [path] : [];
  });

const files = walk(ROOT);
const read = (file: string): string => readFileSync(file, 'utf8');
const rel = (file: string): string => relative(ROOT, file);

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
  ['expo-screen-', 'capture'],
  ['react-native-', 'view-shot'],
  ['react-native-', 'screenshot'],
  ['expo-', 'camera'],
  ['MEDIA_', 'PROJECTION'],
].map((parts) => parts.join(''));

describe('phone privacy', () => {
  it('fails if a screen-capture API or package is used in mobile/', () => {
    const hits = files.flatMap((file) =>
      captureApis.filter((name) => read(file).includes(name)).map((name) => `${rel(file)} contains ${name}`),
    );
    expect(hits).toEqual([]);
    const pkg = JSON.parse(read(join(ROOT, 'package.json'))) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const names = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})];
    expect(names.filter((name) => captureApis.some((banned) => name.includes(banned)))).toEqual([]);
  });

  it('does not build HTML or evaluate strings in the phone UI', () => {
    const ui = files.filter((file) => file.endsWith('.tsx') || file.includes(`${join('src', 'ui')}`));
    expect(ui.length).toBeGreaterThan(0);
    for (const file of ui) {
      expect(read(file)).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function/);
    }
  });
});
