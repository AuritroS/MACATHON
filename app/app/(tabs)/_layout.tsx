import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { radius, scaleSize, typography } from '@/lib/design-system';

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: 'rgba(7, 9, 13, 0.92)',
          borderTopColor: 'rgba(255,255,255,0.05)',
          position: 'absolute',
          height: scaleSize(72),
          paddingTop: scaleSize(8),
          borderTopLeftRadius: radius.xl,
          borderTopRightRadius: radius.xl,
        },
        tabBarLabelStyle: typography.tabLabel,
      }}>
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={scaleSize(24)} name="bell.badge.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Map',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={scaleSize(24)} name="map.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: 'Contacts',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={scaleSize(24)} name="person.2.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'SOS',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={scaleSize(24)} name="exclamationmark.triangle.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen name="app" options={{ href: null }} />
    </Tabs>
  );
}
