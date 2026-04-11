import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Switch,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { initOutbox, writeToOutbox, getUnsyncedCount } from '@/lib/outbox';
import {
  start as startConnectivity,
  getCurrentTier,
  subscribe,
  ConnectivityTier,
} from '@/lib/connectivity-manager';
import { buildPacket } from '@/lib/packet-builder';
import { getLocalProfile } from '@/lib/profile-store';
import {
  startSyncWorker,
  flushOutbox,
  setSatelliteMode,
  getLastDelivery,
  subscribeDelivery,
  DeliveryInfo,
} from '@/lib/sync-worker';

function getDisplayTier(
  tier: ConnectivityTier,
  satMode: boolean
): 'ONLINE' | 'OFFLINE' | 'SATELLITE' | 'MESH' {
  if (tier === 'offline' || tier === 'degraded') return 'OFFLINE';
  if (satMode) return 'SATELLITE';
  return 'ONLINE';
}

function tierColor(display: 'ONLINE' | 'OFFLINE' | 'SATELLITE' | 'MESH'): string {
  if (display === 'ONLINE') return '#22c55e';
  if (display === 'SATELLITE') return '#f59e0b';
  if (display === 'MESH') return '#a855f7';
  return '#ef4444';
}

export default function EmergencyScreen() {
  const [connTier, setConnTier] = useState<ConnectivityTier>(getCurrentTier());
  const [unsyncedCount, setUnsyncedCount] = useState(0);
  const [lastDelivery, setLastDelivery] = useState<DeliveryInfo | null>(getLastDelivery());
  const [satMode, setSatMode] = useState(false);
  const [sending, setSending] = useState(false);
  const initialized = useRef(false);

  const refreshCount = useCallback(async () => {
    const count = await getUnsyncedCount();
    setUnsyncedCount(count);
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    initOutbox().then(() => {
      startConnectivity();
      startSyncWorker();
      refreshCount();
    });

    const unsubTier = subscribe(newTier => {
      setConnTier(newTier);
      refreshCount();
    });

    const unsubDelivery = subscribeDelivery(info => {
      setLastDelivery(info);
      refreshCount();
    });

    const countInterval = setInterval(refreshCount, 2000);

    return () => {
      unsubTier();
      unsubDelivery();
      clearInterval(countInterval);
    };
  }, []);

  const handleStatus = useCallback(
    async (status: 'SAFE' | 'DANGER') => {
      if (sending) return;

      // Ensure profile exists before sending
      const profile = await getLocalProfile();
      if (!profile) {
        router.push('/profile');
        return;
      }

      // DANGER → triage screen
      if (status === 'DANGER') {
        router.push('/triage');
        return;
      }

      setSending(true);
      try {
        const packet = await buildPacket({ status, displayName: profile.display_name ?? undefined });
        await writeToOutbox(packet as unknown as Record<string, unknown>);
        await refreshCount();
        flushOutbox();
      } catch {
        Alert.alert('Error', 'Failed to queue status packet.');
      } finally {
        setSending(false);
      }
    },
    [sending, refreshCount]
  );

  const toggleSatellite = useCallback((value: boolean) => {
    setSatMode(value);
    setSatelliteMode(value);
  }, []);

  const displayTier = getDisplayTier(connTier, satMode);
  const badgeColor = tierColor(displayTier);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        {satMode && (
          <View style={styles.satelliteBanner}>
            <Text style={styles.satelliteBannerText}>⬡ SATELLITE MODE ACTIVE — 20s DELAY</Text>
          </View>
        )}

        <View style={styles.titleRow}>
          <Text style={styles.title}>Emergency Status</Text>
          <TouchableOpacity onPress={() => router.push('/profile')} style={styles.profileBtn}>
            <Text style={styles.profileBtnText}>👤</Text>
          </TouchableOpacity>
        </View>

        {/* Connectivity & sync status */}
        <View style={styles.statusCard}>
          <View style={[styles.tierBadge, { backgroundColor: badgeColor }]}>
            <Text style={styles.tierText}>{displayTier}</Text>
          </View>
          <Text style={styles.statusLine}>
            Unsynced packets:{' '}
            <Text style={styles.statusHighlight}>{unsyncedCount}</Text>
          </Text>

          {lastDelivery ? (
            <>
              <Text style={styles.statusLine}>Last delivery:</Text>
              <Text style={styles.statusLine}>
                {'  '}Tier:{' '}
                <Text style={styles.statusHighlight}>
                  {lastDelivery.tier.toUpperCase()}
                </Text>
                {'  '}Attempt #{lastDelivery.attempts}
              </Text>
              <Text style={styles.statusSmall}>
                {new Date(lastDelivery.deliveredAt).toLocaleTimeString()}
              </Text>
            </>
          ) : (
            <Text style={styles.statusLine}>No deliveries yet</Text>
          )}
        </View>

        {/* Primary action buttons */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.actionButton, styles.safeButton, sending && styles.dimmed]}
            onPress={() => handleStatus('SAFE')}
            disabled={sending}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>SAFE</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.dangerButton, sending && styles.dimmed]}
            onPress={() => handleStatus('DANGER')}
            disabled={sending}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>DANGER</Text>
          </TouchableOpacity>
        </View>

        {/* Satellite mode toggle */}
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Satellite Mode (demo)</Text>
          <Switch
            value={satMode}
            onValueChange={toggleSatellite}
            trackColor={{ false: '#334155', true: '#f59e0b' }}
            thumbColor="#fff"
          />
        </View>

        {/* Mesh relay buttons */}
        <View style={styles.meshRow}>
          <TouchableOpacity
            style={styles.meshButton}
            onPress={() => router.push('/mesh/send')}
          >
            <Text style={styles.meshButtonText}>QR Send</Text>
            <Text style={styles.meshButtonSub}>Broadcast packet</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.meshButton}
            onPress={() => router.push('/mesh/receive')}
          >
            <Text style={styles.meshButtonText}>QR Receive</Text>
            <Text style={styles.meshButtonSub}>Relay for others</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  container: {
    padding: 20,
    paddingTop: 24,
  },
  satelliteBanner: {
    backgroundColor: '#f59e0b',
    borderRadius: 10,
    padding: 10,
    marginBottom: 16,
    alignItems: 'center',
  },
  satelliteBannerText: {
    color: '#000',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 0.5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  title: {
    color: '#f8fafc',
    fontSize: 26,
    fontWeight: '700',
  },
  profileBtn: {
    padding: 4,
  },
  profileBtnText: {
    fontSize: 24,
  },
  statusCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    marginBottom: 28,
    gap: 6,
  },
  tierBadge: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 4,
  },
  tierText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 1,
  },
  statusLine: {
    color: '#94a3b8',
    fontSize: 14,
  },
  statusHighlight: {
    color: '#f1f5f9',
    fontWeight: '600',
  },
  statusSmall: {
    color: '#475569',
    fontSize: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 20,
  },
  actionButton: {
    flex: 1,
    height: 130,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeButton: { backgroundColor: '#16a34a' },
  dangerButton: { backgroundColor: '#dc2626' },
  dimmed: { opacity: 0.4 },
  actionButtonText: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 2,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  toggleLabel: {
    color: '#f1f5f9',
    fontSize: 15,
  },
  meshRow: {
    flexDirection: 'row',
    gap: 12,
  },
  meshButton: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 4,
  },
  meshButtonText: {
    color: '#f1f5f9',
    fontSize: 15,
    fontWeight: '600',
  },
  meshButtonSub: {
    color: '#475569',
    fontSize: 12,
  },
});
