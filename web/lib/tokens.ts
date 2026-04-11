// ─────────────────────────────────────────────────────────────────────────────
// Sentinel Design Tokens — Web
// Mirrors app/lib/tokens.ts. CSS custom properties in globals.css are generated
// from these values. To change the theme, update both this file and globals.css.
// ─────────────────────────────────────────────────────────────────────────────

// ── Raw palette ──────────────────────────────────────────────────────────────
export const palette = {
  grey950: "#07090d",
  grey900: "#0c0e12",
  grey850: "#111318",
  grey800: "#171a1f",
  grey750: "#1d2025",
  grey700: "#23262c",
  grey600: "#334155",
  grey500: "#475569",
  grey400: "#64748b",
  grey300: "#94a3b8",
  grey200: "#cbd5e1",
  grey100: "#e2e8f0",
  grey50: "#f1f5f9",
  white: "#f6f6fc",

  blue300: "#93c5fd",
  blue400: "#60a5fa",
  blue500: "#6ab2ff",

  red600: "#dc2626",
  green600: "#16a34a",

  amber500: "#f59e0b",
  cyan500: "#06b6d4",
  blue500h: "#3b82f6",
  orange500: "#f97316",
  red500: "#ef4444",
  purple500: "#d946ef",
  yellow600: "#ca8a04",
} as const;

// ── Hazard colors (identical in web + mobile) ─────────────────────────────────
export const hazardColors = {
  earthquake: palette.amber500,
  tsunami: palette.cyan500,
  flood: palette.blue500h,
  storm: palette.orange500,
  wildfire: palette.red500,
  volcano: palette.purple500,
  drought: palette.yellow600,
  unknown: palette.grey300,
} as const;

export const eqColors = {
  low: "#facc15",
  medium: palette.amber500,
  high: palette.red500,
} as const;

export const statusColors = {
  DANGER: palette.red600,
  SAFE: palette.green600,
  UNKNOWN: palette.grey400,
} as const;

// ── Dark theme (CSS var equivalents) ─────────────────────────────────────────
// These match the :root values in globals.css exactly.
export const darkTheme = {
  bg: palette.grey900, // --background, --surface
  surfaceLow: palette.grey850, // --surface-container-low
  surface: palette.grey800, // --surface-container
  surfaceHigh: palette.grey750, // --surface-container-high
  surfaceHighest: palette.grey700, // --surface-container-highest

  border: palette.grey600,
  borderSubtle: "rgba(70,72,77,0.15)",

  textPrimary: palette.white, // --on-surface
  textSecondary: palette.grey200,
  textMuted: palette.grey300, // --on-surface-variant
  textFaint: palette.grey400,
  textDisabled: palette.grey500,

  primary: palette.blue500, // --primary
  primarySubtle: "rgba(106,178,255,0.12)",

  danger: palette.red600, // --error
  safe: palette.green600,
} as const;

// ── Light theme ───────────────────────────────────────────────────────────────
export const lightTheme = {
  bg: "#f8fafc",
  surfaceLow: "#f1f5f9",
  surface: "#ffffff",
  surfaceHigh: "#f8fafc",
  surfaceHighest: "#e2e8f0",

  border: "#cbd5e1",
  borderSubtle: "rgba(0,0,0,0.06)",

  textPrimary: "#0f172a",
  textSecondary: "#1e293b",
  textMuted: "#475569",
  textFaint: "#64748b",
  textDisabled: "#94a3b8",

  primary: "#2563eb",
  primarySubtle: "rgba(37,99,235,0.08)",

  danger: "#dc2626",
  safe: "#16a34a",
} as const;
