import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Modal,
  Pressable,
  Linking,
  Alert,
} from 'react-native';
import { COLORS, RADIUS } from '../theme';
import { Person } from '../types';

interface PersonPopupProps {
  person: Person | null;
  visible: boolean;
  onClose: () => void;
}

export const PersonPopup: React.FC<PersonPopupProps> = ({ person, visible, onClose }) => {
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

  if (!person) return null;

  const isSafe = person.status === 'safe';

  const handleCall = () => {
    const tel = `tel:${person.contact.replace(/\s/g, '')}`;
    Linking.canOpenURL(tel).then(ok => {
      if (ok) Linking.openURL(tel);
      else Alert.alert('Cannot place call', 'Phone calls are not supported on this device.');
    });
  };

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <Animated.View style={[styles.container, { transform: [{ translateY }], opacity }]}>
        <View style={styles.handle} />

        <View style={styles.header}>
          {/* Avatar */}
          <View style={[styles.avatar, { backgroundColor: person.color }]}>
            <Text style={styles.initials}>{person.initials}</Text>
          </View>

          <View style={styles.headerText}>
            <Text style={styles.name}>{person.name}</Text>
            <Text style={styles.contact}>Contact: {person.contact}</Text>
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Status: </Text>
              <View style={[styles.statusBadge, { backgroundColor: isSafe ? '#dcfce7' : '#fee2e2' }]}>
                <View style={[styles.statusDot, { backgroundColor: isSafe ? COLORS.safeText : COLORS.dangerText }]} />
                <Text style={[styles.statusText, { color: isSafe ? COLORS.safeText : COLORS.dangerText }]}>
                  {isSafe ? 'Safe' : 'Not Safe'}
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeX}>✕</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Modal>
  );
};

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
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  initials: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '700',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.black,
  },
  contact: {
    fontSize: 13,
    color: COLORS.gray500,
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  statusLabel: {
    fontSize: 13,
    color: COLORS.gray500,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.gray100,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  closeX: {
    fontSize: 13,
    color: COLORS.gray700,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  actionBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
  },
  actionBtnText: {
    color: COLORS.white,
    fontWeight: '600',
    fontSize: 14,
  },
});
