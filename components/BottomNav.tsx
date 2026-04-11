import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS } from '../theme';
import { TabName } from '../types';

interface BottomNavProps {
  activeTab: TabName;
  onTabPress: (tab: TabName) => void;
}

const NAV_ITEMS: { label: TabName; icon: string }[] = [
  { label: 'Events', icon: 'events' },
  { label: 'Map', icon: 'map' },
  { label: 'Status', icon: 'status' },
  { label: 'Action', icon: 'action' },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabPress }) => {
  return (
    <View style={styles.container}>
      {NAV_ITEMS.map(item => {
        const isActive = activeTab === item.label;
        return (
          <TouchableOpacity
            key={item.label}
            style={styles.item}
            onPress={() => onTabPress(item.label)}
            activeOpacity={0.7}
          >
            <NavIcon name={item.icon} active={isActive} />
            <Text style={[styles.label, isActive && styles.labelActive]}>{item.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

// Pure-RN icon set (no external library needed)
const NavIcon: React.FC<{ name: string; active: boolean }> = ({ name, active }) => {
  const color = active ? COLORS.primary : COLORS.gray500;
  const s = { width: 22, height: 22, alignItems: 'center' as const, justifyContent: 'center' as const };

  if (name === 'events') return (
    <View style={s}>
      <View style={{ width: 18, height: 16, borderWidth: 1.5, borderColor: color, borderRadius: 3 }}>
        <View style={{ position: 'absolute', top: 4, left: 3, right: 3, height: 1.5, backgroundColor: color }} />
        <View style={{ position: 'absolute', top: 8, left: 3, right: 3, height: 1.5, backgroundColor: color }} />
      </View>
    </View>
  );

  if (name === 'map') return (
    <View style={s}>
      <View style={{ flexDirection: 'row', gap: 1 }}>
        {[1, -1, 1].map((dir, i) => (
          <View key={i} style={{
            width: 5, height: 14,
            borderWidth: 1.5, borderColor: color, borderRadius: 1,
            transform: [{ skewX: `${dir * 8}deg` }],
          }} />
        ))}
      </View>
    </View>
  );

  if (name === 'status') return (
    <View style={s}>
      <View style={{ width: 18, height: 14, borderWidth: 1.5, borderColor: color, borderRadius: 3, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {[12, 10, 14].map((h, i) => (
            <View key={i} style={{ width: 3, height: h - 5, backgroundColor: color, borderRadius: 1 }} />
          ))}
        </View>
      </View>
    </View>
  );

  // action / alert
  return (
    <View style={s}>
      <View style={{
        width: 18, height: 18, borderRadius: 9,
        borderWidth: 1.5, borderColor: color,
        alignItems: 'center', justifyContent: 'center',
      }}>
        <View style={{ width: 2, height: 6, backgroundColor: color, borderRadius: 1 }} />
        <View style={{ width: 2, height: 2, backgroundColor: color, borderRadius: 1, marginTop: 1 }} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 70,
    backgroundColor: COLORS.navBg,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.navBorder,
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.gray500,
  },
  labelActive: {
    color: COLORS.primary,
  },
});
