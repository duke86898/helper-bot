import { useEffect, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Pressable, Text, useColorScheme, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { bootApp, getSnapshot, subscribeApp } from './src/boot';
import { installWebApp } from './src/platform/pwa';
import { paletteFor, serif } from './src/theme';
import { ChatScreen } from './src/ui/ChatScreen';
import { SettingsScreen } from './src/ui/SettingsScreen';

export default function App() {
  const scheme = useColorScheme();
  const palette = paletteFor(scheme);
  const snapshot = useSyncExternalStore(subscribeApp, getSnapshot, getSnapshot);
  const [screen, setScreen] = useState<'chat' | 'settings'>('chat');

  useEffect(() => {
    installWebApp();
    void bootApp();
  }, []);

  let body;
  if (snapshot.error) {
    body = (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12 }}>
        <Text style={{ fontFamily: serif, fontSize: 28, color: palette.ink }}>HelperBot</Text>
        <Text style={{ color: palette.muted, fontSize: 16, lineHeight: 22 }}>{snapshot.error}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={() => void bootApp()}
          style={{ alignSelf: 'flex-start', backgroundColor: palette.sendBg, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 12 }}
        >
          <Text style={{ color: palette.sendInk, fontWeight: '700' }}>Try again</Text>
        </Pressable>
      </View>
    );
  } else if (!snapshot.ready) {
    body = (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
        <ActivityIndicator color={palette.gold} />
        <Text style={{ color: palette.muted, fontSize: 16 }}>Starting HelperBot…</Text>
      </View>
    );
  } else if (screen === 'settings') {
    body = <SettingsScreen palette={palette} onClose={() => setScreen('chat')} />;
  } else {
    body = <ChatScreen palette={palette} snapshot={snapshot} onOpenSettings={() => setScreen('settings')} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <SafeAreaView style={{ flex: 1, backgroundColor: palette.bg }} edges={['top', 'left', 'right']}>
        {body}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
