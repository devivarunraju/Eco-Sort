import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { api, tokenStore } from "./api";

WebBrowser.maybeCompleteAuthSession();

type User = {
  user_id: string;
  email: string;
  name: string;
  picture?: string | null;
  eco_score: number;
  scan_count: number;
};

type Ctx = {
  user: User | null;
  loading: boolean;
  token: string | null;
  signupEmail: (e: string, p: string, n: string) => Promise<void>;
  loginEmail: (e: string, p: string) => Promise<void>;
  loginGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthCtx = createContext<Ctx>({} as any);

const processedSessions = new Set<string>();

function extractSessionId(url: string): string | null {
  const m = url.match(/[?#&]session_id=([^&#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);

  const exchangeSessionId = useCallback(async (sid: string) => {
    if (processedSessions.has(sid)) return;
    processedSessions.add(sid);
    const res = await api.authSession(sid);
    await tokenStore.set(res.session_token);
    setToken(res.session_token);
    setUser(res.user);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const t = await tokenStore.get();
      if (!t) {
        setUser(null);
        setToken(null);
        return;
      }
      const me = await api.me();
      setUser(me.user);
      setToken(t);
    } catch {
      setUser(null);
      setToken(null);
    }
  }, []);

  // Bootstrap
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // Web: parse hash/search for session_id
        if (Platform.OS === "web" && typeof window !== "undefined") {
          const url = window.location.href;
          const sid = extractSessionId(url);
          if (sid) {
            try {
              await exchangeSessionId(sid);
              // clean URL
              const clean = new URL(window.location.href);
              clean.hash = "";
              clean.searchParams.delete("session_id");
              window.history.replaceState(window.history.state, "", clean.toString());
            } catch (e) {
              console.warn("session exchange failed", e);
            }
          }
        } else {
          // Native cold-start deep link
          const initial = await Linking.getInitialURL();
          if (initial) {
            const sid = extractSessionId(initial);
            if (sid) {
              try {
                await exchangeSessionId(sid);
              } catch (e) {
                console.warn("cold session exchange failed", e);
              }
            }
          }
        }
        await refresh();
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    let sub: any;
    if (Platform.OS !== "web") {
      sub = Linking.addEventListener("url", ({ url }) => {
        const sid = extractSessionId(url);
        if (sid) {
          exchangeSessionId(sid).catch((e) => console.warn(e));
        } else {
          setPendingUrl(url);
        }
      });
    }
    return () => {
      mounted = false;
      if (sub) sub.remove();
    };
  }, [exchangeSessionId, refresh]);

  const signupEmail = async (email: string, password: string, name: string) => {
    const res = await api.signup(email, password, name);
    await tokenStore.set(res.session_token);
    setToken(res.session_token);
    setUser(res.user);
  };

  const loginEmail = async (email: string, password: string) => {
    const res = await api.login(email, password);
    await tokenStore.set(res.session_token);
    setToken(res.session_token);
    setUser(res.user);
  };

  const loginGoogle = async () => {
    let redirectUrl: string;
    if (Platform.OS === "web") {
      redirectUrl = window.location.origin + "/";
    } else {
      redirectUrl = Linking.createURL("");
    }
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;

    if (Platform.OS === "web") {
      window.location.href = authUrl;
      return;
    }
    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
    let url: string | null = null;
    if (result.type === "success" && (result as any).url) {
      url = (result as any).url;
    }
    if (!url && pendingUrl) url = pendingUrl;
    if (!url) url = await Linking.getInitialURL();
    if (!url) throw new Error("Google login was cancelled");
    const sid = extractSessionId(url);
    if (!sid) throw new Error("Missing session id");
    await exchangeSessionId(sid);
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {}
    await tokenStore.clear();
    setUser(null);
    setToken(null);
  };

  return (
    <AuthCtx.Provider value={{ user, loading, token, signupEmail, loginEmail, loginGoogle, logout, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
