import {
  PixelRatio,
  Platform,
  type TextStyle,
  type ViewStyle,
} from "react-native";

export const UI_SCALE = 1.3;

export function scaleSize(value: number): number {
  return PixelRatio.roundToNearestPixel(value * UI_SCALE);
}

export const scaleFont = scaleSize;

export const screenGutter = 12;

export const spacing = {
  xs: scaleSize(4),
  sm: scaleSize(8),
  md: scaleSize(12),
  lg: scaleSize(16),
  xl: scaleSize(20),
  xxl: scaleSize(24),
  xxxl: scaleSize(32),
} as const;

export const radius = {
  sm: scaleSize(10),
  md: scaleSize(14),
  lg: scaleSize(18),
  xl: scaleSize(24),
  pill: 999,
} as const;

export const fontFamilies = Platform.select({
  ios: {
    body: "System",
    headline: "System",
    mono: "Menlo",
  },
  android: {
    body: "sans-serif",
    headline: "sans-serif-medium",
    mono: "monospace",
  },
  default: {
    body: "System",
    headline: "System",
    mono: "monospace",
  },
});

export const typography: Record<string, TextStyle> = {
  screenTitle: {
    fontFamily: fontFamilies?.headline,
    fontSize: scaleFont(28),
    lineHeight: scaleFont(32),
    fontWeight: "700",
    letterSpacing: scaleSize(-0.4),
  },
  sectionTitle: {
    fontFamily: fontFamilies?.headline,
    fontSize: scaleFont(18),
    lineHeight: scaleFont(22),
    fontWeight: "700",
  },
  body: {
    fontFamily: fontFamilies?.body,
    fontSize: scaleFont(15),
    lineHeight: scaleFont(22),
    fontWeight: "500",
  },
  bodyStrong: {
    fontFamily: fontFamilies?.body,
    fontSize: scaleFont(15),
    lineHeight: scaleFont(22),
    fontWeight: "700",
  },
  label: {
    fontFamily: fontFamilies?.body,
    fontSize: scaleFont(11),
    lineHeight: scaleFont(14),
    fontWeight: "700",
    letterSpacing: scaleSize(1),
    textTransform: "uppercase",
  },
  tabLabel: {
    fontFamily: fontFamilies?.body,
    fontSize: scaleFont(10),
    lineHeight: scaleFont(12),
    fontWeight: "700",
    letterSpacing: scaleSize(1),
    textTransform: "uppercase",
  },
  buttonLabel: {
    fontFamily: fontFamilies?.headline,
    fontSize: scaleFont(15),
    lineHeight: scaleFont(18),
    fontWeight: "800",
    letterSpacing: scaleSize(1.2),
    textTransform: "uppercase",
  },
  metric: {
    fontFamily: fontFamilies?.headline,
    fontSize: scaleFont(22),
    lineHeight: scaleFont(24),
    fontWeight: "700",
  },
};

export const chrome = {
  cardBorderWidth: 1,
  ambientShadow: {
    shadowColor: "#0f172a",
    shadowOpacity: 0.18,
    shadowRadius: scaleSize(18),
    shadowOffset: { width: 0, height: scaleSize(10) },
    elevation: scaleSize(6),
  } satisfies ViewStyle,
};
