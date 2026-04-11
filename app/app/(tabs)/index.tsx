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
import { useTheme, statusColors, hazardColors, palette } from '@/lib/tokens';

function getDisplayTier(
  tier: ConnectivityTier,
  satMode: boolean
): 'ONLINE' | 'OFFLINE' | 'SATELLITE' | 'MESH' {
  if (tier === 'offline' || tier === 'degraded') return 'OFFLINE';
  if (satMode) return 'SATELLITE';
  return 'ONLINE';
}

function tierColor(display: 'ONLINE' | 'OFFLINE' | 'SATELLITE' | 'MESH'): string {
  if (display === 'ONLINE') return statusColors.SAFE;
  if (display === 'SATELLITE') return hazardColors.storm; // orange
  if (display === 'MESH') return hazardColors.volcano; // purple
  return statusColors.DANGER;
}

export default function EmergencyScreen() {
  const theme = useTheme();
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

      // DANGER → triage screen
      if (status === 'DANGER') {
        router.push('/triage');
        return;
      }

      const profile = await getLocalProfile();
      setSending(true);
      try {
        const packet = await buildPacket({ status, displayName: profile?.display_name ?? undefined });
        await writeToOutbox(packet as unknown as Record<string, unknown>);
        await refreshCount();
        flushOutbox();
      } catch (error) {
        console.error('Failed to send status:', error);
        Alert.alert('Error', 'Failed to queue status update');
      } finally {
        setSending(false);
      }
    },
    [sending, refreshCount, router],
  );

  const toggleSatellite = useCallback((value: boolean) => {
    setSatMode(value);
    setSatelliteMode(value);
  }, []);

  const displayTier = getDisplayTier(connTier, satMode);
  const badgeColor = tierColor(displayTier);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        {satMode && (
          <View style={[styles.satelliteBanner, { backgroundColor: hazardColors.storm }]}>
            <Text style={styles.satelliteBannerText}>⬡ SATELLITE MODE ACTIVE — 20s DELAY</Text>
          </View>
        )}

        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Emergency Status</Text>
          <TouchableOpacity onPress={() => router.push('/profile')} style={styles.profileBtn}>
            <Text style={styles.profileBtnText}>👤</Text>
          </TouchableOpacity>
        </View>

        {/* Connectivity & sync status */}
        <View style={[styles.statusCard, { backgroundColor: theme.surface }]}>
          <View style={[styles.tierBadge, { backgroundColor: badgeColor }]}>
            <Text style={styles.tierText}>{displayTier}</Text>
          </View>
          <Text style={[styles.statusLine, { color: theme.textMuted }]}>
            Unsynced packets:{' '}
            <Text style={[styles.statusHighlight, { color: theme.textSecondary }]}>{unsyncedCount}</Text>
          </Text>

          {lastDelivery ? (
            <>
              <Text style={[styles.statusLine, { color: theme.textMuted }]}>Last delivery:</Text>
              <Text style={[styles.statusLine, { color: theme.textMuted }]}>
                {'  '}Tier:{' '}
                <Text style={[styles.statusHighlight, { color: theme.textSecondary }]}>
                  {lastDelivery.tier.toUpperCase()}
                </Text>
                {'  '}Attempt #{lastDelivery.attempts}
              </Text>
              <Text style={[styles.statusSmall, { color: theme.textFaint }]}>
                {new Date(lastDelivery.deliveredAt).toLocaleTimeString()}
              </Text>
            </>
          ) : (
            <Text style={[styles.statusLine, { color: theme.textMuted }]}>No deliveries yet</Text>
          )}
        </View>

        {/* Primary action buttons */}
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: statusColors.SAFE }, sending && styles.dimmed]}
            onPress={() => handleStatus('SAFE')}
            disabled={sending}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>SAFE</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: statusColors.DANGER }, sending && styles.dimmed]}
            onPress={() => handleStatus('DANGER')}
            disabled={sending}
            activeOpacity={0.8}
          >
            <Text style={styles.actionButtonText}>DANGER</Text>
          </TouchableOpacity>
        </View>

        {/* Satellite mode toggle */}
        <View style={[styles.toggleRow, { backgroundColor: theme.surface }]}>
          <Text style={[styles.toggleLabel, { color: theme.textSecondary }]}>Satellite Mode (demo)</Text>
          <Switch
            value={satMode}
            onValueChange={toggleSatellite}
            trackColor={{ false: theme.surfaceHigh, true: hazardColors.storm }}
            thumbColor="#fff"
          />
        </View>

        {/* Mesh relay buttons */}
        <View style={styles.meshRow}>
          <TouchableOpacity
            style={[styles.meshButton, { backgroundColor: theme.surface }]}
            onPress={() => router.push('/mesh/send')}
          >
            <Text style={[styles.meshButtonText, { color: theme.textSecondary }]}>QR Send</Text>
            <Text style={[styles.meshButtonSub, { color: theme.textFaint }]}>Broadcast packet</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.meshButton, { backgroundColor: theme.surface }]}
            onPress={() => router.push('/mesh/receive')}
          >
            <Text style={[styles.meshButtonText, { color: theme.textSecondary }]}>QR Receive</Text>
            <Text style={[styles.meshButtonSub, { color: theme.textFaint }]}>Relay for others</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    padding: 20,
    paddingTop: 24,
  },
  satelliteBanner: {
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
    fontSize: 14,
  },
  statusHighlight: {
    fontWeight: '600',
  },
  statusSmall: {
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
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  toggleLabel: {
    fontSize: 15,
  },
  meshRow: {
    flexDirection: 'row',
    gap: 12,
  },
  meshButton: {
    flex: 1,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 4,
  },
  meshButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  meshButtonSub: {
    fontSize: 12,
  },
});
