import { supabase } from './supabase';
import { getUnsyncedPackets, markSynced, incrementAttempts } from './outbox';
import { getCurrentTier, subscribe } from './connectivity-manager';
import type { EmergencyPacket } from './packet-builder';

export interface DeliveryInfo {
  tier: string;
  attempts: number;
  deliveredAt: string;
}

let syncInterval: ReturnType<typeof setInterval> | null = null;
let isSyncing = false;
let satelliteMode = false;
let unsubscribeConnectivity: (() => void) | null = null;
let lastDelivery: DeliveryInfo | null = null;
const deliveryListeners = new Set<(info: DeliveryInfo | null) => void>();

export function setSatelliteMode(active: boolean) {
  satelliteMode = active;
}

export function getSatelliteMode(): boolean {
  return satelliteMode;
}

export function getLastDelivery(): DeliveryInfo | null {
  return lastDelivery;
}

export function subscribeDelivery(fn: (info: DeliveryInfo | null) => void): () => void {
  deliveryListeners.add(fn);
  return () => deliveryListeners.delete(fn);
}

export async function flushOutbox(): Promise<void> {
  if (isSyncing) return;
  isSyncing = true;

  try {
    const rows = await getUnsyncedPackets();

    for (const row of rows) {
      const tier = getCurrentTier();

      // Offline or degraded: skip without incrementing attempts
      if (tier === 'offline' || tier === 'degraded') {
        break;
      }

      let deliveryTier: 'direct' | 'queued' | 'satellite';

      if (satelliteMode) {
        await new Promise<void>(resolve => setTimeout(resolve, 20000));
        // Re-check after 20s wait
        if (getCurrentTier() === 'offline' || getCurrentTier() === 'degraded') {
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
      } catch {
        await incrementAttempts(row.id);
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
