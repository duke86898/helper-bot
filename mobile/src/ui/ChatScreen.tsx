import { useCallback, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ChatMessage } from '../../../src/shared/types';
import type { AppSnapshot } from '../boot';
import { submitText } from '../boot';
import type { Palette } from '../theme';
import { serif } from '../theme';

const SUGGESTIONS: { label: string; text?: string; prefill?: string }[] = [
  { label: 'Time', text: 'time' },
  { label: '5 min timer', text: 'timer 5m' },
  { label: 'Note', prefill: 'note ' },
  { label: '15% of 80', text: '15% of 80' },
  { label: 'Help', text: 'help' },
];

export function ChatScreen({
  palette,
  snapshot,
  onOpenSettings,
}: {
  palette: Palette;
  snapshot: AppSnapshot;
  onOpenSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(palette), [palette]);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || busy) return;
      setBusy(true);
      setDraft('');
      setFailure(null);
      try {
        await submitText(text);
      } catch {
        setFailure('HelperBot could not answer that just now.');
      } finally {
        setBusy(false);
      }
    },
    [busy],
  );

  const messages = snapshot.messages;

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={styles.mark} accessibilityElementsHidden>
            <View style={styles.markInner} />
          </View>
          <View style={styles.brandText}>
            <Text style={styles.name} accessibilityRole="header">
              HelperBot
            </Text>
            <Text style={styles.status}>{snapshot.aiLabel}</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          onPress={onOpenSettings}
          style={styles.headerButton}
        >
          <Text style={styles.headerButtonText}>Settings</Text>
        </Pressable>
      </View>
      {snapshot.platformNote ? <Text style={styles.banner}>{snapshot.platformNote}</Text> : null}
      <ScrollView
        ref={scrollRef}
        style={styles.log}
        contentContainerStyle={messages.length === 0 ? styles.logEmpty : styles.logContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
        accessibilityLabel="Conversation"
      >
        {messages.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>What do you need?</Text>
            <Text style={styles.emptyBody}>
              A timer, a note, a sum, the time somewhere, or a link to open. This stays on your phone and never looks at
              your screen.
            </Text>
          </View>
        ) : (
          messages.map((message) => <Bubble key={message.id} message={message} styles={styles} />)
        )}
        {busy ? <Text style={[styles.bubble, styles.assistant, styles.pending]}>Thinking…</Text> : null}
        {failure ? <Text style={[styles.bubble, styles.assistant]}>{failure}</Text> : null}
      </ScrollView>
      <Text style={styles.privacy}>Never looks at your screen</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipBar}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        {SUGGESTIONS.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            onPress={() => {
              if (item.prefill) {
                setDraft(item.prefill);
                return;
              }
              if (item.text) void send(item.text);
            }}
            style={styles.chip}
          >
            <Text style={styles.chipText}>{item.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Timer, note, 12*8, time in Tokyo…"
          placeholderTextColor={palette.placeholder}
          style={styles.input}
          multiline
          accessibilityLabel="Message"
          accessibilityHint="Type a request, then press Send."
          editable={!busy}
          maxLength={4000}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          disabled={busy || draft.trim() === ''}
          onPress={() => void send(draft)}
          style={[styles.send, (busy || draft.trim() === '') && styles.sendDisabled]}
        >
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({
  message,
  styles,
}: {
  message: ChatMessage;
  styles: ReturnType<typeof makeStyles>;
}) {
  const mine = message.role === 'user';
  return (
    <Text
      selectable
      style={[styles.bubble, mine ? styles.user : styles.assistant, mine ? styles.alignUser : styles.alignAssistant]}
      accessibilityLabel={`${mine ? 'You' : 'HelperBot'}: ${message.text}`}
    >
      {message.text}
    </Text>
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
      paddingTop: 8,
      paddingBottom: 10,
      gap: 12,
    },
    brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
    mark: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: palette.gold,
      alignItems: 'center',
      justifyContent: 'center',
    },
    markInner: {
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: palette.gold,
    },
    brandText: { flex: 1 },
    name: { fontFamily: serif, fontSize: 22, color: palette.ink, lineHeight: 26 },
    status: {
      color: palette.muted,
      fontSize: 12,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      marginTop: 2,
    },
    headerButton: {
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerButtonText: { color: palette.ink, fontSize: 15 },
    banner: {
      marginHorizontal: 16,
      marginBottom: 8,
      color: palette.muted,
      fontSize: 13,
      lineHeight: 18,
    },
    log: { flex: 1 },
    logContent: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
    logEmpty: { flexGrow: 1, paddingHorizontal: 16, justifyContent: 'center' },
    empty: { maxWidth: 360 },
    emptyTitle: { fontFamily: serif, fontSize: 28, color: palette.ink, fontWeight: '500', marginBottom: 8 },
    emptyBody: { color: palette.muted, fontSize: 16, lineHeight: 22 },
    bubble: {
      maxWidth: '92%',
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 16,
      fontSize: 16,
      lineHeight: 22,
      overflow: 'hidden',
    },
    user: { backgroundColor: palette.user, color: palette.ink },
    assistant: {
      backgroundColor: palette.assistant,
      color: palette.ink,
      borderWidth: 1,
      borderColor: palette.line,
    },
    alignUser: { alignSelf: 'flex-end' },
    alignAssistant: { alignSelf: 'flex-start' },
    pending: { color: palette.muted },
    chipBar: { flexGrow: 0 },
    chips: { paddingHorizontal: 16, paddingBottom: 8, gap: 8, alignItems: 'center' },
    chip: {
      minHeight: 40,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipText: { color: palette.muted, fontSize: 14 },
    composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 16 },
    input: {
      flex: 1,
      minHeight: 48,
      maxHeight: 120,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.line,
      backgroundColor: palette.input,
      color: palette.ink,
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 12,
      fontSize: 16,
      lineHeight: 22,
    },
    send: {
      minHeight: 48,
      minWidth: 72,
      paddingHorizontal: 16,
      borderRadius: 999,
      backgroundColor: palette.sendBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendDisabled: { opacity: 0.5 },
    sendText: { color: palette.sendInk, fontWeight: '700', fontSize: 16 },
    privacy: {
      textAlign: 'center',
      color: palette.muted,
      fontSize: 12,
      paddingTop: 4,
      paddingBottom: 8,
    },
  });
}
