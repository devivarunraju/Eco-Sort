import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL as string;
const KEY = "ecosort_session_token";

let cachedToken: string | null = null;

export const tokenStore = {
  async get(): Promise<string | null> {
    if (cachedToken) return cachedToken;
    if (Platform.OS === "web") {
      cachedToken = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    } else {
      cachedToken = await SecureStore.getItemAsync(KEY);
    }
    return cachedToken;
  },
  async set(v: string) {
    cachedToken = v;
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") localStorage.setItem(KEY, v);
    } else {
      await SecureStore.setItemAsync(KEY, v);
    }
  },
  async clear() {
    cachedToken = null;
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") localStorage.removeItem(KEY);
    } else {
      await SecureStore.deleteItemAsync(KEY);
    }
  },
};

export function fileUrl(path: string, token: string | null): string {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const t = token ? `?token=${encodeURIComponent(token)}` : "";
  return `${BASE}/api/files/${encoded}${t}`;
}

async function req<T>(method: string, path: string, body?: any, isForm = false): Promise<T> {
  const token = await tokenStore.get();
  const headers: any = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (!isForm && body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    await tokenStore.clear();
  }
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      detail = j.detail || detail;
    } catch {}
    throw new Error(detail);
  }
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return res.json();
  return res.text() as any;
}

export const api = {
  signup: (email: string, password: string, name: string) =>
    req<{ session_token: string; user: any }>("POST", "/auth/signup", { email, password, name }),
  login: (email: string, password: string) =>
    req<{ session_token: string; user: any }>("POST", "/auth/login", { email, password }),
  authSession: (session_id: string) =>
    req<{ session_token: string; user: any }>("POST", "/auth/session", { session_id }),
  me: () => req<{ user: any }>("GET", "/auth/me"),
  logout: () => req<{ ok: boolean }>("POST", "/auth/logout"),

  upload: async (uri: string, name: string, type: string) => {
    const form = new FormData();
    if (Platform.OS === "web") {
      const blob = await (await fetch(uri)).blob();
      form.append("file", blob, name);
    } else {
      form.append("file", { uri, name, type } as any);
    }
    return req<{ path: string }>("POST", "/upload", form, true);
  },

  createScan: (image_path: string, latitude?: number, longitude?: number, location_name?: string) =>
    req<any>("POST", "/scans", { image_path, latitude, longitude, location_name }),
  listScans: () => req<{ scans: any[] }>("GET", "/scans"),
  getScan: (id: string) => req<any>("GET", `/scans/${id}`),
  deleteScan: (id: string) => req<{ ok: boolean }>("DELETE", `/scans/${id}`),

  assistant: (message: string, session_id?: string) =>
    req<{ session_id: string; reply: string }>("POST", "/assistant", { message, session_id }),

  centers: (lat: number, lng: number) =>
    req<{ centers: any[] }>("GET", `/centers?lat=${lat}&lng=${lng}`),
  stats: () => req<any>("GET", "/me/stats"),
  rewards: () => req<{ level: number; eco_score: number; rewards: any[] }>("GET", "/me/rewards"),
  facts: () => req<{ facts: string[] }>("GET", "/facts"),
};
