export const colors = {
  surface: "#F9F8F5",
  onSurface: "#2A2B29",
  surfaceSecondary: "#EBE8E0",
  onSurfaceSecondary: "#3A3B39",
  surfaceTertiary: "#DEDCD5",
  onSurfaceTertiary: "#4A4B49",
  surfaceInverse: "#2A2B29",
  onSurfaceInverse: "#F9F8F5",
  brand: "#6E8C6A",
  brandPrimary: "#6E8C6A",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#667F91",
  onBrandSecondary: "#FFFFFF",
  brandTertiary: "#C17D5B",
  onBrandTertiary: "#FFFFFF",
  success: "#6E8C6A",
  warning: "#C17D5B",
  error: "#AD5D54",
  info: "#667F91",
  border: "#DEDCD5",
  borderStrong: "#2A2B29",
  divider: "#EBE8E0",
  muted: "#8A8B87",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = { sm: 6, md: 12, lg: 20, pill: 999 };

export const font = {
  display: "System",
  text: "System",
  sizes: { sm: 12, base: 14, lg: 16, xl: 20, xxl: 24, xxxl: 32 },
};

export const CATEGORY = {
  biodegradable: { name: "Biodegradable", color: "#6E8C6A", icon: "leaf-outline" as const },
  plastic: { name: "Plastic", color: "#667F91", icon: "water-outline" as const },
  recyclable: { name: "Recyclable", color: "#C17D5B", icon: "refresh-outline" as const },
  toxic: { name: "Toxic / Hazardous", color: "#AD5D54", icon: "warning-outline" as const },
};

export type CategoryKey = keyof typeof CATEGORY;
