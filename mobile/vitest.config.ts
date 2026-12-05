import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
  resolve: {
    alias: {
      'node:fs': path.resolve(__dirname, 'shims/fs.ts'),
      'node:path': path.resolve(__dirname, 'shims/path.ts'),
    },
  },
});
