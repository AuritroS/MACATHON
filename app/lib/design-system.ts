import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const fontFamilies = Platform.select({
  ios: {
    body: 'System',
    headline: 'System',
    mono: 'Menlo',
  },
  android: {
    body: 'sans-serif',
    headline: 'sans-serif-medium',
    mono: 'monospace',
  },
  default: {
    body: 'System',
    headline: 'System',
    mono: 'monospace',
  },
});

export const typography: Record<string, TextStyle> = {
  screenTitle: {
    fontFamily: fontFamilies?.headline,
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontFamily: fontFamilies?.headline,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '700',
  },
  body: {
    fontFamily: fontFamilies?.body,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  bodyStrong: {
    fontFamily: fontFamilies?.body,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
  },
  label: {
    fontFamily: fontFamilies?.body,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  tabLabel: {
    fontFamily: fontFamilies?.body,
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  buttonLabel: {
    fontFamily: fontFamilies?.headline,
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  metric: {
    fontFamily: fontFamilies?.headline,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
  },
};

export const chrome = {
  cardBorderWidth: 1,
  ambientShadow: {
    shadowColor: '#0f172a',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  } satisfies ViewStyle,
};
