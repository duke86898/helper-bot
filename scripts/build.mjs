// Bundles main, preload and the widget renderer with esbuild and copies static files into dist/.
// Type checking is a separate step: `npm run typecheck` (tsc --noEmit).
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

const common = { bundle: true, sourcemap: true, logLevel: 'info', target: 'node20' };

await build({
  ...common,
  entryPoints: [resolve(root, 'src/main/index.ts')],
  outfile: resolve(dist, 'main/index.js'),
  platform: 'node',
  format: 'cjs',
  external: ['electron'],
});

await build({
  ...common,
  entryPoints: [resolve(root, 'src/preload/index.ts')],
  outfile: resolve(dist, 'preload/index.js'),
  platform: 'node',
  format: 'cjs',
  external: ['electron'],
});

await build({
  ...common,
  target: 'chrome128',
  entryPoints: { 'renderer/widget/app': resolve(root, 'src/renderer/widget/app.ts') },
  outdir: dist,
  platform: 'browser',
  format: 'iife',
});

await cp(resolve(root, 'src/renderer/widget/index.html'), resolve(dist, 'renderer/widget/index.html'));
await cp(resolve(root, 'src/renderer/widget/styles.css'), resolve(dist, 'renderer/widget/styles.css'));
await cp(resolve(root, 'assets'), resolve(dist, 'assets'), { recursive: true });
console.log('HelperBot build complete -> dist/');
