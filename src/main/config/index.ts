import { parse as parseDotenv } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AppConfig } from './schema';
import {
  DEFAULT_CONFIG,
  mergeConfig,
  sanitizeSettings,
  settingsFromEnv,
  toPublicConfig,
  type EnvPatch,
  type SettingsPatch,
} from './schema';
import { writeJsonFile, readJsonFile } from '../storage/jsonFile';

export {
  DEFAULT_CONFIG,
  DEFAULT_SHORTCUT,
  formatShortcut,
  mergeConfig,
  sanitizeSettings,
  settingsFromEnv,
  toPublicConfig,
  validShortcut,
} from './schema';
export type { AppConfig, EnvPatch, SettingsPatch } from './schema';

export interface ConfigStoreOptions {
  /** Electron's app.getPath('userData'). settings.json lives here. */
  userDataDir: string;
  /** Candidate .env files, lowest precedence first. Missing files are fine. */
  envFiles?: string[];
  /** Usually process.env. Wins over .env files. */
  env?: Record<string, string | undefined>;
}

/**
 * Typed configuration.
 * Precedence (low -> high): built-in defaults < .env files < process environment < user settings JSON.
 * API keys stay in the environment layer and are never written to settings.json.
 *
 * This module knows nothing about the privacy rule, and there is deliberately no key for it.
 */
export class ConfigStore {
  readonly settingsPath: string;
  private readonly envPatch: EnvPatch;
  private userSettings: SettingsPatch;
  private current: AppConfig;
  private listeners = new Set<(config: AppConfig) => void>();

  constructor(private readonly opts: ConfigStoreOptions) {
    this.settingsPath = join(opts.userDataDir, 'settings.json');
    const merged: Record<string, string> = {};
    for (const file of opts.envFiles ?? []) {
      if (!existsSync(file)) continue;
      try {
        Object.assign(merged, parseDotenv(readFileSync(file, 'utf8')));
      } catch {
        /* unreadable .env: ignore */
      }
    }
    for (const [key, value] of Object.entries(opts.env ?? {})) {
      if (typeof value === 'string' && value !== '') merged[key] = value;
    }
    this.envPatch = settingsFromEnv(merged);
    this.userSettings = this.readSettingsFile();
    this.current = this.compute();
  }

  get(): AppConfig {
    return this.current;
  }

  onChange(listener: (config: AppConfig) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Validates `patch`, persists the user-changeable part, and returns the new effective config. */
  update(patch: unknown): AppConfig {
    const clean = sanitizeSettings(patch);
    this.userSettings = {
      widget: { ...this.userSettings.widget, ...clean.widget },
      ai: { ...this.userSettings.ai, ...clean.ai },
    };
    this.writeSettingsFile();
    this.current = this.compute();
    for (const listener of this.listeners) listener(this.current);
    return this.current;
  }

  private compute(): AppConfig {
    return mergeConfig(mergeConfig(structuredClone(DEFAULT_CONFIG) as AppConfig, this.envPatch), this.userSettings);
  }

  private readSettingsFile(): SettingsPatch {
    return sanitizeSettings(readJsonFile(this.settingsPath));
  }

  private writeSettingsFile(): void {
    writeJsonFile(this.settingsPath, this.userSettings);
  }
}
