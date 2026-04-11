export type Severity = 'low' | 'medium' | 'high' | 'critical';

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
  // triage fields — null on pre-migration packets
  needs_medical: boolean | null;
  is_trapped: boolean | null;
  can_move: boolean | null;
  people_count: number | null;
  severity: Severity | null;
}

export interface Profile {
  id: string;
  device_id: string;
  auth_user_id: string | null;
  user_type: 'user' | 'admin';
  display_name: string | null;
  email: string | null;
  phone: string | null;
  full_name: string | null;
  blood_type: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'unknown' | null;
  medical_notes: string | null;
  organization: string | null;
  jurisdiction: string | null;
  badge_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserContact {
  id: string;
  owner_id: string;
  contact_id: string;
  nickname: string | null;
  created_at: string;
  profile?: Profile;
}

import { statusColors, eqColors, palette } from './tokens';

export function severityColor(severity: Severity | null | undefined): string {
  if (severity === 'critical') return eqColors.high;
  if (severity === 'high')     return eqColors.high;
  if (severity === 'medium')   return eqColors.medium;
  if (severity === 'low')      return eqColors.low;
  return palette.grey400;
}

export function statusColor(status: string): string {
  return statusColors[status as keyof typeof statusColors] ?? statusColors.UNKNOWN;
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
