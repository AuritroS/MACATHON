import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { Circle } from 'react-native-maps';

interface DisasterZoneProps {
  center: { latitude: number; longitude: number };
  radius: number;
  type: 'danger' | 'caution' | 'safe';
  onPress?: () => void;
}

export function DisasterZone({ center, radius, type, onPress }: DisasterZoneProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(opacityAnim, {
            toValue: 0.7,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(opacityAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim, opacityAnim]);

  const fillColors = {
    danger: 'rgba(246, 102, 102, 0.5)',
    caution: 'rgba(245, 226, 131, 0.75)',
    safe: 'rgba(165, 237, 154, 0.75)',
  };

  return (
    <Circle
      center={center}
      radius={radius}
      fillColor={fillColors[type]}
      strokeWidth={0}
    />
  );
}