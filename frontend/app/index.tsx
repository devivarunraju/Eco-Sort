import { useEffect, useMemo } from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useAuth } from "@/src/auth";
import { useThemeColors } from "@/src/theme-context";
import { spacing, ThemeColors } from "@/src/theme";

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.surface, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  logo: { width: 120, height: 120, borderRadius: 28, marginBottom: spacing.lg },
  title: { fontSize: 32, fontWeight: "700", color: c.onSurface, letterSpacing: -0.5 },
  subtitle: { marginTop: spacing.sm, fontSize: 15, color: c.muted },
});

export default function Index() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const c = useThemeColors();
  const styles = useMemo(() => makeStyles(c), [c]);

  useEffect(() => {
    if (loading) return;
    if (user) router.replace("/(tabs)/home");
    else router.replace("/login");
  }, [loading, user, router]);

  return (
    <View style={styles.container} testID="splash-screen">
      <Image source={require("../assets/images/eco-logo.jpg")} style={styles.logo} contentFit="cover" />
      <Text style={styles.title}>Eco Sort AI</Text>
      <Text style={styles.subtitle}>Sort Smarter. Dispose Better.</Text>
      <ActivityIndicator color={c.brand} style={{ marginTop: spacing.xl }} />
    </View>
  );
}
