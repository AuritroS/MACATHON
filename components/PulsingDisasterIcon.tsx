import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS } from '../theme';

interface PulsingDisasterIconProps {
  size?: number;
  color?: string;
  personCount?: number;
  onPress?: () => void;
}

export const PulsingDisasterIcon: React.FC<PulsingDisasterIconProps> = ({
  size = 56,
  color = COLORS.primary,
  personCount = 0,
  onPress,
}) => {
  const pulse1 = useRef(new Animated.Value(0)).current;
  const pulse2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const createPulse = (anim: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.parallel([
            Animated.timing(anim, {
              toValue: 1,
              duration: 1600,
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(anim, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

    const a1 = createPulse(pulse1, 0);
    const a2 = createPulse(pulse2, 800);
    a1.start();
    a2.start();

    return () => {
      a1.stop();
      a2.stop();
    };
  }, [pulse1, pulse2]);

  const pulseStyle = (anim: Animated.Value) => ({
    transform: [
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 2.4],
        }),
      },
    ],
    opacity: anim.interpolate({
      inputRange: [0, 0.3, 1],
      outputRange: [0.6, 0.3, 0],
    }),
  });

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[styles.container, { width: size * 1.8, height: size * 1.8 }]}
    >
      {/* Pulse rings */}
      <Animated.View
        style={[
          styles.pulseRing,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
          pulseStyle(pulse1),
        ]}
      />
      <Animated.View
        style={[
          styles.pulseRing,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
          pulseStyle(pulse2),
        ]}
      />

      {/* Main icon */}
      <View
        style={[
          styles.iconCircle,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        ]}
      >
        {/* Seismograph waveform icon */}
        <WaveformIcon size={size * 0.45} />
      </View>

      {/* Person count badge */}
      {personCount > 0 && (
        <View style={[styles.badge, { backgroundColor: color }]}>
          <Animated.Text style={styles.badgeText}>{personCount}</Animated.Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

// Simple waveform SVG-like icon using Views
const WaveformIcon: React.FC<{ size: number }> = ({ size }) => {
  const bars = [0.3, 0.6, 1.0, 0.7, 0.4, 0.8, 0.5, 0.3];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {bars.map((h, i) => (
        <View
          key={i}
          style={{
            width: size / (bars.length * 1.8),
            height: size * h,
            backgroundColor: COLORS.white,
            borderRadius: 2,
          }}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
  },
  iconCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },
});
