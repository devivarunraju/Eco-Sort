import { useEffect } from "react";
import { View, Text, ActivityIndicator, StyleSheet, Image } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/src/auth";
import { colors, spacing } from "@/src/theme";

export default function Index() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (user) router.replace("/(tabs)/home");
    else router.replace("/login");
  }, [loading, user, router]);

  return (
    <View style={styles.container} testID="splash-screen">
      <View style={styles.logoBox}>
        <Text style={styles.logo}>🌿</Text>
      </View>
      <Text style={styles.title}>Eco Sort AI</Text>
      <Text style={styles.subtitle}>Scan. Learn. Sort.</Text>
      <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xl }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  logoBox: {
    width: 96,
    height: 96,
    borderRadius: 32,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  logo: { fontSize: 56 },
  title: { fontSize: 32, fontWeight: "700", color: colors.onSurface, letterSpacing: -0.5 },
  subtitle: { marginTop: spacing.sm, fontSize: 16, color: colors.muted },
});
