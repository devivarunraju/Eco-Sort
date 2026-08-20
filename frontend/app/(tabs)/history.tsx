import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, RefreshControl, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/src/auth";
import { api, fileUrl } from "@/src/api";
import { useThemeColors } from "@/src/theme-context";
import { spacing, radius, ThemeColors } from "@/src/theme";

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.surface },
  header: { padding: spacing.lg, paddingBottom: spacing.sm },
  title: { fontSize: 26, fontWeight: "700", color: c.onSurface },
  subtitle: { color: c.muted, fontSize: 13, marginTop: 2 },
  card: { flexDirection: "row", backgroundColor: c.card, borderRadius: radius.lg, overflow: "hidden", borderWidth: 1, borderColor: c.border },
  thumb: { width: 110, height: 130 },
  cardBody: { flex: 1, padding: spacing.md, gap: 6 },
  date: { color: c.muted, fontSize: 11, fontWeight: "600" },
  summary: { color: c.onSurface, fontSize: 14, fontWeight: "600" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 4 },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  chipText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  moreChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: c.surfaceSecondary },
  moreText: { color: c.onSurface, fontSize: 10, fontWeight: "700" },
  locRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  locText: { color: c.muted, fontSize: 11 },
  empty: { alignItems: "center", padding: spacing.xxxl, gap: spacing.md },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: c.onSurface },
  emptyText: { color: c.muted, fontSize: 13 },
});

export default function History() {
  const { token } = useAuth();
  const router = useRouter();
  const c = useThemeColors();
  const styles = useMemo(() => makeStyles(c), [c]);
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { const s = await api.listScans(); setScans(s.scans); }
    catch (e) { console.warn(e); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const renderItem = ({ item }: { item: any }) => {
    const date = new Date(item.created_at);
    return (
      <Pressable testID={`history-item-${item.scan_id}`}
        onPress={() => router.push(`/result/${item.scan_id}`)}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
        <Image source={{ uri: fileUrl(item.image_path, token), headers: token ? { Authorization: `Bearer ${token}` } : undefined }}
          style={styles.thumb} contentFit="cover" />
        <View style={styles.cardBody}>
          <Text style={styles.date}>{date.toLocaleDateString()} · {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text>
          <Text style={styles.summary} numberOfLines={2}>{item.summary || "Waste scan"}</Text>
          <View style={styles.chipsRow}>
            {(item.detections || []).slice(0, 4).map((d: any, i: number) => (
              <View key={i} style={[styles.chip, { backgroundColor: d.color }]}>
                <Text style={styles.chipText}>{d.label}</Text>
              </View>
            ))}
            {(item.detections || []).length > 4 && (
              <View style={styles.moreChip}><Text style={styles.moreText}>+{item.detections.length - 4}</Text></View>
            )}
          </View>
          {item.location_name && (
            <View style={styles.locRow}>
              <Ionicons name="location-outline" size={12} color={c.muted} />
              <Text style={styles.locText}>{item.location_name}</Text>
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
        <Text style={styles.subtitle}>Your waste journey</Text>
      </View>
      {loading ? (
        <ActivityIndicator color={c.brand} style={{ marginTop: spacing.xxl }} />
      ) : (
        <FlatList data={scans} keyExtractor={(i) => i.scan_id} renderItem={renderItem}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.brand} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={{ fontSize: 48 }}>📦</Text>
              <Text style={styles.emptyTitle}>No scans yet</Text>
              <Text style={styles.emptyText}>Head to the scanner tab to start.</Text>
            </View>
          } />
      )}
    </SafeAreaView>
  );
}
