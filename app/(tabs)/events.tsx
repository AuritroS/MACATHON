import { View, Text, ScrollView, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// Icon components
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

function MapPinIcon({ color = '#A0A3B1', size = 16 }: { color?: string; size?: number }) {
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

function ClockIcon({ color = '#A0A3B1', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 22a10 10 0 100-20 10 10 0 000 20z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 6v6l4 2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const mockEvents = [
  {
    id: '1',
    type: 'Earthquake',
    magnitude: 5.0,
    location: 'Sydney, Australia',
    time: '2 hours ago',
    severity: 'high' as const,
    affectedPeople: 150
  },
  {
    id: '2',
    type: 'Flood Warning',
    location: 'Brisbane, Australia',
    time: '5 hours ago',
    severity: 'medium' as const,
    affectedPeople: 45
  },
  {
    id: '3',
    type: 'Wildfire',
    location: 'Perth, Australia',
    time: '1 day ago',
    severity: 'high' as const,
    affectedPeople: 89
  }
];

export default function EventsScreen() {
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Active Events</Text>
          <Text style={styles.subtitle}>
            {mockEvents.length} disasters currently tracked
          </Text>
        </View>

        <View style={styles.eventsList}>
          {mockEvents.map((event) => {
            const severityColors = {
              high: {
                border: '#fecaca',
                bg: '#fef2f2',
                icon: '#ef4444',
                badge: '#ef4444',
              },
              medium: {
                border: '#fef08a',
                bg: '#fefce8',
                icon: '#f59e0b',
                badge: '#f59e0b',
              },
              low: {
                border: '#bbf7d0',
                bg: '#f0fdf4',
                icon: '#168d16',
                badge: '#168d16',
              },
            };

            const colors = severityColors[event.severity];

            return (
              <View
                key={event.id}
                style={[
                  styles.eventCard,
                  { borderColor: colors.border, backgroundColor: colors.bg },
                ]}
              >
                <View style={styles.eventHeader}>
                  <View style={styles.eventTitleRow}>
                    <View style={[styles.iconCircle, { backgroundColor: colors.icon }]}>
                      <AlertTriangleIcon color="#fff" size={24} />
                    </View>
                    <View>
                      <Text style={styles.eventType}>{event.type}</Text>
                      {event.magnitude && (
                        <Text style={styles.magnitude}>Magnitude {event.magnitude}</Text>
                      )}
                    </View>
                  </View>
                  <View style={[styles.severityBadge, { backgroundColor: colors.badge }]}>
                    <Text style={styles.severityText}>{event.severity.toUpperCase()}</Text>
                  </View>
                </View>

                <View style={styles.eventDetails}>
                  <View style={styles.detailRow}>
                    <MapPinIcon color="#A0A3B1" size={16} />
                    <Text style={styles.detailText}>{event.location}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <ClockIcon color="#A0A3B1" size={16} />
                    <Text style={styles.detailText}>{event.time}</Text>
                  </View>
                  <View style={styles.affectedSection}>
                    <Text style={styles.affectedText}>
                      <Text style={styles.affectedNumber}>{event.affectedPeople}</Text> people in affected area
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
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
  eventsList: {
    paddingHorizontal: 24,
    gap: 16,
  },
  eventCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    marginBottom: 16,
  },
  eventHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  eventTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventType: {
    fontFamily: 'Manrope-Bold',
    fontSize: 18,
    color: '#262626',
  },
  magnitude: {
    fontFamily: 'Manrope-Regular',
    fontSize: 14,
    color: '#A0A3B1',
  },
  severityBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  severityText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
    fontFamily: 'Manrope-Bold',
  },
  eventDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontFamily: 'Manrope-Regular',
    fontSize: 14,
    color: '#262626',
  },
  affectedSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  affectedText: {
    fontFamily: 'Manrope-Regular',
    fontSize: 14,
    color: '#A0A3B1',
  },
  affectedNumber: {
    fontFamily: 'Manrope-Bold',
    fontSize: 14,
    color: '#262626',
  },
});
