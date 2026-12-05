import { readFileSync } from 'fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createExpoConfig } from '../app.config';

const ROOT = join(__dirname, '..');

describe('store and website config', () => {
  it('uses the store ids and a home-screen website', () => {
    const saved = process.env.GITHUB_PAGES;
    try {
      delete process.env.GITHUB_PAGES;
      const local = createExpoConfig();
      expect(local.ios?.bundleIdentifier).toBe('com.judsonlumber.helperbot');
      expect(local.android?.package).toBe('com.judsonlumber.helperbot');
      expect(local.android?.blockedPermissions).toEqual(
        expect.arrayContaining(['android.permission.CAMERA', 'android.permission.RECORD_AUDIO']),
      );
      expect(local.web?.display).toBe('standalone');
      expect(local.web?.output).toBe('single');
      expect(local.experiments?.baseUrl).toBeUndefined();
      expect(JSON.stringify(local.plugins)).toContain('enableRemoteNotifications');
      expect(JSON.stringify(local.plugins)).toContain('false');
      process.env.GITHUB_PAGES = 'true';
      expect(createExpoConfig().experiments?.baseUrl).toBe('/helper-bot');
    } finally {
      if (saved === undefined) delete process.env.GITHUB_PAGES;
      else process.env.GITHUB_PAGES = saved;
    }
  });

  it('has production store profiles for iOS and Android', () => {
    const eas = JSON.parse(readFileSync(join(ROOT, 'eas.json'), 'utf8')) as {
      build: { production: { distribution: string; ios: { distribution: string }; android: { buildType: string } } };
      submit: { production: { ios: unknown; android: unknown } };
    };
    expect(eas.build.production.distribution).toBe('store');
    expect(eas.build.production.ios.distribution).toBe('store');
    expect(eas.build.production.android.buildType).toBe('app-bundle');
    expect(eas.submit.production.ios).toBeTruthy();
    expect(eas.submit.production.android).toBeTruthy();
  });

  it('points the phone bundle at the in-memory file shims', () => {
    const metro = readFileSync(join(ROOT, 'metro.config.js'), 'utf8');
    expect(metro).toContain('shims/fs.ts');
    expect(metro).toContain('shims/path.ts');
    expect(metro).toContain('node:fs');
    expect(metro).toContain('node:path');
  });

  it('publishes the website from GitHub Actions on main', () => {
    const workflow = readFileSync(join(ROOT, '../.github/workflows/pages.yml'), 'utf8');
    expect(workflow).toMatch(/branches:\s*\[main\]/);
    expect(workflow).toContain('github-pages');
    expect(workflow).toContain('expo export --platform web');
    expect(workflow).toContain('GITHUB_PAGES');
    expect(workflow).toContain('actions/deploy-pages');
  });
});
