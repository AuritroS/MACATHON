import { ThemeProvider, type Theme } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { getTheme, resolveThemeName } from '@/lib/tokens';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const themeName = resolveThemeName(colorScheme);
  const theme = getTheme(themeName);
  const navigationTheme: Theme = {
    dark: themeName === 'dark',
    colors: {
      primary: theme.primary,
      background: theme.bg,
      card: theme.surface,
      text: theme.textPrimary,
      border: theme.borderSubtle,
      notification: theme.danger,
    },
    fonts: {
      regular: { fontFamily: 'System', fontWeight: '400' },
      medium: { fontFamily: 'System', fontWeight: '500' },
      bold: { fontFamily: 'System', fontWeight: '700' },
      heavy: { fontFamily: 'System', fontWeight: '800' },
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        <Stack.Screen
          name="profile"
          options={{
            presentation: 'transparentModal',
            animation: 'slide_from_bottom',
            headerShown: false,
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
        <Stack.Screen name="mesh/send" options={{ headerShown: false }} />
        <Stack.Screen name="mesh/receive" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style={themeName === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}
