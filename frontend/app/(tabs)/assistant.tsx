import { useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, TextInput, Pressable, KeyboardAvoidingView, Platform,
  FlatList, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { colors, spacing, radius } from "@/src/theme";

const SUGGESTIONS = [
  "Can I recycle plastic bottles?",
  "Where should I throw batteries?",
  "How do I compost food waste?",
  "Is glass endlessly recyclable?",
];

type Msg = { role: "user" | "assistant"; content: string };

export default function Assistant() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const listRef = useRef<FlatList>(null);

  const send = async (text?: string) => {
    const q = (text ?? input).trim();
    if (!q || sending) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: q }]);
    setSending(true);
    try {
      const res = await api.assistant(q, sessionId);
      if (!sessionId) setSessionId(res.session_id);
      setMessages((m) => [...m, { role: "assistant", content: res.reply }]);
    } catch (e: any) {
      setMessages((m) => [...m, { role: "assistant", content: `⚠️ ${e.message || "Failed"}` }]);
    } finally {
      setSending(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name="sparkles" size={18} color="#fff" />
        </View>
        <View>
          <Text style={styles.title}>Waste Assistant</Text>
          <Text style={styles.subtitle}>Ask anything about sorting & disposal</Text>
        </View>
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={80}
        style={{ flex: 1 }}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={{ fontSize: 40 }}>💬</Text>
              <Text style={styles.emptyTitle}>Start a conversation</Text>
              <Text style={styles.emptyText}>Try one of these:</Text>
              <View style={styles.suggestions}>
                {SUGGESTIONS.map((s) => (
                  <Pressable
                    key={s}
                    testID={`suggestion-${s.slice(0, 12)}`}
                    onPress={() => send(s)}
                    style={styles.suggestBtn}
                  >
                    <Text style={styles.suggestText}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.role === "user" ? styles.userBubble : styles.aiBubble]}>
              <Text style={[styles.bubbleText, item.role === "user" && { color: "#fff" }]}>{item.content}</Text>
            </View>
          )}
          ListFooterComponent={sending ? (
            <View style={[styles.bubble, styles.aiBubble, { flexDirection: "row", gap: 8 }]}>
              <ActivityIndicator size="small" color={colors.brand} />
              <Text style={styles.bubbleText}>Thinking...</Text>
            </View>
          ) : null}
        />
        <View style={styles.inputBar}>
          <TextInput
            testID="assistant-input"
            style={styles.input}
            placeholder="Ask about recycling, composting..."
            placeholderTextColor={colors.muted}
            value={input}
            onChangeText={setInput}
            multiline
            onSubmitEditing={() => send()}
          />
          <Pressable
            testID="assistant-send"
            onPress={() => send()}
            disabled={sending || !input.trim()}
            style={[styles.sendBtn, (sending || !input.trim()) && { opacity: 0.4 }]}
          >
            <Ionicons name="arrow-up" size={20} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: "700", color: colors.onSurface },
  subtitle: { fontSize: 12, color: colors.muted },
  emptyWrap: { flex: 1, alignItems: "center", padding: spacing.xxl, gap: spacing.md },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: colors.onSurface },
  emptyText: { fontSize: 13, color: colors.muted },
  suggestions: { gap: spacing.sm, marginTop: spacing.md, alignSelf: "stretch" },
  suggestBtn: { padding: spacing.lg, backgroundColor: "#fff", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  suggestText: { color: colors.onSurface, fontSize: 14, fontWeight: "500" },
  bubble: { maxWidth: "88%", padding: spacing.md, borderRadius: radius.lg },
  userBubble: { backgroundColor: colors.brandPrimary, alignSelf: "flex-end", borderBottomRightRadius: 4 },
  aiBubble: { backgroundColor: "#fff", alignSelf: "flex-start", borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
  bubbleText: { color: colors.onSurface, fontSize: 14, lineHeight: 20 },
  inputBar: { flexDirection: "row", alignItems: "flex-end", padding: spacing.md, gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: "#fff" },
  input: {
    flex: 1, minHeight: 44, maxHeight: 120, paddingHorizontal: spacing.lg, paddingVertical: 10,
    borderRadius: radius.lg, backgroundColor: colors.surface, color: colors.onSurface, fontSize: 15,
  },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" },
});
