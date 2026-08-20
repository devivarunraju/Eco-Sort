import { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator, Platform, Linking as RNLinking } from "react-native";
import * as Location from "expo-location";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { colors, spacing, radius, CATEGORY, CategoryKey } from "@/src/theme";

export default function Centers() {
  const [centers, setCenters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | CategoryKey>("all");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      let lat = 12.9716, lng = 77.5946;
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        try {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          lat = pos.coords.latitude; lng = pos.coords.longitude;
        } catch {}
      }
      const res = await api.centers(lat, lng);
      setCenters(res.centers);
    } catch (e: any) {
      setError(e.message || "Failed to load centers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = filter === "all" ? centers : centers.filter((c) => c.types.includes(filter));

  const openMap = (lat: number, lng: number, name: string) => {
    const label = encodeURIComponent(name);
    const url = Platform.select({
      ios: `maps://?q=${label}&ll=${lat},${lng}`,
      android: `geo:${lat},${lng}?q=${lat},${lng}(${label})`,
      default: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    })!;
    RNLinking.openURL(url).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Nearby centers</Text>
        <Text style={styles.subtitle}>Drop-off & recycling points near you</Text>
      </View>

      <View style={styles.chipRowWrap}>
        <FlatList
          horizontal
          data={[
            { key: "all", label: "All", color: colors.onSurface },
            ...(Object.keys(CATEGORY) as CategoryKey[]).map((k) => ({ key: k, label: CATEGORY[k].name, color: CATEGORY[k].color })),
          ]}
          keyExtractor={(i) => i.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}
          renderItem={({ item }) => {
            const selected = filter === (item.key as any);
            return (
              <Pressable
                testID={`centers-filter-${item.key}`}
                onPress={() => setFilter(item.key as any)}
                style={[styles.filterChip, selected && { backgroundColor: item.color, borderColor: item.color }]}
              >
                <Text style={[styles.filterText, selected && { color: "#fff" }]}>{item.label}</Text>
              </Pressable>
            );
          }}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xxl }} />
      ) : error ? (
        <View style={styles.empty}>
          <Text style={{ fontSize: 40 }}>📍</Text>
          <Text style={styles.emptyTitle}>{error}</Text>
          <Pressable onPress={load} style={styles.retry}><Text style={styles.retryText}>Retry</Text></Pressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }}
          renderItem={({ item }) => (
            <View testID={`center-${item.id}`} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.address}>{item.address}</Text>
                <View style={styles.metaRow}>
                  <Ionicons name="time-outline" size={12} color={colors.muted} />
                  <Text style={styles.meta}>{item.hours}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Ionicons name="call-outline" size={12} color={colors.muted} />
                  <Text style={styles.meta}>{item.phone}</Text>
                </View>
                <View style={styles.chipsRow}>
                  {item.types.map((t: CategoryKey) => (
                    <View key={t} style={[styles.tag, { backgroundColor: CATEGORY[t]?.color || colors.brand }]}>
                      <Text style={styles.tagText}>{CATEGORY[t]?.name || t}</Text>
                    </View>
                  ))}
                </View>
              </View>
              <View style={styles.rightCol}>
                <Text style={styles.dist}>{item.distance_km} km</Text>
                <Pressable
                  testID={`center-directions-${item.id}`}
                  onPress={() => openMap(item.latitude, item.longitude, item.name)}
                  style={styles.dirBtn}
                >
                  <Ionicons name="navigate" size={16} color="#fff" />
                </Pressable>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={{ fontSize: 40 }}>🔎</Text>
              <Text style={styles.emptyTitle}>No centers match</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: { padding: spacing.lg, paddingBottom: spacing.sm },
  title: { fontSize: 26, fontWeight: "700", color: colors.onSurface },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 2 },
  chipRowWrap: { height: 56, justifyContent: "center" },
  filterChip: {
    height: 36, paddingHorizontal: 14, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: "#fff",
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  filterText: { fontSize: 12, fontWeight: "600", color: colors.onSurface },
  card: { flexDirection: "row", padding: spacing.lg, backgroundColor: "#fff", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, gap: spacing.md },
  name: { fontSize: 15, fontWeight: "700", color: colors.onSurface },
  address: { color: colors.muted, fontSize: 12, marginTop: 2 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  meta: { color: colors.onSurfaceSecondary, fontSize: 12 },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: spacing.sm },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  tagText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  rightCol: { alignItems: "center", justifyContent: "space-between" },
  dist: { fontWeight: "700", color: colors.onSurface },
  dirBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandSecondary, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", padding: spacing.xxxl, gap: spacing.md },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: colors.onSurface },
  retry: { paddingHorizontal: spacing.lg, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.brandPrimary },
  retryText: { color: "#fff", fontWeight: "700" },
});
