import { View, Text, Image, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { useEffect, useRef } from 'react';

interface InfoCardProps {
  type: 'user' | 'disaster';
  data: any;
  onClose: () => void;
}

export function InfoCard({ type, data, onClose }: InfoCardProps) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <TouchableOpacity style={styles.closeButton} onPress={onClose}>
        <Text style={styles.closeButtonText}>✕</Text>
      </TouchableOpacity>

      {type === 'user' ? (
        <View style={styles.content}>
          <View style={styles.avatarContainer}>
            {data.avatar ? (
              <Image source={data.avatar} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Text style={styles.avatarText}>{data.name.charAt(0)}</Text>
              </View>
            )}
          </View>
          <View style={styles.info}>
            <Text style={styles.name}>{data.name}</Text>
            <Text style={styles.detail}>Contact: {data.contact}</Text>
            <View style={styles.statusRow}>
              <Text style={styles.detail}>Status: </Text>
              <Text
                style={[
                  styles.statusText,
                  data.status === 'safe' && styles.statusSafe,
                  data.status === 'caution' && styles.statusCaution,
                  data.status === 'danger' && styles.statusDanger,
                ]}
              >
                {data.status.charAt(0).toUpperCase() + data.status.slice(1)}
              </Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.content}>
          <View style={[styles.avatarContainer, styles.disasterIcon]}>
            <Text style={styles.disasterEmoji}>⚡</Text>
          </View>
          <View style={styles.info}>
            <Text style={styles.name}>{data.type}</Text>
            {data.magnitude && (
              <Text style={styles.detail}>Magnitude: {data.magnitude}</Text>
            )}
            <Text style={styles.detail}>Event Date: {data.date}</Text>
          </View>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 144, // 112px tab bar + 32px margin
    left: 36,
    right: 36,
    backgroundColor: 'white',
    borderRadius: 30,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 23.2,
    elevation: 10,
    zIndex: 50,
  },
  closeButton: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  closeButtonText: {
    fontSize: 20,
    color: '#A0A3B1',
    fontWeight: '300',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  avatarContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    overflow: 'hidden',
  },
  avatar: {
    width: 70,
    height: 70,
  },
  avatarPlaceholder: {
    backgroundColor: '#5B5FED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: 'white',
    fontSize: 32,
    fontWeight: 'bold',
    fontFamily: 'Manrope-Bold',
  },
  disasterIcon: {
    backgroundColor: '#EC8435',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disasterEmoji: {
    fontSize: 40,
  },
  info: {
    flex: 1,
    paddingTop: 4,
    paddingRight: 20,
  },
  name: {
    fontFamily: 'Manrope-Bold',
    fontSize: 24,
    lineHeight: 26,
    color: '#262626',
    marginBottom: 8,
  },
  detail: {
    fontFamily: 'Manrope-Regular',
    fontSize: 16,
    lineHeight: 17,
    color: '#262626',
    marginTop: 4,
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  statusText: {
    fontFamily: 'Manrope-Regular',
    fontSize: 16,
    lineHeight: 17,
  },
  statusSafe: {
    color: '#168d16',
  },
  statusCaution: {
    color: '#f59e0b',
  },
  statusDanger: {
    color: '#ef4444',
  },
});
