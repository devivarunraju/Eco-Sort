import { useMemo, useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/auth";
import { useThemeColors } from "@/src/theme-context";
import { spacing, radius, ThemeColors } from "@/src/theme";

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.surface },
  container: { padding: spacing.xl, gap: spacing.xl },
  header: { alignItems: "center", gap: spacing.md, marginTop: spacing.lg },
  logo: { width: 96, height: 96, borderRadius: 24 },
  title: { fontSize: 28, fontWeight: "700", color: c.onSurface },
  subtitle: { fontSize: 14, color: c.muted, textAlign: "center" },
  card: { backgroundColor: c.card, padding: spacing.xl, borderRadius: radius.lg, gap: spacing.md, borderWidth: 1, borderColor: c.border },
  googleBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: spacing.sm, paddingVertical: 14,
    borderRadius: radius.pill, borderWidth: 1, borderColor: c.borderStrong,
    backgroundColor: c.surface,
  },
  googleText: { fontWeight: "600", color: c.onSurface, fontSize: 15 },
  divider: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginVertical: spacing.xs },
  dividerLine: { flex: 1, height: 1, backgroundColor: c.divider },
  dividerText: { color: c.muted, fontSize: 12 },
  input: {
    borderRadius: radius.md, borderWidth: 1, borderColor: c.border,
    paddingHorizontal: spacing.lg, paddingVertical: 14, fontSize: 15, color: c.onSurface,
    backgroundColor: c.surface,
  },
  primaryBtn: { backgroundColor: c.brandPrimary, paddingVertical: 14, borderRadius: radius.pill, alignItems: "center", marginTop: spacing.xs },
  primaryText: { color: c.onBrandPrimary, fontWeight: "700", fontSize: 16 },
  toggleBtn: { alignItems: "center", paddingVertical: spacing.sm },
  toggleText: { color: c.brandSecondary, fontWeight: "600", fontSize: 13 },
  errorText: { color: c.error, fontSize: 13, textAlign: "center" },
});

export default function Login() {
  const { loginEmail, signupEmail, loginGoogle } = useAuth();
  const router = useRouter();
  const c = useThemeColors();
  const styles = useMemo(() => makeStyles(c), [c]);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null); setLoading(true);
    try {
      if (mode === "signup") {
        if (!name.trim()) throw new Error("Enter your name");
        await signupEmail(email.trim(), password, name.trim());
      } else {
        await loginEmail(email.trim(), password);
      }
      router.replace("/(tabs)/home");
    } catch (e: any) { setError(e.message || "Something went wrong"); }
    finally { setLoading(false); }
  };

  const google = async () => {
    setError(null); setLoading(true);
    try {
      await loginGoogle();
      router.replace("/(tabs)/home");
    } catch (e: any) { setError(e.message || "Google login failed"); }
    finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Image source={require("../assets/images/eco-logo.jpg")} style={styles.logo} contentFit="cover" />
            <Text style={styles.title}>Eco Sort AI</Text>
            <Text style={styles.subtitle}>Sort Smarter. Dispose Better.</Text>
          </View>

          <View style={styles.card}>
            <Pressable testID="google-signin-button" onPress={google} disabled={loading}
              style={({ pressed }) => [styles.googleBtn, pressed && { opacity: 0.85 }]}>
              <Ionicons name="logo-google" size={20} color={c.onSurface} />
              <Text style={styles.googleText}>Continue with Google</Text>
            </Pressable>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            {mode === "signup" && (
              <TextInput testID="name-input" placeholder="Full name" placeholderTextColor={c.muted}
                value={name} onChangeText={setName} style={styles.input} />
            )}
            <TextInput testID="email-input" placeholder="Email" placeholderTextColor={c.muted}
              keyboardType="email-address" autoCapitalize="none"
              value={email} onChangeText={setEmail} style={styles.input} />
            <TextInput testID="password-input" placeholder="Password" placeholderTextColor={c.muted}
              secureTextEntry value={password} onChangeText={setPassword} style={styles.input} />

            {error && <Text testID="auth-error" style={styles.errorText}>{error}</Text>}

            <Pressable testID={mode === "login" ? "login-submit-button" : "signup-submit-button"}
              onPress={submit} disabled={loading}
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}>
              {loading ? <ActivityIndicator color={c.onBrandPrimary} /> : (
                <Text style={styles.primaryText}>{mode === "login" ? "Login" : "Create account"}</Text>
              )}
            </Pressable>

            <Pressable testID="toggle-auth-mode"
              onPress={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); }}
              style={styles.toggleBtn}>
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
