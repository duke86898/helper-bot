import type { SecretStore } from '../engine/settings';

/**
 * Browsers have no keychain. The website keeps the key in this browser's storage
 * so a home-screen shortcut still remembers it. The installed apps use the keychain.
 */
export function deviceSecretStore(): SecretStore {
  const storage = (): Storage | null => {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  };
  return {
    async get(key) {
      return storage()?.getItem(key) ?? null;
    },
    async set(key, value) {
      const bin = storage();
      if (!bin) throw new Error('This browser cannot store a key.');
      bin.setItem(key, value);
    },
    async remove(key) {
      storage()?.removeItem(key);
    },
  };
}
