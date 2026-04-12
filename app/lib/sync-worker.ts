import { supabase } from './supabase';
import { getUnsyncedPackets, markSynced, incrementAttempts } from './outbox';
import { getCurrentTier, subscribe } from './connectivity-manager';
import type { EmergencyPacket } from './packet-builder';

export type DemoFailureMode = 'none' | 'server_error' | 'timeout';

export interface DeliveryInfo {
  tier: string;
  attempts: number;
  deliveredAt: string;
}

export interface SyncStatus {
  state: 'idle' | 'blocked' | 'sending' | 'delivered' | 'failed';
  title: string;
  detail: string;
  at: string;
}

let syncInterval: ReturnType<typeof setInterval> | null = null;
let isSyncing = false;
let satelliteMode = false;
let unsubscribeConnectivity: (() => void) | null = null;
let lastDelivery: DeliveryInfo | null = null;
let demoFailureMode: DemoFailureMode = 'none';
let lastSyncStatus: SyncStatus | null = null;
const deliveryListeners = new Set<(info: DeliveryInfo | null) => void>();
const syncStatusListeners = new Set<(info: SyncStatus | null) => void>();

function publishSyncStatus(status: Omit<SyncStatus, 'at'>) {
  lastSyncStatus = {
    ...status,
    at: new Date().toISOString(),
  };
  syncStatusListeners.forEach(fn => fn(lastSyncStatus));
}

async function applyDemoFailureMode(): Promise<void> {
  if (demoFailureMode === 'none') return;

  if (demoFailureMode === 'server_error') {
    throw new Error('Simulated server rejection');
  }

  if (demoFailureMode === 'timeout') {
    await new Promise<void>(resolve => setTimeout(resolve, 1500));
    throw new Error('Simulated request timeout');
  }

  throw new Error('Simulated delivery failure');
}

export function setSatelliteMode(active: boolean) {
  satelliteMode = active;
}

export function getSatelliteMode(): boolean {
  return satelliteMode;
}

export function getLastDelivery(): DeliveryInfo | null {
  return lastDelivery;
}

export function getDemoFailureMode(): DemoFailureMode {
  return demoFailureMode;
}

export function setDemoFailureMode(mode: DemoFailureMode) {
  demoFailureMode = mode;
  publishSyncStatus({
    state: 'idle',
    title: mode === 'none' ? 'Ready' : 'Test mode on',
    detail:
      mode === 'none'
        ? 'Updates will send normally when a connection is available.'
        : mode === 'server_error'
          ? 'Retries will keep items saved on this device.'
          : 'Retries will act like the network is too slow to finish.',
  });
}

export function getLastSyncStatus(): SyncStatus | null {
  return lastSyncStatus;
}

export function subscribeDelivery(fn: (info: DeliveryInfo | null) => void): () => void {
  deliveryListeners.add(fn);
  return () => deliveryListeners.delete(fn);
}

export function subscribeSyncStatus(fn: (info: SyncStatus | null) => void): () => void {
  syncStatusListeners.add(fn);
  return () => syncStatusListeners.delete(fn);
}

export async function flushOutbox(): Promise<void> {
  if (isSyncing) return;
  isSyncing = true;

  try {
    const rows = await getUnsyncedPackets();
    if (rows.length === 0) {
      publishSyncStatus({
        state: 'idle',
        title: 'All caught up',
        detail: 'There are no saved updates waiting to send.',
      });
      return;
    }

    for (const row of rows) {
      const tier = getCurrentTier();

      // Offline or degraded: skip without incrementing attempts
      if (tier === 'offline' || tier === 'degraded') {
        publishSyncStatus({
          state: 'blocked',
          title: tier === 'offline' ? 'No connection' : 'Connection unstable',
          detail:
            tier === 'offline'
              ? 'Updates stay saved on this device until service returns.'
              : 'Sending is paused until the connection improves.',
        });
        break;
      }

      let deliveryTier: 'direct' | 'queued' | 'satellite';

      if (satelliteMode) {
        publishSyncStatus({
          state: 'sending',
          title: 'Sending by relay',
          detail: 'Passing the update along before it reaches the network.',
        });
        await new Promise<void>(resolve => setTimeout(resolve, 20000));
        // Re-check after 20s wait
        if (getCurrentTier() === 'offline' || getCurrentTier() === 'degraded') {
          publishSyncStatus({
            state: 'blocked',
            title: 'Relay paused',
            detail: 'The handoff stopped before the update could finish sending.',
          });
          break;
        }
        deliveryTier = 'satellite';
      } else {
        // Packets with prior attempts were previously queued
        deliveryTier = row.attempts > 0 ? 'queued' : 'direct';
      }

      const packet = JSON.parse(row.payload) as EmergencyPacket;
      const packetToSend = {
        ...packet,
        connectivity_tier: deliveryTier,
        delivery_attempts: row.attempts + 1,
        delivered_at: new Date().toISOString(),
      };

      try {
        publishSyncStatus({
          state: 'sending',
          title: 'Sending update',
          detail: `Trying again (${packetToSend.delivery_attempts}) using ${deliveryTier}.`,
        });

        await applyDemoFailureMode();

        const { error } = await supabase
          .from('emergency_packets')
          .upsert(packetToSend, { onConflict: 'id' });

        if (error) throw error;

        await markSynced(row.id);
        lastDelivery = {
          tier: deliveryTier,
          attempts: packetToSend.delivery_attempts,
          deliveredAt: packetToSend.delivered_at,
        };
        deliveryListeners.forEach(fn => fn(lastDelivery));
        publishSyncStatus({
          state: 'delivered',
          title: 'Update sent',
          detail: `Sent using ${deliveryTier} after ${packetToSend.delivery_attempts} attempt${packetToSend.delivery_attempts === 1 ? '' : 's'}.`,
        });
      } catch {
        await incrementAttempts(row.id);
        publishSyncStatus({
          state: 'failed',
          title: 'Send incomplete',
          detail: `Attempt ${packetToSend.delivery_attempts} did not finish. The update is still saved on this device.`,
        });
      }
    }
  } finally {
    isSyncing = false;
  }
}

export function startSyncWorker(): void {
  if (syncInterval) return;

  flushOutbox();
  syncInterval = setInterval(flushOutbox, 5000);

  // Fire immediately when connectivity transitions back to direct
  unsubscribeConnectivity = subscribe(tier => {
    if (tier === 'direct') {
      flushOutbox();
    }
  });
}

export function stopSyncWorker(): void {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
  if (unsubscribeConnectivity) {
    unsubscribeConnectivity();
    unsubscribeConnectivity = null;
  }
}
