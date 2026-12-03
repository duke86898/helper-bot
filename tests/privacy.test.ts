import { describe, expect, it } from 'vitest';
import * as privacy from '../src/main/privacy';
import {
  PRIVACY_RULE,
  PRIVATE_REFUSAL,
  SCREEN_REFUSAL,
  ScreenCaptureForbiddenError,
  describePrivacyRule,
  hardenAgainstScreenCapture,
  installProcessGuards,
  isPrivateBrowsingLaunch,
  isScreenCaptureAppName,
  isScreenOrWindowReadRequest,
} from '../src/main/privacy';

describe('privacy rule', () => {
  it('is frozen, not configurable, and forbids screen access and private windows', () => {
    expect(Object.isFrozen(PRIVACY_RULE)).toBe(true);
    expect(Object.isFrozen(PRIVACY_RULE.privateLaunchPatterns)).toBe(true);
    expect(PRIVACY_RULE.configurable).toBe(false);
    expect(PRIVACY_RULE.screenViewing).toBe('forbidden');
    expect(PRIVACY_RULE.otherAppWindows).toBe('forbidden');
    expect(PRIVACY_RULE.privateBrowserWindows).toBe('forbidden');
    expect(() => {
      (PRIVACY_RULE as { configurable: boolean }).configurable = true;
    }).toThrow();
    expect(() => {
      (PRIVACY_RULE.privateLaunchPatterns as RegExp[]).pop();
    }).toThrow();
    const described = describePrivacyRule();
    expect(described.configurable).toBe(false);
    expect(described.screenViewing).toBe('forbidden');
  });

  it('exports no setter, toggle, or bypass', () => {
    const names = Object.keys(privacy);
    expect(names.filter((name) => /^(set|enable|disable|toggle|allow|bypass|override|configure|unlock|turnoff)/i.test(name))).toEqual([]);
    expect(names.filter((name) => /disable|bypass|override|unsafe/i.test(name))).toEqual([]);
  });

  it('classifiers take only the utterance', () => {
    expect(isScreenOrWindowReadRequest.length).toBe(1);
    expect(isPrivateBrowsingLaunch.length).toBe(1);
    expect(isScreenCaptureAppName.length).toBe(1);
  });

  it('does not change its answer when environment variables are set', () => {
    const input = 'open chrome --incognito';
    const before = isPrivateBrowsingLaunch(input);
    const keys = ['HELPERBOT_PRIVACY', 'HELPERBOT_ALLOW_PRIVATE', 'ALLOW_INCOGNITO', 'DEBUG', 'NODE_ENV'];
    const saved = keys.map((key) => process.env[key]);
    try {
      for (const key of keys) process.env[key] = key === 'NODE_ENV' ? 'development' : '1';
      expect(isPrivateBrowsingLaunch(input)).toBe(before);
      expect(isPrivateBrowsingLaunch(input)).toBe(true);
      expect(isScreenOrWindowReadRequest("what's on my screen")).toBe(true);
    } finally {
      keys.forEach((key, index) => {
        const value = saved[index];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });
});

describe('screen and private-window requests', () => {
  it.each([
    "what's on my screen",
    'what is on the desktop',
    'take a screenshot',
    'please capture my screen',
    'record the desktop',
    'read my screen',
    'list open windows',
    'list my windows',
    'show the active window',
    'look at my screen',
    'which window is focused',
  ])('blocks screen or window reads: %s', (input) => {
    expect(isScreenOrWindowReadRequest(input)).toBe(true);
    expect(SCREEN_REFUSAL).toMatch(/isn’t a setting|isn't a setting/);
  });

  it('lets notes and searches mention the topic', () => {
    expect(isScreenOrWindowReadRequest('note ideas for a screenshot essay')).toBe(false);
    expect(isScreenOrWindowReadRequest('search how screenshots work')).toBe(false);
    expect(isScreenOrWindowReadRequest('time')).toBe(false);
    expect(isScreenOrWindowReadRequest('remind me to clean the windows')).toBe(false);
  });

  it.each([
    'open chrome --incognito',
    'open Firefox --private-window',
    'open edge inprivate',
    'launch a private window',
    'open private browsing',
    'open tor browser',
    'ouvrir navigation privée',
    'open modo incognito',
    'open シークレット',
  ])('blocks private browsing launches: %s', (input) => {
    expect(isPrivateBrowsingLaunch(input)).toBe(true);
    expect(PRIVATE_REFUSAL.length).toBeGreaterThan(10);
  });

  it('does not treat a normal page, app, or note as a private window', () => {
    expect(isPrivateBrowsingLaunch('open https://en.wikipedia.org/wiki/Incognito')).toBe(false);
    expect(isPrivateBrowsingLaunch('open Safari')).toBe(false);
    expect(isPrivateBrowsingLaunch('open Private Internet Access')).toBe(false);
    expect(isPrivateBrowsingLaunch('note private equity reading')).toBe(false);
  });

  it('recognizes capture-tool app names', () => {
    expect(isScreenCaptureAppName('Screenshot')).toBe(true);
    expect(isScreenCaptureAppName('Snipping Tool')).toBe(true);
    expect(isScreenCaptureAppName('Safari')).toBe(false);
    expect(isScreenCaptureAppName('Notes')).toBe(false);
  });
});

describe('runtime capture guard', () => {
  it('replaces capture methods with a throw', () => {
    const page = ['capture', 'Page'].join('');
    const sources = ['get', 'Sources'].join('');
    const fake = {
      [page]: () => 'pixels',
      [sources]: () => ['screen'],
      innocent: () => 'ok',
    };
    hardenAgainstScreenCapture(fake);
    expect(() => (fake as Record<string, () => unknown>)[page]?.()).toThrow(ScreenCaptureForbiddenError);
    expect(() => (fake as Record<string, () => unknown>)[sources]?.()).toThrow(ScreenCaptureForbiddenError);
    expect(fake.innocent()).toBe('ok');
  });

  it('installs a deny handler on a session-shaped object', () => {
    const capturer = ['desktop', 'Capturer'].join('');
    const method = ['get', 'Sources'].join('');
    const handler = ['setDisplay', 'MediaRequestHandler'].join('');
    let installed = false;
    const electronModule = { [capturer]: { [method]: () => 'pixels' } };
    const session = {
      [handler](callback: () => void) {
        installed = true;
        expect(typeof callback).toBe('function');
      },
    };
    installProcessGuards(electronModule, session);
    expect(installed).toBe(true);
    expect(() => (electronModule[capturer] as Record<string, () => unknown>)[method]?.()).toThrow(ScreenCaptureForbiddenError);
  });
});
