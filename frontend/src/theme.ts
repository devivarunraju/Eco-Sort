// Palette
export const lightColors = {
  surface: "#F9F8F5",
  onSurface: "#2A2B29",
  surfaceSecondary: "#EBE8E0",
  onSurfaceSecondary: "#3A3B39",
  surfaceTertiary: "#DEDCD5",
  onSurfaceTertiary: "#4A4B49",
  surfaceInverse: "#2A2B29",
  onSurfaceInverse: "#F9F8F5",
  card: "#FFFFFF",
  onCard: "#2A2B29",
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
  overlay: "rgba(0,0,0,0.5)",
};

export const darkColors: typeof lightColors = {
  surface: "#141614",
  onSurface: "#F1EFE9",
  surfaceSecondary: "#1E211E",
  onSurfaceSecondary: "#D8D6CE",
  surfaceTertiary: "#2A2E2A",
  onSurfaceTertiary: "#BFBDB4",
  surfaceInverse: "#F1EFE9",
  onSurfaceInverse: "#141614",
  card: "#1E211E",
  onCard: "#F1EFE9",
  brand: "#8FB088",
  brandPrimary: "#8FB088",
  onBrandPrimary: "#0F1210",
  brandSecondary: "#8AA5B6",
  onBrandSecondary: "#0F1210",
  brandTertiary: "#D89D7E",
  onBrandTertiary: "#0F1210",
  success: "#8FB088",
  warning: "#D89D7E",
  error: "#D07F76",
  info: "#8AA5B6",
  border: "#2F332F",
  borderStrong: "#F1EFE9",
  divider: "#242724",
  muted: "#8F8F87",
  overlay: "rgba(0,0,0,0.65)",
};

export type ThemeColors = typeof lightColors;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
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

// ---------- Eco Level System ----------
// L1-L30: 100 points per level. L31+: 200 points per level.
// Points needed to REACH level N (i.e. the floor of level N):
export function pointsNeededForLevel(level: number): number {
  if (level <= 1) return 0;
  if (level <= 30) return (level - 1) * 100;
  return 3000 + (level - 31) * 200;
}

export function levelFromScore(score: number): number {
  if (score < 0) return 1;
  if (score < 3000) return Math.floor(score / 100) + 1;
  return 31 + Math.floor((score - 3000) / 200);
}

export function levelProgress(score: number): {
  level: number;
  next_level: number;
  current_floor: number;
  next_floor: number;
  in_level: number;
  span: number;
  percent: number;
} {
  const level = levelFromScore(score);
  const current_floor = pointsNeededForLevel(level);
  const next_floor = pointsNeededForLevel(level + 1);
  const span = next_floor - current_floor;
  const in_level = score - current_floor;
  const percent = span > 0 ? in_level / span : 1;
  return { level, next_level: level + 1, current_floor, next_floor, in_level, span, percent };
}

// ---------- Rewards ----------
export type Reward = {
  level: number;
  name: string;
  description: string;
  emoji: string;
};

export const REWARDS: Reward[] = [
  { level: 10, name: "Recycled Cotton Tote Bag", description: "Ditch single-use plastic with our organic cotton tote.", emoji: "👜" },
  { level: 20, name: "Bamboo Water Bottle", description: "Reusable, biodegradable, and beautiful.", emoji: "🎋" },
  { level: 30, name: "Organic Cotton Hoodie", description: "Cozy hoodie with the Eco Sort AI leaf logo.", emoji: "👕" },
  { level: 40, name: "Wooden Utensil Travel Set", description: "Skip disposable cutlery on every meal out.", emoji: "🥢" },
  { level: 50, name: "Solar-Powered Charger", description: "Charge devices with clean sunlight.", emoji: "🔋" },
  { level: 60, name: "Reusable Straw Set", description: "Stainless steel straws with a hemp pouch.", emoji: "🥤" },
  { level: 70, name: "Home Compost Bin", description: "Turn food scraps into rich soil at home.", emoji: "🪴" },
  { level: 80, name: "Seed Bomb Kit", description: "Wildflower seed balls to green up your city.", emoji: "🌱" },
  { level: 90, name: "Beeswax Food Wrap Set", description: "Replace plastic wrap forever.", emoji: "🐝" },
  { level: 100, name: "Recycled Journal Set", description: "Notebooks made from post-consumer paper.", emoji: "📓" },
];

export function unlockedRewards(level: number): Reward[] {
  return REWARDS.filter((r) => level >= r.level);
}
