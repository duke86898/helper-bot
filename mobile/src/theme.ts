import { Platform, type ColorSchemeName } from 'react-native';

export interface Palette {
  bg: string;
  raise: string;
  ink: string;
  muted: string;
  line: string;
  gold: string;
  user: string;
  input: string;
  placeholder: string;
  assistant: string;
  sendBg: string;
  sendInk: string;
}

export const dark: Palette = {
  bg: '#16140f',
  raise: '#221e17',
  ink: '#f6f1e7',
  muted: '#b3a894',
  line: 'rgba(244, 214, 170, 0.16)',
  gold: '#e4b15a',
  user: '#3a3124',
  input: '#100e0b',
  placeholder: '#7d7466',
  assistant: 'rgba(255, 255, 255, 0.04)',
  sendBg: '#e4b15a',
  sendInk: '#2a1d0a',
};

export const light: Palette = {
  bg: '#f6f1e7',
  raise: '#fffaf3',
  ink: '#241c12',
  muted: '#6f6254',
  line: 'rgba(36, 28, 18, 0.12)',
  gold: '#8d5e12',
  user: '#efe0c8',
  input: '#fffdf8',
  placeholder: '#8a7b6a',
  assistant: '#fffdf8',
  sendBg: '#e4b15a',
  sendInk: '#2a1d0a',
};

export function paletteFor(scheme: ColorSchemeName | null | undefined): Palette {
  return scheme === 'light' ? light : dark;
}

export const serif = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia',
});
