export interface EmergencyPacket {
  id: string;
  user_id: string;
  display_name: string | null;
  status: 'SAFE' | 'DANGER' | 'UNKNOWN';
  connectivity_tier: string | null;
  delivery_attempts: number;
  delivered_at: string | null;
  lat: number | null;
  lng: number | null;
  note: string | null;
  relayed_by: string | null;
  created_at: string;
}

export function statusColor(status: string): string {
  if (status === 'DANGER') return '#dc2626';
  if (status === 'SAFE') return '#16a34a';
  return '#6b7280';
}

export function timeSince(dateStr: string | null): string {
  if (!dateStr) return '—';
  const diff = Date.now() - new Date(dateStr).getTime();
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
