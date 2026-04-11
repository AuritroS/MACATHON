import * as Location from 'expo-location';
import { getDeviceId } from './outbox';

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export interface EmergencyPacket {
  id: string;
  user_id: string;
  display_name: string | null;
  status: 'SAFE' | 'DANGER' | 'UNKNOWN';
  lat: number | null;
  lng: number | null;
  connectivity_tier: string | null;
  delivery_attempts: number;
  queued_at: string;
  delivered_at: string | null;
  relayed_by: string | null;
  note: string | null;
}

export async function buildPacket(params: {
  status: 'SAFE' | 'DANGER' | 'UNKNOWN';
  displayName?: string;
  note?: string;
}): Promise<EmergencyPacket> {
  const userId = await getDeviceId();

  let lat: number | null = null;
  let lng: number | null = null;

  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === 'granted') {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      lat = location.coords.latitude;
      lng = location.coords.longitude;
    }
  } catch {
    // Location unavailable — proceed without it
  }

  return {
    id: uuidv4(),
    user_id: userId,
    display_name: params.displayName ?? `Device-${userId.slice(0, 6)}`,
    status: params.status,
    lat,
    lng,
    connectivity_tier: null,
    delivery_attempts: 0,
    queued_at: new Date().toISOString(),
    delivered_at: null,
    relayed_by: null,
    note: params.note ?? null,
  };
}
