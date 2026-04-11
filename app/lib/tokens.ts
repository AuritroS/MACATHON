// ─────────────────────────────────────────────────────────────────────────────
// Sentinel Design Tokens
// Single source of truth for all colors, surfaces, and semantic values.
// Import this file anywhere in the mobile app to access the current theme.
// ─────────────────────────────────────────────────────────────────────────────

// ── Raw palette ──────────────────────────────────────────────────────────────
export const palette = {
  // Neutral scale (dark → light)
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

  // Primary blue
  blue300: "#93c5fd",
  blue400: "#60a5fa",
  blue500: "#6ab2ff",
  

  // Status
  red600: "#dc2626",
  green600: "#16a34a",

  // Hazard semantic
  amber500: "#f59e0b",
  cyan500: "#06b6d4",
  blue500h: "#3b82f6",
  orange500: "#f97316",
  red500: "#ef4444",
  purple500: "#d946ef",
  yellow600: "#ca8a04",
} as const;

// ── Hazard colors (shared across web + mobile) ───────────────────────────────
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

// Magnitude-based earthquake colors
export const eqColors = {
  low: "#facc15",
  medium: palette.amber500,
  high: palette.red500,
} as const;

// Status colors
export const statusColors = {
  DANGER: palette.red600,
  SAFE: palette.green600,
  UNKNOWN: palette.grey400,
} as const;

// ── Theme definition ─────────────────────────────────────────────────────────
export interface Theme {
  // Surfaces (elevation system)
  bg: string;
  surfaceLow: string;
  surface: string;
  surfaceHigh: string;
  surfaceHighest: string;

  // Borders
  border: string;
  borderSubtle: string;

  // Text hierarchy
  textPrimary: string; // headings, key values
  textSecondary: string; // body, values
  textMuted: string; // supporting info
  textFaint: string; // labels, metadata
  textDisabled: string; // inactive, placeholders

  // Interactive
  primary: string; // links, active elements
  primarySubtle: string; // muted tint backgrounds

  // Semantic
  danger: string;
  safe: string;

  // Map overlay
  mapOverlayStart: string;
  mapOverlayEnd: string;
}

export type ThemeName = 'light' | 'dark';

export const darkTheme: Theme = {
  bg: palette.grey900,
  surfaceLow: palette.grey850,
  surface: palette.grey800,
  surfaceHigh: palette.grey750,
  surfaceHighest: palette.grey700,

  border: palette.grey600,
  borderSubtle: "rgba(255,255,255,0.05)",

  textPrimary: palette.white,
  textSecondary: palette.grey200,
  textMuted: palette.grey300,
  textFaint: palette.grey400,
  textDisabled: palette.grey500,

  primary: palette.blue500,
  primarySubtle: "rgba(106,178,255,0.12)",

  danger: palette.red600,
  safe: palette.green600,

  mapOverlayStart: "rgba(12,14,18,0.00)",
  mapOverlayEnd: "rgba(12,14,18,0.30)",
};

export const lightTheme: Theme = {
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

  mapOverlayStart: "rgba(248,250,252,0.00)",
  mapOverlayEnd: "rgba(248,250,252,0.20)",
};

// ── useTheme hook ─────────────────────────────────────────────────────────────
// Set forceTheme to 'light' or 'dark' to override OS preference app-wide.
// Set to null to follow the device setting automatically.
export const forceTheme: 'light' | 'dark' | null = 'dark';

import { useColorScheme } from 'react-native';

export function resolveThemeName(
  scheme?: 'light' | 'dark' | null,
): ThemeName {
  return forceTheme ?? (scheme === 'light' ? 'light' : 'dark');
}

export function getTheme(themeName: ThemeName): Theme {
  return themeName === 'dark' ? darkTheme : lightTheme;
}

export function useTheme(): Theme {
  const scheme = useColorScheme();
  return getTheme(resolveThemeName(scheme));
}
