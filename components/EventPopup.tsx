import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Modal,
  Pressable,
} from 'react-native';
import { COLORS, RADIUS } from '../theme';
import { DisasterEvent } from '../types';

interface EventPopupProps {
  event: DisasterEvent | null;
  visible: boolean;
  onClose: () => void;
}

export const EventPopup: React.FC<EventPopupProps> = ({ event, visible, onClose }) => {
  const translateY = useRef(new Animated.Value(100)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true, tension: 80, friction: 10 }),
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, { toValue: 100, duration: 180, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  if (!event) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <Animated.View style={[styles.container, { transform: [{ translateY }], opacity }]}>
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <WaveIcon />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.title}>{event.type}</Text>
            <Text style={styles.subtitle}>Magnitude: {event.magnitude.toFixed(1)}</Text>
            <Text style={styles.subtitle}>Event Date: {event.date}</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeX}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Zones legend */}
        <View style={styles.zonesRow}>
          <ZoneBadge color={COLORS.danger} label="Danger" sub={`<${event.radiusRed}m`} />
          <ZoneBadge color={COLORS.caution} label="Caution" sub={`<${event.radiusYellow}m`} />
          <ZoneBadge color={COLORS.safe} label="Safer" sub={`<${event.radiusGreen}m`} />
        </View>
      </Animated.View>
    </Modal>
  );
};

const ZoneBadge: React.FC<{ color: string; label: string; sub: string }> = ({ color, label, sub }) => (
  <View style={styles.zoneBadge}>
    <View style={[styles.zoneCircle, { backgroundColor: color }]} />
    <Text style={styles.zoneLabel}>{label}</Text>
    <Text style={styles.zoneSub}>{sub}</Text>
  </View>
);

const WaveIcon = () => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
    {[0.4, 0.7, 1, 0.6, 0.35, 0.7, 0.45].map((h, i) => (
      <View key={i} style={{ width: 3, height: 22 * h, backgroundColor: COLORS.white, borderRadius: 2 }} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  container: {
    position: 'absolute',
    bottom: 80,
    left: 16,
    right: 16,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 12,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.gray300,
    alignSelf: 'center',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.black,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.gray500,
    lineHeight: 18,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.gray100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeX: {
    fontSize: 13,
    color: COLORS.gray700,
  },
  zonesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.gray300,
  },
  zoneBadge: {
    alignItems: 'center',
    gap: 4,
  },
  zoneCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  zoneLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.gray700,
  },
  zoneSub: {
    fontSize: 11,
    color: COLORS.gray500,
  },
});
