import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useAuth } from "@/src/auth";
import { api } from "@/src/api";
import { colors, spacing, radius, CATEGORY, CategoryKey } from "@/src/theme";

export default function Profile() {
  const { user, logout, refresh } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const s = await api.stats();
      setStats(s);
      await refresh();
    } catch (e) { console.warn(e); }
    finally { setLoading(false); }
  }, [refresh]);

  useEffect(() => { load(); }, [load]);

  const doLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const ecoScore = stats?.eco_score ?? user?.eco_score ?? 0;
  const level = Math.min(Math.floor(ecoScore / 100), 10);
  const badges = [
    { id: "b1", name: "First Scan", earned: (stats?.scan_count ?? 0) >= 1, icon: "leaf-outline" as const },
    { id: "b2", name: "5 Scans", earned: (stats?.scan_count ?? 0) >= 5, icon: "trophy-outline" as const },
    { id: "b3", name: "10 Scans", earned: (stats?.scan_count ?? 0) >= 10, icon: "medal-outline" as const },
    { id: "b4", name: "Eco Hero", earned: ecoScore >= 500, icon: "star-outline" as const },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.avatarBox}>
          {user?.picture ? (
            <Image source={{ uri: user.picture }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={styles.avatar}><Text style={styles.avatarInitial}>{(user?.name || "E").charAt(0).toUpperCase()}</Text></View>
          )}
          <Text style={styles.name} testID="profile-name">{user?.name || "Eco warrior"}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.scoreBadge}>
            <Text style={{ fontSize: 20 }}>{level < 2 ? "🌱" : level < 5 ? "🌿" : "🌳"}</Text>
            <View>
              <Text style={styles.scoreLabel}>Eco Score</Text>
              <Text style={styles.scoreValue} testID="profile-eco-score">{ecoScore}</Text>
            </View>
            <View style={{ flex: 1 }} />
            <View style={styles.levelPill}><Text style={styles.levelText}>Lvl {level}</Text></View>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xl }} />
        ) : (
          <>
            <Text style={styles.sectionTitle}>By category</Text>
            <View style={styles.catGrid}>
              {(Object.keys(CATEGORY) as CategoryKey[]).map((k) => (
                <View key={k} style={[styles.catCard, { borderLeftColor: CATEGORY[k].color }]}>
                  <Text style={styles.catName}>{CATEGORY[k].name}</Text>
                  <Text style={styles.catCount}>{stats?.by_category?.[k] ?? 0}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Achievements</Text>
            <View style={styles.badgeGrid}>
              {badges.map((b) => (
                <View key={b.id} style={[styles.badge, !b.earned && { opacity: 0.35 }]}>
                  <Ionicons name={b.icon} size={26} color={b.earned ? colors.brandPrimary : colors.muted} />
                  <Text style={styles.badgeName}>{b.name}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.settingsCard}>
          <Pressable
            testID="profile-logout-btn"
            onPress={doLogout}
            style={({ pressed }) => [styles.settingRow, pressed && { backgroundColor: colors.surface }]}
          >
            <Ionicons name="log-out-outline" size={20} color={colors.error} />
            <Text style={[styles.settingText, { color: colors.error }]}>Log out</Text>
          </Pressable>
        </View>
        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scroll: { padding: spacing.lg, gap: spacing.lg },
  avatarBox: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.brandSecondary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarInitial: { color: "#fff", fontSize: 30, fontWeight: "700" },
  name: { fontSize: 22, fontWeight: "700", color: colors.onSurface },
  email: { fontSize: 13, color: colors.muted },
  scoreBadge: {
    marginTop: spacing.md, flexDirection: "row", alignItems: "center", gap: spacing.md,
    padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surfaceSecondary, alignSelf: "stretch",
  },
  scoreLabel: { color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  scoreValue: { fontSize: 22, fontWeight: "700", color: colors.onSurface },
  levelPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.brandPrimary },
  levelText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: colors.onSurface, marginTop: spacing.md },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  catCard: { flexBasis: "48%", flexGrow: 1, backgroundColor: "#fff", padding: spacing.lg, borderRadius: radius.md, borderLeftWidth: 4 },
  catName: { fontSize: 12, color: colors.muted, fontWeight: "600" },
  catCount: { fontSize: 22, fontWeight: "700", color: colors.onSurface, marginTop: 4 },
  badgeGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  badge: { flexBasis: "22%", flexGrow: 1, alignItems: "center", padding: spacing.md, backgroundColor: "#fff", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, gap: 4 },
  badgeName: { fontSize: 10, fontWeight: "600", color: colors.onSurface, textAlign: "center" },
  settingsCard: { backgroundColor: "#fff", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  settingRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
  settingText: { fontSize: 15, fontWeight: "600" },
});
