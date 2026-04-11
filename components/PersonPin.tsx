import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS } from '../theme';
import { Person } from '../types';

interface PersonPinProps {
  person: Person;
  onPress: (person: Person) => void;
}

export const PersonPin: React.FC<PersonPinProps> = ({ person, onPress }) => {
  const isInDanger = person.status === 'danger';

  return (
    <TouchableOpacity onPress={() => onPress(person)} activeOpacity={0.85}>
      <View style={styles.wrapper}>
        {/* Teardrop pin shape */}
        <View style={[styles.pinOuter, { borderColor: person.color }]}>
          <View style={[styles.pinInner, { backgroundColor: person.color }]}>
            <Text style={styles.initials}>{person.initials}</Text>
          </View>
        </View>

        {/* Status dot */}
        <View
          style={[
            styles.statusDot,
            { backgroundColor: isInDanger ? COLORS.danger : COLORS.safeText },
          ]}
        />

        {/* Pin tip */}
        <View style={[styles.pinTip, { borderTopColor: person.color }]} />
      </View>
    </TouchableOpacity>
  );
};

const PIN_SIZE = 44;

const styles = StyleSheet.create({
  wrapper: {
    width: PIN_SIZE,
    height: PIN_SIZE + 10,
    alignItems: 'center',
  },
  pinOuter: {
    width: PIN_SIZE,
    height: PIN_SIZE,
    borderRadius: PIN_SIZE / 2,
    borderWidth: 3,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pinInner: {
    width: PIN_SIZE - 10,
    height: PIN_SIZE - 10,
    borderRadius: (PIN_SIZE - 10) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  statusDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: COLORS.white,
  },
  pinTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
});
