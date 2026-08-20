import { useEffect, useState, useCallback, useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "@/src/auth";
import { api, fileUrl } from "@/src/api";
import { useThemeColors } from "@/src/theme-context";
import { spacing, radius, CATEGORY, CategoryKey, levelFromScore, levelProgress, ThemeColors } from "@/src/theme";

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.surface },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  hello: { color: c.muted, fontSize: 13 },
  name: { color: c.onSurface, fontSize: 22, fontWeight: "700" },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.brandSecondary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImg: { width: 44, height: 44 },
  avatarInitial: { color: c.onBrandSecondary, fontWeight: "700", fontSize: 18 },
  ecoCard: { padding: spacing.xl, borderRadius: radius.lg, backgroundColor: c.surfaceSecondary },
  ecoTop: { flexDirection: "row", alignItems: "center" },
  ecoLeft: { flex: 1 },
  ecoLabel: { color: c.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
  ecoValue: { fontSize: 36, fontWeight: "700", color: c.onSurface, marginTop: 2 },
  ecoSub: { color: c.onSurfaceSecondary, fontSize: 12, marginTop: 4 },
  ecoRight: { width: 72, height: 72, borderRadius: 36, backgroundColor: c.card, alignItems: "center", justifyContent: "center" },
  levelRow: { marginTop: spacing.md, gap: 6 },
  levelText: { color: c.onSurfaceSecondary, fontSize: 12, fontWeight: "600" },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: c.surfaceTertiary, overflow: "hidden" },
  progressFill: { height: 8, backgroundColor: c.brandPrimary },
  scanCta: { borderRadius: radius.lg, overflow: "hidden" },
  scanGradient: { flexDirection: "row", padding: spacing.xl, alignItems: "center", gap: spacing.lg },
  scanCtaTitle: { color: "#fff", fontSize: 22, fontWeight: "700" },
  scanCtaSub: { color: "rgba(255,255,255,0.85)", fontSize: 13, marginTop: 4 },
  scanIconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.md },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: c.onSurface },
  link: { color: c.brandSecondary, fontWeight: "600", fontSize: 13 },
  emptyCard: { padding: spacing.xxl, alignItems: "center", gap: spacing.sm, backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: c.onSurface },
  emptyText: { fontSize: 13, color: c.muted, textAlign: "center" },
  scanTile: { width: 180, borderRadius: radius.md, overflow: "hidden", backgroundColor: c.card },
  scanImg: { width: 180, height: 140 },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, padding: spacing.sm },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  chipText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  factCard: { width: 260, padding: spacing.lg, borderRadius: radius.md, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, gap: spacing.sm },
  factText: { color: c.onSurfaceSecondary, fontSize: 13, lineHeight: 19 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  catCard: { flexBasis: "48%", flexGrow: 1, backgroundColor: c.card, padding: spacing.lg, borderRadius: radius.md, borderLeftWidth: 4, gap: 4 },
  catName: { fontWeight: "700", color: c.onSurface, fontSize: 14 },
  catCount: { color: c.muted, fontSize: 12 },
});

export default function Home() {
  const { user, token, refresh } = useAuth();
  const router = useRouter();
  const c = useThemeColors();
  const styles = useMemo(() => makeStyles(c), [c]);
  const [scans, setScans] = useState<any[]>([]);
  const [facts, setFacts] = useState<string[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, f, st] = await Promise.all([api.listScans(), api.facts(), api.stats()]);
      setScans(s.scans.slice(0, 5));
      setFacts(f.facts);
      setStats(st);
      await refresh();
    } catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, [refresh]);

  useEffect(() => { load(); }, [load]);

  const ecoScore = stats?.eco_score ?? user?.eco_score ?? 0;
  const scanCount = stats?.scan_count ?? user?.scan_count ?? 0;
  const lp = levelProgress(ecoScore);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} testID="home-screen"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.brand} />}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.hello}>Hello,</Text>
            <Text style={styles.name}>{user?.name || "Eco warrior"}</Text>
          </View>
          <Pressable testID="home-profile-btn" onPress={() => router.push("/(tabs)/profile")} style={styles.avatar}>
            {user?.picture ? (
              <Image source={{ uri: user.picture }} style={styles.avatarImg} contentFit="cover" />
            ) : (
              <Text style={styles.avatarInitial}>{(user?.name || "E").charAt(0).toUpperCase()}</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.ecoCard}>
          <View style={styles.ecoTop}>
            <View style={styles.ecoLeft}>
              <Text style={styles.ecoLabel}>Eco Score</Text>
              <Text style={styles.ecoValue} testID="home-eco-score">{ecoScore}</Text>
              <Text style={styles.ecoSub}>{scanCount} scans · Level {lp.level}</Text>
            </View>
            <View style={styles.ecoRight}>
              <Text style={{ fontSize: 44 }}>{lp.level < 5 ? "🌱" : lp.level < 15 ? "🌿" : lp.level < 30 ? "🌳" : "🏆"}</Text>
            </View>
          </View>
          <View style={styles.levelRow}>
            <Text style={styles.levelText}>{lp.next_floor - ecoScore} pts to Level {lp.next_level}</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round(lp.percent * 100)}%` }]} />
            </View>
          </View>
        </View>

        <Pressable testID="home-scan-cta" onPress={() => router.push("/scanner")}
          style={({ pressed }) => [styles.scanCta, pressed && { opacity: 0.9 }]}>
          <LinearGradient colors={[c.brandPrimary, "#4B6949"]} style={styles.scanGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.scanCtaTitle}>Scan Waste</Text>
              <Text style={styles.scanCtaSub}>+10 eco points per scan</Text>
            </View>
            <View style={styles.scanIconWrap}><Ionicons name="camera" size={28} color="#fff" /></View>
          </LinearGradient>
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent scans</Text>
          {scans.length > 0 && (
            <Pressable onPress={() => router.push("/(tabs)/history")} testID="home-see-all-history">
              <Text style={styles.link}>See all</Text>
            </Pressable>
          )}
        </View>
        {loading ? (
          <ActivityIndicator color={c.brand} style={{ paddingVertical: spacing.lg }} />
        ) : scans.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 40 }}>🌱</Text>
            <Text style={styles.emptyTitle}>No scans yet</Text>
            <Text style={styles.emptyText}>Your first scan is one tap away.</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.lg }}>
            {scans.map((s) => (
              <Pressable key={s.scan_id} testID={`home-scan-${s.scan_id}`}
                onPress={() => router.push(`/result/${s.scan_id}`)} style={styles.scanTile}>
                <Image source={{ uri: fileUrl(s.image_path, token), headers: token ? { Authorization: `Bearer ${token}` } : undefined }}
                  style={styles.scanImg} contentFit="cover" />
                <View style={styles.chipsRow}>
                  {(s.detections || []).slice(0, 3).map((d: any, i: number) => (
                    <View key={i} style={[styles.chip, { backgroundColor: d.color }]}>
                      <Text style={styles.chipText}>{d.category_name?.split(" ")[0]}</Text>
                    </View>
                  ))}
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Did you know?</Text></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.lg }}>
          {facts.map((f, i) => (
            <View key={i} style={styles.factCard}>
              <Ionicons name="leaf" size={20} color={c.brand} />
              <Text style={styles.factText}>{f}</Text>
            </View>
          ))}
        </ScrollView>

        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Waste categories</Text></View>
        <View style={styles.catGrid}>
          {(Object.keys(CATEGORY) as CategoryKey[]).map((k) => (
            <View key={k} style={[styles.catCard, { borderLeftColor: CATEGORY[k].color }]}>
              <Text style={styles.catName}>{CATEGORY[k].name}</Text>
              <Text style={styles.catCount}>{stats?.by_category?.[k] ?? 0} items</Text>
            </View>
          ))}
        </View>

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}
