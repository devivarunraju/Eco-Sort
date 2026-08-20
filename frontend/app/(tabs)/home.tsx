import { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "@/src/auth";
import { api, fileUrl } from "@/src/api";
import { colors, spacing, radius, CATEGORY, CategoryKey } from "@/src/theme";

export default function Home() {
  const { user, token, refresh } = useAuth();
  const router = useRouter();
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
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refresh]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  const ecoScore = stats?.eco_score ?? user?.eco_score ?? 0;
  const scanCount = stats?.scan_count ?? user?.scan_count ?? 0;
  const streakLevel = Math.min(Math.floor(ecoScore / 100), 10);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />}
        testID="home-screen"
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.hello}>Hello,</Text>
            <Text style={styles.name}>{user?.name || "Eco warrior"}</Text>
          </View>
          <Pressable
            testID="home-profile-btn"
            onPress={() => router.push("/(tabs)/profile")}
            style={styles.avatar}
          >
            {user?.picture ? (
              <Image source={{ uri: user.picture }} style={styles.avatarImg} contentFit="cover" />
            ) : (
              <Text style={styles.avatarInitial}>{(user?.name || "E").charAt(0).toUpperCase()}</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.ecoCard}>
          <View style={styles.ecoLeft}>
            <Text style={styles.ecoLabel}>Eco Score</Text>
            <Text style={styles.ecoValue} testID="home-eco-score">{ecoScore}</Text>
            <Text style={styles.ecoSub}>{scanCount} scans · Level {streakLevel}</Text>
          </View>
          <View style={styles.ecoRight}>
            <Text style={{ fontSize: 44 }}>{streakLevel < 2 ? "🌱" : streakLevel < 5 ? "🌿" : "🌳"}</Text>
          </View>
        </View>

        <Pressable
          testID="home-scan-cta"
          onPress={() => router.push("/scanner")}
          style={({ pressed }) => [styles.scanCta, pressed && { opacity: 0.9 }]}
        >
          <LinearGradient
            colors={["#6E8C6A", "#4B6949"]}
            style={styles.scanGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.scanCtaTitle}>Scan Waste</Text>
              <Text style={styles.scanCtaSub}>Snap a photo — get sorted in seconds</Text>
            </View>
            <View style={styles.scanIconWrap}>
              <Ionicons name="camera" size={28} color="#fff" />
            </View>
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
          <ActivityIndicator color={colors.brand} style={{ paddingVertical: spacing.lg }} />
        ) : scans.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 40 }}>🌱</Text>
            <Text style={styles.emptyTitle}>No scans yet</Text>
            <Text style={styles.emptyText}>Your first scan is one tap away.</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.lg }}>
            {scans.map((s) => (
              <Pressable
                key={s.scan_id}
                testID={`home-scan-${s.scan_id}`}
                onPress={() => router.push(`/result/${s.scan_id}`)}
                style={styles.scanTile}
              >
                <Image
                  source={{ uri: fileUrl(s.image_path, token), headers: token ? { Authorization: `Bearer ${token}` } : undefined }}
                  style={styles.scanImg}
                  contentFit="cover"
                />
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

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Did you know?</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.lg }}>
          {facts.map((f, i) => (
            <View key={i} style={styles.factCard}>
              <Ionicons name="leaf" size={20} color={colors.brand} />
              <Text style={styles.factText}>{f}</Text>
            </View>
          ))}
        </ScrollView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Waste categories</Text>
        </View>
        <View style={styles.catGrid}>
          {(Object.keys(CATEGORY) as CategoryKey[]).map((k) => (
            <View key={k} style={[styles.catCard, { borderLeftColor: CATEGORY[k].color }]}>
              <View style={[styles.catDot, { backgroundColor: CATEGORY[k].color }]} />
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  hello: { color: colors.muted, fontSize: 13 },
  name: { color: colors.onSurface, fontSize: 22, fontWeight: "700" },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandSecondary,
    alignItems: "center", justifyContent: "center", overflow: "hidden",
  },
  avatarImg: { width: 44, height: 44 },
  avatarInitial: { color: "#fff", fontWeight: "700", fontSize: 18 },
  ecoCard: {
    flexDirection: "row", padding: spacing.xl, borderRadius: radius.lg,
    backgroundColor: colors.surfaceSecondary, alignItems: "center",
  },
  ecoLeft: { flex: 1 },
  ecoLabel: { color: colors.muted, fontSize: 12, fontWeight: "600", letterSpacing: 1, textTransform: "uppercase" },
  ecoValue: { fontSize: 36, fontWeight: "700", color: colors.onSurface, marginTop: 2 },
  ecoSub: { color: colors.onSurfaceSecondary, fontSize: 12, marginTop: 4 },
  ecoRight: { width: 72, height: 72, borderRadius: 36, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  scanCta: { borderRadius: radius.lg, overflow: "hidden" },
  scanGradient: { flexDirection: "row", padding: spacing.xl, alignItems: "center", gap: spacing.lg },
  scanCtaTitle: { color: "#fff", fontSize: 22, fontWeight: "700" },
  scanCtaSub: { color: "rgba(255,255,255,0.85)", fontSize: 13, marginTop: 4 },
  scanIconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.md },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: colors.onSurface },
  link: { color: colors.brandSecondary, fontWeight: "600", fontSize: 13 },
  emptyCard: {
    padding: spacing.xxl, alignItems: "center", gap: spacing.sm,
    backgroundColor: "#fff", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: colors.onSurface },
  emptyText: { fontSize: 13, color: colors.muted, textAlign: "center" },
  scanTile: { width: 180, borderRadius: radius.md, overflow: "hidden", backgroundColor: "#fff" },
  scanImg: { width: 180, height: 140 },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, padding: spacing.sm },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  chipText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  factCard: {
    width: 260, padding: spacing.lg, borderRadius: radius.md,
    backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, gap: spacing.sm,
  },
  factText: { color: colors.onSurfaceSecondary, fontSize: 13, lineHeight: 19 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  catCard: {
    flexBasis: "48%", flexGrow: 1, backgroundColor: "#fff",
    padding: spacing.lg, borderRadius: radius.md, borderLeftWidth: 4, gap: 4,
  },
  catDot: { width: 10, height: 10, borderRadius: 5 },
  catName: { fontWeight: "700", color: colors.onSurface, fontSize: 14 },
  catCount: { color: colors.muted, fontSize: 12 },
});
