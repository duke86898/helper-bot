import type { ExpoConfig } from 'expo/config';

const BUNDLE_ID = 'com.judsonlumber.helperbot';

/**
 * Store listing and Expo config.
 * Change `BUNDLE_ID` if this app should use a different iOS or Android id.
 * GitHub Pages publishes under /helper-bot, so the website build sets that base path.
 */
export function createExpoConfig(): ExpoConfig {
  const pages = process.env.GITHUB_PAGES === 'true';
  return {
    name: 'HelperBot',
    slug: 'helperbot',
    version: '0.1.0',
    description: 'A small helper for reminders, notes, calculations, and everyday questions. It never looks at your screen.',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    scheme: 'helperbot',
    ios: {
      bundleIdentifier: BUNDLE_ID,
      supportsTablet: true,
      buildNumber: '1',
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: BUNDLE_ID,
      versionCode: 1,
      softwareKeyboardLayoutMode: 'resize',
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#16140f',
      },
      blockedPermissions: ['android.permission.CAMERA', 'android.permission.RECORD_AUDIO'],
    },
    web: {
      bundler: 'metro',
      output: 'single',
      favicon: './assets/favicon.png',
      name: 'HelperBot',
      shortName: 'HelperBot',
      description: 'Reminders, notes, math, and everyday questions. HelperBot never looks at your screen.',
      lang: 'en',
      display: 'standalone',
      startUrl: '.',
      scope: '.',
      themeColor: '#16140f',
      backgroundColor: '#16140f',
      orientation: 'portrait',
      splash: {
        image: './assets/splash-icon.png',
        backgroundColor: '#16140f',
        resizeMode: 'contain',
      },
    },
    plugins: [
      'expo-status-bar',
      'expo-secure-store',
      [
        'expo-splash-screen',
        {
          backgroundColor: '#16140f',
          image: './assets/splash-icon.png',
          imageWidth: 180,
          dark: {
            backgroundColor: '#16140f',
            image: './assets/splash-icon.png',
          },
        },
      ],
      [
        'expo-notifications',
        {
          icon: './assets/notification-icon.png',
          color: '#e4b15a',
          defaultChannel: 'default',
          enableRemoteNotifications: false,
        },
      ],
    ],
    ...(pages ? { experiments: { baseUrl: '/helper-bot' } } : {}),
  };
}

export default createExpoConfig;
