import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useThemeColors } from "@/src/theme-context";
import { spacing, radius, ThemeColors, levelProgress } from "@/src/theme";

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.surface },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  header: { gap: spacing.xs },
  title: { fontSize: 26, fontWeight: "700", color: c.onSurface },
  subtitle: { color: c.muted, fontSize: 13 },
  hero: { padding: spacing.xl, borderRadius: radius.lg, backgroundColor: c.surfaceSecondary, gap: spacing.md },
  heroRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  heroLevel: { fontSize: 38, fontWeight: "800", color: c.onSurface, letterSpacing: -1 },
  heroLevelLabel: { color: c.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
  heroScore: { color: c.onSurfaceSecondary, fontSize: 13 },
  progressTrack: { height: 10, borderRadius: 5, backgroundColor: c.surfaceTertiary, overflow: "hidden" },
  progressFill: { height: 10, backgroundColor: c.brandPrimary },
  progressText: { color: c.muted, fontSize: 12, textAlign: "right" },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: c.onSurface, marginTop: spacing.sm },
  card: { padding: spacing.lg, borderRadius: radius.lg, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, gap: spacing.md },
  cardUnlocked: { borderColor: c.brandPrimary, borderWidth: 2 },
  cardLocked: { opacity: 0.55 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  emojiBox: { width: 56, height: 56, borderRadius: 28, backgroundColor: c.surfaceSecondary, alignItems: "center", justifyContent: "center" },
  rewardName: { fontSize: 15, fontWeight: "700", color: c.onSurface },
  rewardMeta: { color: c.muted, fontSize: 12, marginTop: 2 },
  rewardDesc: { color: c.onSurfaceSecondary, fontSize: 13, lineHeight: 19 },
  badgePill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, flexDirection: "row", alignItems: "center", gap: 4 },
  unlockedPill: { backgroundColor: c.brandPrimary },
  unlockedPillText: { color: c.onBrandPrimary, fontSize: 11, fontWeight: "700" },
  lockedPill: { backgroundColor: c.surfaceTertiary },
  lockedPillText: { color: c.onSurfaceTertiary, fontSize: 11, fontWeight: "700" },
  progressMini: { height: 6, borderRadius: 3, backgroundColor: c.surfaceTertiary, overflow: "hidden" },
  progressMiniFill: { height: 6, backgroundColor: c.brandSecondary },
  infoCard: { padding: spacing.lg, borderRadius: radius.md, backgroundColor: c.surfaceSecondary, gap: 4 },
  infoTitle: { fontSize: 13, fontWeight: "700", color: c.onSurface },
  infoText: { color: c.onSurfaceSecondary, fontSize: 12, lineHeight: 18 },
});

export default function Achievements() {
  const c = useThemeColors();
  const styles = useMemo(() => makeStyles(c), [c]);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { const r = await api.rewards(); setData(r); }
    catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) {
    return <SafeAreaView style={styles.safe}><ActivityIndicator color={c.brand} style={{ marginTop: spacing.xxxl }} /></SafeAreaView>;
  }

  const level = data?.level ?? 1;
  const score = data?.eco_score ?? 0;
  const lp = levelProgress(score);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} testID="achievements-screen"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.brand} />}>
        <View style={styles.header}>
          <Text style={styles.title}>Rewards</Text>
          <Text style={styles.subtitle}>Unlock eco-friendly goodies every 10 levels</Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLevelLabel}>Current Level</Text>
              <Text style={styles.heroLevel} testID="achievements-level">Lvl {level}</Text>
              <Text style={styles.heroScore}>{score} eco points</Text>
            </View>
            <Text style={{ fontSize: 48 }}>{level < 10 ? "🌱" : level < 30 ? "🌿" : level < 60 ? "🌳" : "🏆"}</Text>
          </View>
          <View style={{ gap: 4 }}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round(lp.percent * 100)}%` }]} />
            </View>
            <Text style={styles.progressText}>{lp.next_floor - score} pts to Lvl {lp.next_level}</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>How it works</Text>
          <Text style={styles.infoText}>
            +10 eco points per scan. Levels 1-30 cost 100 pts each; Level 31+ cost 200 pts each. Every 10th level unlocks a real eco-friendly reward.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>All rewards</Text>
        {(data?.rewards || []).map((r: any) => (
          <View
            key={r.level}
            testID={`reward-${r.level}`}
            style={[styles.card, r.unlocked ? styles.cardUnlocked : styles.cardLocked]}
          >
            <View style={styles.rowTop}>
              <View style={styles.emojiBox}><Text style={{ fontSize: 28 }}>{r.emoji}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rewardName}>{r.name}</Text>
                <Text style={styles.rewardMeta}>Reach Level {r.level}</Text>
              </View>
              <View style={[styles.badgePill, r.unlocked ? styles.unlockedPill : styles.lockedPill]}>
                <Ionicons name={r.unlocked ? "checkmark-circle" : "lock-closed"} size={12} color={r.unlocked ? c.onBrandPrimary : c.onSurfaceTertiary} />
                <Text style={r.unlocked ? styles.unlockedPillText : styles.lockedPillText}>{r.unlocked ? "Unlocked" : "Locked"}</Text>
              </View>
            </View>
            <Text style={styles.rewardDesc}>{r.description}</Text>
            {!r.unlocked && (
              <View>
                <View style={styles.progressMini}>
                  <View style={[styles.progressMiniFill, { width: `${Math.round((r.progress_percent || 0) * 100)}%` }]} />
                </View>
                <Text style={[styles.rewardMeta, { marginTop: 4 }]}>{Math.max(0, r.level - level)} levels to go</Text>
              </View>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
