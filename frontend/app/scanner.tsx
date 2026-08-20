import { useState, useRef } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator, Platform } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/src/api";
import { colors, spacing, radius } from "@/src/theme";

export default function Scanner() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<"back" | "front">("back");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);

  const runScan = async (uri: string, mime: string, name: string) => {
    setProcessing(true);
    setError(null);
    try {
      const upload = await api.upload(uri, name, mime);
      let lat: number | undefined, lng: number | undefined, locName: string | undefined;
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === "granted") {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          lat = pos.coords.latitude; lng = pos.coords.longitude;
        }
      } catch {}
      const scan = await api.createScan(upload.path, lat, lng, locName);
      try { await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
      router.replace(`/result/${scan.scan_id}`);
    } catch (e: any) {
      setError(e.message || "Scan failed");
      setProcessing(false);
    }
  };

  const capture = async () => {
    if (!cameraRef.current || processing) return;
    try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); } catch {}
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (photo?.uri) await runScan(photo.uri, "image/jpeg", `capture-${Date.now()}.jpg`);
    } catch (e: any) {
      setError(e.message || "Camera failed");
    }
  };

  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
      });
      if (!res.canceled && res.assets?.[0]) {
        const a = res.assets[0];
        await runScan(a.uri, a.mimeType || "image/jpeg", a.fileName || `pick-${Date.now()}.jpg`);
      }
    } catch (e: any) {
      setError(e.message || "Gallery failed");
    }
  };

  if (!permission) return <View style={styles.center}><ActivityIndicator color={colors.brand} /></View>;

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: colors.surface }]}>
        <Text style={{ fontSize: 40 }}>📷</Text>
        <Text style={styles.permTitle}>Camera permission needed</Text>
        <Text style={styles.permText}>Allow camera access to scan waste items.</Text>
        <Pressable testID="request-camera-perm" onPress={requestPermission} style={styles.primaryBtn}>
          <Text style={styles.primaryText}>Grant access</Text>
        </Pressable>
        <Pressable onPress={pickImage} style={styles.secondaryBtn}>
          <Text style={styles.secondaryText}>Or upload from gallery</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={styles.backLink}>
          <Text style={styles.backLinkText}>Cancel</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container} testID="scanner-screen">
      {Platform.OS !== "web" ? (
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing} />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#000" }]} />
      )}
      <SafeAreaView style={styles.overlay} edges={["top", "bottom"]}>
        <View style={styles.topBar}>
          <Pressable testID="scanner-close" onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="close" size={22} color="#fff" />
          </Pressable>
          <Text style={styles.topText}>Point camera at waste</Text>
          <Pressable
            testID="scanner-flip"
            onPress={() => setFacing((f) => (f === "back" ? "front" : "back"))}
            style={styles.iconBtn}
          >
            <Ionicons name="camera-reverse" size={22} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.frame}>
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.bottomBar}>
          <Pressable testID="scanner-gallery" onPress={pickImage} style={styles.iconBtnLg}>
            <Ionicons name="images" size={26} color="#fff" />
          </Pressable>
          <Pressable
            testID="scanner-capture"
            onPress={capture}
            disabled={processing}
            style={[styles.captureBtn, processing && { opacity: 0.5 }]}
          >
            {processing ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <View style={styles.captureInner} />
            )}
          </Pressable>
          <View style={styles.iconBtnLg} />
        </View>

        {processing && (
          <View style={styles.processingOverlay} pointerEvents="none">
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.processingText}>Analyzing with AI...</Text>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.md },
  overlay: { flex: 1, justifyContent: "space-between" },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: spacing.lg },
  topText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  iconBtnLg: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center" },
  frame: { alignSelf: "center", width: 260, height: 260, marginTop: spacing.xxl },
  corner: { position: "absolute", width: 32, height: 32, borderColor: "#fff" },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 16 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 16 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 16 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 16 },
  bottomBar: { flexDirection: "row", justifyContent: "space-around", alignItems: "center", padding: spacing.xl },
  captureBtn: { width: 82, height: 82, borderRadius: 41, borderWidth: 4, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  captureInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.brandPrimary },
  errorBox: { position: "absolute", top: 80, alignSelf: "center", backgroundColor: "rgba(173,93,84,0.9)", paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill },
  errorText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  processingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", gap: spacing.md },
  processingText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  permTitle: { fontSize: 20, fontWeight: "700", color: colors.onSurface },
  permText: { color: colors.muted, textAlign: "center" },
  primaryBtn: { backgroundColor: colors.brandPrimary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: radius.pill, marginTop: spacing.md },
  primaryText: { color: "#fff", fontWeight: "700" },
  secondaryBtn: { paddingVertical: 10 },
  secondaryText: { color: colors.brandSecondary, fontWeight: "600" },
  backLink: { paddingVertical: 10, marginTop: spacing.md },
  backLinkText: { color: colors.muted },
});
