import { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AiProviderChoice } from '../../../src/main/skills/ai';
import type { SearchEngine } from '../../../src/shared/types';
import { clearChat, currentSettings, saveSettings } from '../boot';
import { keyStorageNote } from '../copy';
import {
  DEFAULT_ANTHROPIC_MODEL,
  DEFAULT_OPENAI_MODEL,
  type PhoneSettings,
} from '../engine/settings';
import type { Palette } from '../theme';
import { serif } from '../theme';

const PROVIDERS: { id: AiProviderChoice; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'off', label: 'Off' },
];

export function SettingsScreen({ palette, onClose }: { palette: Palette; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(palette), [palette]);
  const initial = currentSettings();
  const [provider, setProvider] = useState<AiProviderChoice>(initial?.ai.provider ?? 'auto');
  const [openaiKey, setOpenaiKey] = useState(initial?.ai.openaiApiKey ?? '');
  const [anthropicKey, setAnthropicKey] = useState(initial?.ai.anthropicApiKey ?? '');
  const [openaiModel, setOpenaiModel] = useState(initial?.ai.openaiModel ?? DEFAULT_OPENAI_MODEL);
  const [anthropicModel, setAnthropicModel] = useState(initial?.ai.anthropicModel ?? DEFAULT_ANTHROPIC_MODEL);
  const [searchEngine, setSearchEngine] = useState<SearchEngine>(initial?.searchEngine ?? 'duckduckgo');
  const [showOpenai, setShowOpenai] = useState(false);
  const [showAnthropic, setShowAnthropic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function done(): Promise<void> {
    if (!initial || saving) return;
    setSaving(true);
    setError(null);
    const next: PhoneSettings = {
      searchEngine,
      ai: {
        ...initial.ai,
        provider,
        openaiApiKey: openaiKey,
        anthropicApiKey: anthropicKey,
        openaiModel: openaiModel.trim() || DEFAULT_OPENAI_MODEL,
        anthropicModel: anthropicModel.trim() || DEFAULT_ANTHROPIC_MODEL,
      },
    };
    try {
      await saveSettings(next);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save those settings.');
      setSaving(false);
    }
  }

  function confirmClear(): void {
    Alert.alert('Clear the conversation?', 'Notes and reminders stay on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => clearChat() },
    ]);
  }

  if (!initial) {
    return (
      <View style={styles.fill}>
        <Text style={styles.body}>Settings are not ready yet.</Text>
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Settings
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Done"
          onPress={() => void done()}
          style={styles.done}
        >
          <Text style={styles.doneText}>{saving ? 'Saving…' : 'Done'}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 24) }]} keyboardShouldPersistTaps="handled">
        <Text style={styles.body}>
          Paste a key if you want answers to free-form questions. Timers, notes, and math work without one. {keyStorageNote(Platform.OS)}
        </Text>
        <Text style={styles.section}>AI</Text>
        <View style={styles.row}>
          {PROVIDERS.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: provider === item.id }}
              onPress={() => setProvider(item.id)}
              style={[styles.choice, provider === item.id && styles.choiceOn]}
            >
              <Text style={[styles.choiceText, provider === item.id && styles.choiceTextOn]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>OpenAI key</Text>
        <View style={styles.secretRow}>
          <TextInput
            value={openaiKey}
            onChangeText={setOpenaiKey}
            secureTextEntry={!showOpenai}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            placeholder="Paste your OpenAI key"
            placeholderTextColor={palette.placeholder}
            style={[styles.input, styles.secretInput]}
            accessibilityLabel="OpenAI API key"
          />
          <Pressable accessibilityRole="button" accessibilityLabel={showOpenai ? 'Hide OpenAI key' : 'Show OpenAI key'} onPress={() => setShowOpenai((value) => !value)} style={styles.show}>
            <Text style={styles.showText}>{showOpenai ? 'Hide' : 'Show'}</Text>
          </Pressable>
        </View>
        <Text style={styles.label}>OpenAI model</Text>
        <TextInput
          value={openaiModel}
          onChangeText={setOpenaiModel}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
          accessibilityLabel="OpenAI model"
        />
        <Text style={styles.label}>Anthropic key</Text>
        <View style={styles.secretRow}>
          <TextInput
            value={anthropicKey}
            onChangeText={setAnthropicKey}
            secureTextEntry={!showAnthropic}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="none"
            placeholder="Paste your Anthropic key"
            placeholderTextColor={palette.placeholder}
            style={[styles.input, styles.secretInput]}
            accessibilityLabel="Anthropic API key"
          />
          <Pressable accessibilityRole="button" accessibilityLabel={showAnthropic ? 'Hide Anthropic key' : 'Show Anthropic key'} onPress={() => setShowAnthropic((value) => !value)} style={styles.show}>
            <Text style={styles.showText}>{showAnthropic ? 'Hide' : 'Show'}</Text>
          </Pressable>
        </View>
        <Text style={styles.label}>Anthropic model</Text>
        <TextInput
          value={anthropicModel}
          onChangeText={setAnthropicModel}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
          accessibilityLabel="Anthropic model"
        />
        <Text style={styles.hint}>Leave a key blank and press Done to remove it.</Text>
        <Text style={styles.section}>Search</Text>
        <View style={styles.row}>
          {(
            [
              ['duckduckgo', 'DuckDuckGo'],
              ['google', 'Google'],
            ] as const
          ).map(([id, label]) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected: searchEngine === id }}
              onPress={() => setSearchEngine(id)}
              style={[styles.choice, searchEngine === id && styles.choiceOn]}
            >
              <Text style={[styles.choiceText, searchEngine === id && styles.choiceTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.section}>Conversation</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Clear conversation" onPress={confirmClear} style={styles.secondary}>
          <Text style={styles.secondaryText}>Clear conversation</Text>
        </Pressable>
        <Text style={styles.section}>Privacy</Text>
        <Text style={styles.body}>
          HelperBot never views, captures, records, or reads your screen, and it never opens a private or incognito
          browser window. That is not a setting. There is no way to turn it on.
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </View>
  );
}

function makeStyles(palette: Palette) {
  return StyleSheet.create({
    fill: { flex: 1, backgroundColor: palette.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    title: { fontFamily: serif, fontSize: 28, color: palette.ink },
    done: {
      minHeight: 44,
      paddingHorizontal: 16,
      borderRadius: 999,
      backgroundColor: palette.sendBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    doneText: { color: palette.sendInk, fontWeight: '700', fontSize: 16 },
    content: { paddingHorizontal: 16, gap: 8 },
    section: { marginTop: 16, color: palette.ink, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase' },
    body: { color: palette.muted, fontSize: 15, lineHeight: 21 },
    label: { marginTop: 8, color: palette.ink, fontSize: 15 },
    hint: { color: palette.muted, fontSize: 13 },
    input: {
      minHeight: 48,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: palette.line,
      backgroundColor: palette.input,
      color: palette.ink,
      paddingHorizontal: 12,
      fontSize: 16,
    },
    secretRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    secretInput: { flex: 1 },
    show: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
    showText: { color: palette.gold, fontSize: 15 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    choice: {
      minHeight: 40,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    choiceOn: { backgroundColor: palette.sendBg, borderColor: palette.sendBg },
    choiceText: { color: palette.ink, fontSize: 15 },
    choiceTextOn: { color: palette.sendInk, fontWeight: '700' },
    secondary: {
      minHeight: 48,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: palette.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryText: { color: palette.ink, fontSize: 16 },
    error: { color: '#9b3b2f', fontSize: 15, marginTop: 8 },
  });
}
