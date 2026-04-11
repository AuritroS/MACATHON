import { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Linking, TextInput } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// Icon components
function PhoneIcon({ color = '#ef4444', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function AlertTriangleIcon({ color = '#ef4444', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M12 9v4M12 17h.01" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function BellIcon({ color = '#fff', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function MapPinIcon({ color = '#fff', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M12 13a3 3 0 100-6 3 3 0 000 6z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function MessageCircleIcon({ color = '#fff', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function UsersIcon({ color = '#fff', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M9 11a4 4 0 100-8 4 4 0 000 8z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const emergencyContacts = [
  { name: 'Emergency Services', number: '000' },
  { name: 'Fire Department', number: '000' },
  { name: 'Police', number: '000' },
  { name: 'Ambulance', number: '000' },
];

const quickActions = [
  {
    title: 'Send Emergency Alert',
    description: 'Notify all contacts of your status',
    icon: BellIcon,
    color: '#ef4444',
  },
  {
    title: 'Share Location',
    description: 'Share your current location',
    icon: MapPinIcon,
    color: '#3b82f6',
  },
  {
    title: 'Group Message',
    description: 'Send message to all contacts',
    icon: MessageCircleIcon,
    color: '#168d16',
  },
];

export default function ActionScreen() {
  const [notes, setNotes] = useState('');

  const handleCall = (number: string) => {
    Linking.openURL(`tel:${number}`);
  };

  const handlePostNotes = () => {
    // Handle posting notes (e.g., send to server, save locally, etc.)
    console.log('Posted notes:', notes);
    setNotes(''); // Clear after posting
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Quick Actions</Text>
          <Text style={styles.subtitle}>Emergency tools and contacts</Text>
        </View>

        {/* Emergency Contacts */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Emergency Contacts</Text>
          <View style={styles.contactsGrid}>
            {emergencyContacts.map((contact, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.contactCard}
                onPress={() => handleCall(contact.number)}
              >
                <Text style={styles.contactName}>{contact.name}</Text>
                <Text style={styles.contactNumber}>{contact.number}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsList}>
            {quickActions.map((action, idx) => (
              <TouchableOpacity key={idx} style={styles.actionCard}>
                <View style={[styles.actionIcon, { backgroundColor: action.color }]}>
                  <action.icon color="#fff" size={24} />
                </View>
                <View style={styles.actionInfo}>
                  <Text style={styles.actionTitle}>{action.title}</Text>
                  <Text style={styles.actionDescription}>{action.description}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Notes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          <TextInput
            style={styles.notesInput}
            placeholder="Write your notes here..."
            placeholderTextColor="#A0A3B1"
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
          <TouchableOpacity style={styles.postButton} onPress={handlePostNotes}>
            <Text style={styles.postButtonText}>Post</Text>
          </TouchableOpacity>
        </View>

        {/* Safety Tips */}
        <View style={styles.tipsCard}>
          <Text style={styles.tipsTitle}>Safety Tips</Text>
          <View style={styles.tipsList}>
            <Text style={styles.tipText}>• Stay calm and follow emergency procedures</Text>
            <Text style={styles.tipText}>• Keep your phone charged</Text>
            <Text style={styles.tipText}>• Update your status regularly</Text>
            <Text style={styles.tipText}>• Have an emergency kit ready</Text>
          </View>
        </View>

        {/* Log Out Button */}
        <TouchableOpacity style={styles.logoutButton}>
          <Text style={styles.logoutButtonText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 112, // Tab bar height
  },
  header: {
    padding: 24,
  },
  title: {
    fontFamily: 'Manrope-Bold',
    fontSize: 32,
    color: '#262626',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: 'Manrope-Regular',
    fontSize: 16,
    color: '#A0A3B1',
    marginBottom: 24,
  },
  section: {
    marginBottom: 32,
    paddingHorizontal: 24,
  },
  sectionTitle: {
    fontFamily: 'Manrope-Bold',
    fontSize: 20,
    color: '#262626',
    marginBottom: 16,
  },
  contactsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  contactCard: {
    width: '48%',
    backgroundColor: '#fef2f2',
    borderWidth: 2,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 16,
    alignItems: 'flex-start',
  },
  contactName: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: '#262626',
    marginBottom: 4,
  },
  contactNumber: {
    fontFamily: 'Manrope-Regular',
    fontSize: 18,
    color: '#ef4444',
    fontWeight: 'bold',
  },
  actionsList: {
    gap: 12,
  },
  actionCard: {
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: '#f3f4f6',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionInfo: {
    flex: 1,
  },
  actionTitle: {
    fontFamily: 'Manrope-Bold',
    fontSize: 16,
    color: '#262626',
  },
  actionDescription: {
    fontFamily: 'Manrope-Regular',
    fontSize: 14,
    color: '#A0A3B1',
    marginTop: 2,
  },
  tipsCard: {
    marginHorizontal: 24,
    backgroundColor: '#eff6ff',
    borderWidth: 2,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  tipsTitle: {
    fontFamily: 'Manrope-Bold',
    fontSize: 16,
    color: '#262626',
    marginBottom: 8,
  },
  tipsList: {
    gap: 8,
  },
  tipText: {
    fontFamily: 'Manrope-Regular',
    fontSize: 14,
    color: '#262626',
  },
  notesInput: {
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 12,
    fontFamily: 'Manrope-Regular',
    fontSize: 14,
    color: '#262626',
    minHeight: 100,
    marginBottom: 12,
  },
  postButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    padding: 16, // match logout
    alignItems: 'center',
    },
  postButtonText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 16,
    color: 'white',
  },
  logoutButton: {
    marginHorizontal: 24,
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 24,
  },
  logoutButtonText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 16,
    color: 'white',
  },
});
