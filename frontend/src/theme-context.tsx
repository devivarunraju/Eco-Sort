import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { Appearance } from "react-native";
import { lightColors, darkColors, ThemeColors } from "./theme";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY = "ecosort_theme_pref";
type Mode = "system" | "light" | "dark";

type Ctx = {
  mode: Mode;
  scheme: "light" | "dark";
  colors: ThemeColors;
  setMode: (m: Mode) => void;
  toggle: () => void;
};

const ThemeCtx = createContext<Ctx | null>(null);

async function readPref(): Promise<Mode> {
  try {
    if (Platform.OS === "web") {
      const v = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
      return (v as Mode) || "system";
    }
    return ((await SecureStore.getItemAsync(KEY)) as Mode) || "system";
  } catch {
    return "system";
  }
}

async function writePref(m: Mode) {
  try {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") localStorage.setItem(KEY, m);
    } else {
      await SecureStore.setItemAsync(KEY, m);
    }
  } catch {}
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<Mode>("system");
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">(Appearance.getColorScheme() === "dark" ? "dark" : "light");

  useEffect(() => {
    (async () => {
      const p = await readPref();
      setModeState(p);
    })();
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme === "dark" ? "dark" : "light");
    });
    return () => sub.remove();
  }, []);

  const scheme: "light" | "dark" = mode === "system" ? systemScheme : mode;
  const colors = scheme === "dark" ? darkColors : lightColors;

  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    writePref(m);
  }, []);

  const toggle = useCallback(() => {
    const next: Mode = scheme === "dark" ? "light" : "dark";
    setModeState(next);
    writePref(next);
  }, [scheme]);

  return (
    <ThemeCtx.Provider value={{ mode, scheme, colors, setMode, toggle }}>
      {children}
    </ThemeCtx.Provider>
  );
}

export function useTheme(): Ctx {
  const v = useContext(ThemeCtx);
  if (!v) throw new Error("useTheme must be used inside ThemeProvider");
  return v;
}

export function useThemeColors(): ThemeColors {
  return useTheme().colors;
}
