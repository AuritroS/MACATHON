import { supabase } from './supabase';
import { getDeviceId, getDb } from './outbox';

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

const PROFILE_KEY = 'profile_json';

async function readLocalProfile(): Promise<Profile | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM device_config WHERE key = ?`,
    [PROFILE_KEY]
  );
  if (!row) return null;
  try {
    return JSON.parse(row.value) as Profile;
  } catch {
    return null;
  }
}

async function writeLocalProfile(profile: Profile): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO device_config (key, value) VALUES (?, ?)`,
    [PROFILE_KEY, JSON.stringify(profile)]
  );
}

export async function getLocalProfile(): Promise<Profile | null> {
  return readLocalProfile();
}

export async function saveProfile(
  data: Partial<Omit<Profile, 'id' | 'device_id' | 'created_at' | 'updated_at'>>
): Promise<Profile> {
  const deviceId = await getDeviceId();

  const { data: row, error } = await supabase
    .from('profiles')
    .upsert(
      { device_id: deviceId, user_type: 'user', ...data },
      { onConflict: 'device_id' }
    )
    .select()
    .single();

  if (error) throw error;

  const profile = row as Profile;
  await writeLocalProfile(profile);
  return profile;
}

export async function searchProfiles(query: string): Promise<Profile[]> {
  const q = `%${query}%`;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .or(`display_name.ilike.${q},phone.ilike.${q},full_name.ilike.${q}`)
    .limit(20);

  if (error) throw error;
  return (data ?? []) as Profile[];
}
