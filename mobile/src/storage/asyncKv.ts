import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Kv } from '../engine/files';

/** Notes, reminders, and the chat transcript. API keys never go here. */
export const asyncKv: Kv = {
  get: (key) => AsyncStorage.getItem(key),
  set: (key, value) => AsyncStorage.setItem(key, value).then(() => undefined),
};
