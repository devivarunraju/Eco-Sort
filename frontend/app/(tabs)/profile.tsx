import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Switch } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useAuth } from "@/src/auth";
import { api } from "@/src/api";
import { useTheme, useThemeColors } from "@/src/theme-context";
import { spacing, radius, CATEGORY, CategoryKey, levelProgress, ThemeColors } from "@/src/theme";

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.surface },
  scroll: { padding: spacing.lg, gap: spacing.lg },
  avatarBox: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: c.brandSecondary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarInitial: { color: c.onBrandSecondary, fontSize: 30, fontWeight: "700" },
  name: { fontSize: 22, fontWeight: "700", color: c.onSurface },
  email: { fontSize: 13, color: c.muted },
  scoreBadge: {
    marginTop: spacing.md, flexDirection: "row", alignItems: "center", gap: spacing.md,
    padding: spacing.lg, borderRadius: radius.lg, backgroundColor: c.surfaceSecondary, alignSelf: "stretch",
  },
  scoreLabel: { color: c.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  scoreValue: { fontSize: 22, fontWeight: "700", color: c.onSurface },
  levelPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.brandPrimary },
  levelText: { color: c.onBrandPrimary, fontWeight: "700", fontSize: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: c.onSurface, marginTop: spacing.md },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  catCard: { flexBasis: "48%", flexGrow: 1, backgroundColor: c.card, padding: spacing.lg, borderRadius: radius.md, borderLeftWidth: 4 },
  catName: { fontSize: 12, color: c.muted, fontWeight: "600" },
  catCount: { fontSize: 22, fontWeight: "700", color: c.onSurface, marginTop: 4 },
  settingsCard: { backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, overflow: "hidden" },
  settingRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg },
  settingText: { fontSize: 15, fontWeight: "600", color: c.onSurface, flex: 1 },
  divider: { height: 1, backgroundColor: c.divider, marginHorizontal: spacing.lg },
});

export default function Profile() {
  const { user, logout, refresh } = useAuth();
  const router = useRouter();
  const c = useThemeColors();
  const { scheme, toggle } = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { const s = await api.stats(); setStats(s); await refresh(); }
    catch (e) { console.warn(e); }
    finally { setLoading(false); }
  }, [refresh]);

  useEffect(() => { load(); }, [load]);

  const doLogout = async () => { await logout(); router.replace("/login"); };

  const ecoScore = stats?.eco_score ?? user?.eco_score ?? 0;
  const lp = levelProgress(ecoScore);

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
            <Text style={{ fontSize: 20 }}>{lp.level < 5 ? "🌱" : lp.level < 15 ? "🌿" : lp.level < 30 ? "🌳" : "🏆"}</Text>
            <View>
              <Text style={styles.scoreLabel}>Eco Score</Text>
              <Text style={styles.scoreValue} testID="profile-eco-score">{ecoScore}</Text>
            </View>
            <View style={{ flex: 1 }} />
            <View style={styles.levelPill}><Text style={styles.levelText}>Lvl {lp.level}</Text></View>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator color={c.brand} style={{ marginTop: spacing.xl }} />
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
          </>
        )}

        <Text style={styles.sectionTitle}>Settings</Text>
        <View style={styles.settingsCard}>
          <View style={styles.settingRow} testID="dark-mode-toggle-row">
            <Ionicons name={scheme === "dark" ? "moon" : "sunny"} size={20} color={c.onSurface} />
            <Text style={styles.settingText}>Dark mode</Text>
            <Switch
              testID="dark-mode-switch"
              value={scheme === "dark"}
              onValueChange={toggle}
              trackColor={{ true: c.brandPrimary, false: c.surfaceTertiary }}
              thumbColor="#fff"
            />
          </View>
          <View style={styles.divider} />
          <Pressable
            testID="profile-view-rewards"
            onPress={() => router.push("/(tabs)/achievements")}
            style={({ pressed }) => [styles.settingRow, pressed && { backgroundColor: c.surface }]}
          >
            <Ionicons name="trophy-outline" size={20} color={c.brandTertiary} />
            <Text style={styles.settingText}>Rewards & achievements</Text>
            <Ionicons name="chevron-forward" size={18} color={c.muted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            testID="profile-logout-btn"
            onPress={doLogout}
            style={({ pressed }) => [styles.settingRow, pressed && { backgroundColor: c.surface }]}
          >
            <Ionicons name="log-out-outline" size={20} color={c.error} />
            <Text style={[styles.settingText, { color: c.error }]}>Log out</Text>
          </Pressable>
        </View>

        <View style={{ height: spacing.xxxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}
