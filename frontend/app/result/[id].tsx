import { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, useWindowDimensions } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/src/auth";
import { api, fileUrl } from "@/src/api";
import { useThemeColors } from "@/src/theme-context";
import { spacing, radius, ThemeColors } from "@/src/theme";

const IMG_ASPECT = 3 / 4;

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.surface },
  centerSafe: { flex: 1, backgroundColor: c.surface, alignItems: "center", justifyContent: "center", gap: spacing.md },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, borderBottomWidth: 1, borderBottomColor: c.divider },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 17, fontWeight: "700", color: c.onSurface },
  imageWrap: { borderRadius: radius.lg, overflow: "hidden", backgroundColor: "#000", alignSelf: "center" },
  bboxLabel: { position: "absolute", top: -14, left: 0, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  bboxLabelText: { color: "#fff", fontSize: 9, fontWeight: "700" },
  summaryCard: { flexDirection: "row", gap: spacing.sm, padding: spacing.lg, backgroundColor: c.surfaceSecondary, borderRadius: radius.md, alignItems: "flex-start" },
  summaryText: { flex: 1, color: c.onSurface, fontSize: 14, lineHeight: 20 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: c.onSurface },
  detCard: { padding: spacing.lg, backgroundColor: c.card, borderRadius: radius.md, borderLeftWidth: 4, gap: spacing.md, borderWidth: 1, borderColor: c.border },
  detHeader: { flexDirection: "row" },
  detLabel: { fontSize: 16, fontWeight: "700", color: c.onSurface },
  detBadgeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 4, flexWrap: "wrap" },
  catBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  catBadgeText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  conf: { color: c.muted, fontSize: 12 },
  detBlock: { gap: 4 },
  detBlockTitle: { color: c.muted, fontSize: 11, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
  detBlockText: { color: c.onSurface, fontSize: 13, lineHeight: 19 },
  emptyCard: { padding: spacing.xl, alignItems: "center", gap: spacing.sm, backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: c.onSurface },
  emptyText: { fontSize: 13, color: c.muted, textAlign: "center" },
  ctaBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: c.brandPrimary, paddingVertical: 14, borderRadius: radius.pill },
  ctaText: { color: c.onBrandPrimary, fontWeight: "700", fontSize: 15 },
  errText: { color: c.error, fontWeight: "600" },
  backBtn: { paddingHorizontal: 20, paddingVertical: 10, backgroundColor: c.brandPrimary, borderRadius: radius.pill },
  backBtnText: { color: c.onBrandPrimary, fontWeight: "700" },
  scoreBubble: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, backgroundColor: c.brandPrimary, borderRadius: radius.md, alignSelf: "flex-start" },
  scoreBubbleText: { color: c.onBrandPrimary, fontWeight: "700", fontSize: 13 },
});

export default function Result() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const c = useThemeColors();
  const styles = useMemo(() => makeStyles(c), [c]);
  const { width } = useWindowDimensions();
  const [scan, setScan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try { const s = await api.getScan(id); setScan(s); }
      catch (e: any) { setError(e.message || "Failed to load"); }
      finally { setLoading(false); }
    })();
  }, [id]);

  const del = async () => {
    if (!scan) return;
    try { await api.deleteScan(scan.scan_id); router.replace("/(tabs)/history"); } catch {}
  };

  if (loading) return <SafeAreaView style={styles.centerSafe}><ActivityIndicator color={c.brand} /></SafeAreaView>;
  if (error || !scan) return (
    <SafeAreaView style={styles.centerSafe}>
      <Text style={styles.errText}>{error || "Not found"}</Text>
      <Pressable onPress={() => router.back()} style={styles.backBtn}><Text style={styles.backBtnText}>Back</Text></Pressable>
    </SafeAreaView>
  );

  const imgWidth = width - spacing.lg * 2;
  const imgHeight = imgWidth / IMG_ASPECT;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable testID="result-back" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={c.onSurface} />
        </Pressable>
        <Text style={styles.title}>Scan Results</Text>
        <Pressable testID="result-delete" onPress={del} style={styles.iconBtn}>
          <Ionicons name="trash-outline" size={20} color={c.error} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl }}>
        <View style={[styles.imageWrap, { width: imgWidth, height: imgHeight }]}>
          <Image source={{ uri: fileUrl(scan.image_path, token), headers: token ? { Authorization: `Bearer ${token}` } : undefined }}
            style={StyleSheet.absoluteFill} contentFit="cover" />
          {(scan.detections || []).map((d: any, i: number) => {
            const [x, y, w, h] = d.bbox || [0, 0, 1, 1];
            return (
              <Pressable key={d.id || i} testID={`bbox-${i}`}
                onPress={() => setActiveIdx(activeIdx === i ? null : i)}
                style={{
                  position: "absolute",
                  left: x * imgWidth, top: y * imgHeight,
                  width: w * imgWidth, height: h * imgHeight,
                  borderWidth: 3, borderColor: d.color, borderRadius: 8,
                  backgroundColor: activeIdx === i ? `${d.color}33` : "transparent",
                }}>
                <View style={[styles.bboxLabel, { backgroundColor: d.color }]}>
                  <Text style={styles.bboxLabelText}>{d.label}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {scan.eco_delta > 0 && (
          <View style={styles.scoreBubble}>
            <Ionicons name="add-circle" size={16} color={c.onBrandPrimary} />
            <Text style={styles.scoreBubbleText}>+{scan.eco_delta} eco points earned</Text>
          </View>
        )}

        {scan.summary && (
          <View style={styles.summaryCard}>
            <Ionicons name="sparkles" size={16} color={c.brand} />
            <Text style={styles.summaryText}>{scan.summary}</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Detected items ({(scan.detections || []).length})</Text>
        {(scan.detections || []).length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 32 }}>🤔</Text>
            <Text style={styles.emptyTitle}>Nothing recognized</Text>
            <Text style={styles.emptyText}>Try a clearer, well-lit photo of the item.</Text>
          </View>
        ) : (
          (scan.detections || []).map((d: any, i: number) => (
            <Pressable key={d.id || i} testID={`detection-${i}`}
              onPress={() => setActiveIdx(activeIdx === i ? null : i)}
              style={[styles.detCard, { borderLeftColor: d.color }, activeIdx === i && { backgroundColor: `${d.color}11` }]}>
              <View style={styles.detHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.detLabel}>{d.label}</Text>
                  <View style={styles.detBadgeRow}>
                    <View style={[styles.catBadge, { backgroundColor: d.color }]}>
                      <Text style={styles.catBadgeText}>{d.category_name}</Text>
                    </View>
                    <Text style={styles.conf}>{Math.round((d.confidence || 0) * 100)}% confidence</Text>
                  </View>
                </View>
              </View>
              <View style={styles.detBlock}>
                <Text style={styles.detBlockTitle}>Disposal</Text>
                <Text style={styles.detBlockText}>{d.disposal}</Text>
              </View>
              <View style={styles.detBlock}>
                <Text style={styles.detBlockTitle}>Did you know?</Text>
                <Text style={styles.detBlockText}>{d.fact}</Text>
              </View>
            </Pressable>
          ))
        )}

        <Pressable testID="result-find-centers" onPress={() => router.push("/(tabs)/centers")} style={styles.ctaBtn}>
          <Ionicons name="location" size={18} color={c.onBrandPrimary} />
          <Text style={styles.ctaText}>Find nearby disposal centers</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
