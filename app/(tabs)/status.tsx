import { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// Icon components
function ShieldIcon({ color = '#fff', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function AlertTriangleIcon({ color = '#fff', size = 24 }: { color?: string; size?: number }) {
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

function HelpCircleIcon({ color = '#fff', size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 22a10 10 0 100-20 10 10 0 000 20z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3M12 17h.01"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ChevronDownIcon({ size = 20, style }: { size?: number; style?: any }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M6 9l6 6 6-6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const mockUsers = [
  {
    id: '1',
    name: 'John Smith',
    contact: '0450123456',
    status: 'safe' as const,
    lastUpdate: '2 min ago',
    avatar: null, // Will be placeholder
  },
  {
    id: '2',
    name: 'Sarah Johnson',
    contact: '0450987654',
    status: 'unknown' as const,
    lastUpdate: '5 min ago',
    avatar: null,
  },
  {
    id: '3',
    name: 'Michael Brown',
    contact: '0450555123',
    status: 'safe' as const,
    lastUpdate: '10 min ago',
    avatar: null,
  },
  {
    id: '4',
    name: 'Emma Wilson',
    contact: '0450777999',
    status: 'danger' as const,
    lastUpdate: '1 min ago',
    avatar: null,
  },
  {
    id: '5',
    name: 'Grandma',
    contact: '0450111222',
    status: 'safe' as const,
    lastUpdate: '3 min ago',
    avatar: null,
  },
  {
    id: '6',
    name: 'Uncle Tom',
    contact: '0450333444',
    status: 'danger' as const,
    lastUpdate: '8 min ago',
    avatar: null,
  },
  {
    id: '7',
    name: 'Mum',
    contact: '0450555666',
    status: 'unknown' as const,
    lastUpdate: '15 min ago',
    avatar: null,
  },
];

export default function StatusScreen() {
  const [myStatus, setMyStatus] = useState<'safe' | 'not-safe'>('safe');
  const [showStatusMenu, setShowStatusMenu] = useState(false);

  const safeUsers = mockUsers.filter((u) => u.status === 'safe');
  const dangerUsers = mockUsers.filter((u) => u.status === 'danger');
  const unknownUsers = mockUsers.filter((u) => u.status === 'unknown');

  const safeCount = safeUsers.length;
  const dangerCount = dangerUsers.length;
  const unknownCount = unknownUsers.length;

  const statusColors = {
    safe: { bg: '#168d16', label: 'Safe' },
    'not-safe': { bg: '#ef4444', label: 'Not Safe' },
  };

  const renderUserCard = (user: typeof mockUsers[0], dotColor: string) => (
    <View key={user.id} style={styles.userCard}>
      <View style={styles.userAvatar}>
        {user.avatar ? (
          <Image source={user.avatar} style={styles.avatarImage} />
        ) : (
          <View style={[styles.avatarPlaceholder, { backgroundColor: dotColor }]}>
            <Text style={styles.avatarText}>{user.name.charAt(0)}</Text>
          </View>
        )}
      </View>

      <View style={styles.userInfo}>
        <Text style={styles.userName} numberOfLines={1}>
          {user.name}
        </Text>
        <Text style={styles.userContact}>{user.contact}</Text>
        <Text style={styles.userUpdate}>Updated {user.lastUpdate}</Text>
      </View>

      <View style={styles.statusDotContainer}>
        <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Safety Status</Text>
          <Text style={styles.subtitle}>Track your family and friends</Text>
        </View>

        {/* Counter Cards */}
        <View style={styles.countersRow}>
          <View style={[styles.counterCard, { 
            backgroundColor: '#c6fcd8',
            borderColor: '#168d16'}]}>
            <View style={[styles.counterIcon, { backgroundColor: '#168d16' }]}>
              <ShieldIcon color="#fff" size={24} />
            </View>
            <Text style={[styles.counterNumber, { color: '#168d16' }]}>{safeCount}</Text>
            <Text style={[styles.counterLabel, , { color: '#168d16' }]}>Safe</Text>
          </View>

          <View style={[styles.counterCard,
            { 
            backgroundColor: '#fcfcc6',
            borderColor: '#f59e0b'}]
          }>
            <View style={[styles.counterIcon, { backgroundColor: '#f59e0b' }]}>
              <AlertTriangleIcon color="#fff" size={24} />
            </View>
            <Text style={[styles.counterNumber, { color: '#f59e0b' }]}>{dangerCount}</Text>
            <Text style={[styles.counterLabel, {color: "#f59e0b"}]}>In Danger</Text>
          </View>

          <View style={[styles.counterCard, { 
            backgroundColor: '#fccec6',
            borderColor: '#ef4444'}]}>
            <View style={[styles.counterIcon, { backgroundColor: '#ef4444' }]}>
              <HelpCircleIcon color="#fff" size={24} />
            </View>
            <Text style={[styles.counterNumber, { color: '#ef4444' }]}>{unknownCount}</Text>
            <Text style={[styles.counterLabel, {color: '#ef4444'}]}>Unknown</Text>
          </View>
        </View>

        {/* MY STATUS Button */}
        <View style={styles.myStatusContainer}>
          <TouchableOpacity
            style={[styles.myStatusButton, { backgroundColor: statusColors[myStatus].bg }]}
            onPress={() => setShowStatusMenu(!showStatusMenu)}
          >
            <Text style={styles.myStatusText}>
              MY STATUS: {statusColors[myStatus].label.toUpperCase()}
            </Text>
            <ChevronDownIcon
              size={20}
              style={{
                transform: [{ rotate: showStatusMenu ? '180deg' : '0deg' }],
              }}
            />
          </TouchableOpacity>

          {showStatusMenu && (
            <View style={styles.statusMenu}>
              <TouchableOpacity
                style={styles.statusMenuItem}
                onPress={() => {
                  setMyStatus('safe');
                  setShowStatusMenu(false);
                }}
              >
                <View style={[styles.statusMenuDot, { backgroundColor: '#168d16' }]} />
                <Text style={styles.statusMenuText}>Safe</Text>
              </TouchableOpacity>
              <View style={styles.statusMenuDivider} />
              <TouchableOpacity
                style={styles.statusMenuItem}
                onPress={() => {
                  setMyStatus('not-safe');
                  setShowStatusMenu(false);
                }}
              >
                <View style={[styles.statusMenuDot, { backgroundColor: '#ef4444' }]} />
                <Text style={styles.statusMenuText}>Not Safe</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* User Lists */}
        <View style={styles.userLists}>
          {unknownUsers.length > 0 && (
            <View style={styles.userSection}>
              <Text style={[styles.sectionTitle, { color: '#ef4444' }]}>Unknown</Text>
              <View style={styles.userCardsContainer}>
                {unknownUsers.map((user) => renderUserCard(user, '#ef4444'))}
              </View>
            </View>
          )}

          {dangerUsers.length > 0 && (
            <View style={styles.userSection}>
              <Text style={[styles.sectionTitle, { color: '#f59e0b' }]}>In Danger</Text>
              <View style={styles.userCardsContainer}>
                {dangerUsers.map((user) => renderUserCard(user, '#f59e0b'))}
              </View>
            </View>
          )}

          {safeUsers.length > 0 && (
            <View style={styles.userSection}>
              <Text style={[styles.sectionTitle, { color: '#168d16' }]}>Safe</Text>
              <View style={styles.userCardsContainer}>
                {safeUsers.map((user) => renderUserCard(user, '#168d16'))}
              </View>
            </View>
          )}
        </View>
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
  countersRow: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 12,
    marginBottom: 24,
  },
  counterCard: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    borderWidth: 2,
    padding: 16,
    alignItems: 'center',
  },
  counterIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  counterNumber: {
    fontFamily: 'Manrope-Bold',
    fontSize: 24,
  },
  counterLabel: {
    fontFamily: 'Manrope-Regular',
    fontSize: 12,
    color: '#A0A3B1',
  },
  myStatusContainer: {
    paddingHorizontal: 24,
    marginBottom: 24,
    position: 'relative',
    zIndex: 10,
  },
  myStatusButton: {
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  myStatusText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 18,
    color: 'white',
  },
  statusMenu: {
    position: 'absolute',
    top: 60,
    left: 24,
    right: 24,
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  statusMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  statusMenuDivider: {
    height: 1,
    backgroundColor: '#f3f4f6',
  },
  statusMenuDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  statusMenuText: {
    fontFamily: 'Manrope-Bold',
    fontSize: 16,
    color: '#262626',
  },
  userLists: {
    paddingHorizontal: 24,
    gap: 16,
  },
  userSection: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    marginBottom: 8,
  },
  userCardsContainer: {
    gap: 12,
  },
  userCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#f3f4f6',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  userAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
  },
  avatarImage: {
    width: 56,
    height: 56,
  },
  avatarPlaceholder: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    fontFamily: 'Manrope-Bold',
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
  },
  userName: {
    fontFamily: 'Manrope-Bold',
    fontSize: 16,
    color: '#262626',
  },
  userContact: {
    fontFamily: 'Manrope-Regular',
    fontSize: 14,
    color: '#A0A3B1',
  },
  userUpdate: {
    fontFamily: 'Manrope-Regular',
    fontSize: 12,
    color: '#A0A3B1',
    marginTop: 4,
  },
  statusDotContainer: {
    width: 12,
    height: 12,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
