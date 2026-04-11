import { Platform } from 'react-native';
import { darkTheme, lightTheme } from '@/lib/tokens';
import { fontFamilies } from '@/lib/design-system';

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
    sans:    fontFamilies?.body ?? 'System',
    serif:   'ui-serif',
    rounded: fontFamilies?.headline ?? 'System',
    mono:    fontFamilies?.mono ?? 'Menlo',
  },
  default: {
    sans:    fontFamilies?.body ?? 'normal',
    serif:   'serif',
    rounded: fontFamilies?.headline ?? 'normal',
    mono:    fontFamilies?.mono ?? 'monospace',
  },
  web: {
    sans:    "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif:   "Georgia, 'Times New Roman', serif",
    rounded: "'Space Grotesk', 'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono:    "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
