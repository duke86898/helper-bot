import * as SecureStore from 'expo-secure-store';
import type { SecretStore } from '../engine/settings';

/** API keys live in the system keychain. They are not written into notes or chat files. */
export function deviceSecretStore(): SecretStore {
  const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
  return {
    get: (key) => SecureStore.getItemAsync(key, options),
    set: (key, value) => SecureStore.setItemAsync(key, value, options),
    remove: (key) => SecureStore.deleteItemAsync(key, options),
  };
}
