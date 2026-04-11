import { Platform } from 'react-native';
import { darkTheme, lightTheme } from '@/lib/tokens';

// Colors keyed by color scheme — consumed by _layout.tsx via useColorScheme()
export const Colors = {
  light: {
    text:            lightTheme.textPrimary,
    background:      lightTheme.bg,
    tint:            lightTheme.primary,
    icon:            lightTheme.textFaint,
    tabIconDefault:  lightTheme.textFaint,
    tabIconSelected: lightTheme.primary,
  },
  dark: {
    text:            darkTheme.textPrimary,
    background:      darkTheme.bg,
    tint:            darkTheme.primary,
    icon:            darkTheme.textFaint,
    tabIconDefault:  darkTheme.textFaint,
    tabIconSelected: darkTheme.primary,
  },
};

// Re-export useTheme so components can import from one place
export { useTheme } from '@/lib/tokens';

export const Fonts = Platform.select({
  ios: {
    sans:    'system-ui',
    serif:   'ui-serif',
    rounded: 'ui-rounded',
    mono:    'ui-monospace',
  },
  default: {
    sans:    'normal',
    serif:   'serif',
    rounded: 'normal',
    mono:    'monospace',
  },
  web: {
    sans:    "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif:   "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono:    "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
