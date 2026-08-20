import { useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { colors, spacing, radius } from "@/src/theme";

export default function Login() {
  const { loginEmail, signupEmail, loginGoogle } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      if (mode === "signup") {
        if (!name.trim()) throw new Error("Enter your name");
        await signupEmail(email.trim(), password, name.trim());
      } else {
        await loginEmail(email.trim(), password);
      }
      router.replace("/(tabs)/home");
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const google = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginGoogle();
      router.replace("/(tabs)/home");
    } catch (e: any) {
      setError(e.message || "Google login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.logoBox}>
              <Text style={{ fontSize: 44 }}>🌿</Text>
            </View>
            <Text style={styles.title}>Eco Sort AI</Text>
            <Text style={styles.subtitle}>
              {mode === "login" ? "Welcome back — let's keep sorting." : "Join the movement to sort smarter."}
            </Text>
          </View>

          <View style={styles.card}>
            <Pressable
              testID="google-signin-button"
              onPress={google}
              disabled={loading}
              style={({ pressed }) => [styles.googleBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="logo-google" size={20} color={colors.onSurface} />
              <Text style={styles.googleText}>Continue with Google</Text>
            </Pressable>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            {mode === "signup" && (
              <TextInput
                testID="name-input"
                placeholder="Full name"
                placeholderTextColor={colors.muted}
                value={name}
                onChangeText={setName}
                style={styles.input}
              />
            )}
            <TextInput
              testID="email-input"
              placeholder="Email"
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
              style={styles.input}
            />
            <TextInput
              testID="password-input"
              placeholder="Password"
              placeholderTextColor={colors.muted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              style={styles.input}
            />

            {error && <Text testID="auth-error" style={styles.errorText}>{error}</Text>}

            <Pressable
              testID={mode === "login" ? "login-submit-button" : "signup-submit-button"}
              onPress={submit}
              disabled={loading}
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryText}>{mode === "login" ? "Login" : "Create account"}</Text>
              )}
            </Pressable>

            <Pressable
              testID="toggle-auth-mode"
              onPress={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); }}
              style={styles.toggleBtn}
            >
              <Text style={styles.toggleText}>
                {mode === "login" ? "New here? Create an account" : "Already have an account? Login"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  container: { padding: spacing.xl, gap: spacing.xl },
  header: { alignItems: "center", gap: spacing.md, marginTop: spacing.lg },
  logoBox: {
    width: 80, height: 80, borderRadius: 28,
    backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center",
  },
  title: { fontSize: 28, fontWeight: "700", color: colors.onSurface },
  subtitle: { fontSize: 15, color: colors.muted, textAlign: "center" },
  card: {
    backgroundColor: "#fff",
    padding: spacing.xl,
    borderRadius: radius.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  googleBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: spacing.sm, paddingVertical: 14,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  googleText: { fontWeight: "600", color: colors.onSurface, fontSize: 15 },
  divider: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginVertical: spacing.xs },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.divider },
  dividerText: { color: colors.muted, fontSize: 12 },
  input: {
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: spacing.lg, paddingVertical: 14, fontSize: 15, color: colors.onSurface,
    backgroundColor: colors.surface,
  },
  primaryBtn: {
    backgroundColor: colors.brandPrimary, paddingVertical: 14,
    borderRadius: radius.pill, alignItems: "center", marginTop: spacing.xs,
  },
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  toggleBtn: { alignItems: "center", paddingVertical: spacing.sm },
  toggleText: { color: colors.brandSecondary, fontWeight: "600", fontSize: 13 },
  errorText: { color: colors.error, fontSize: 13, textAlign: "center" },
});
