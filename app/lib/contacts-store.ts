import { supabase } from './supabase';
import type { Profile } from './profile-store';
import type { EmergencyPacket } from './packet-builder';

export interface ContactWithLatest {
  contact_id: string;
  owner_id: string;
  nickname: string | null;
  profile: Profile;
  latest_packet: EmergencyPacket | null;
}

export async function getContacts(ownerProfileId: string): Promise<ContactWithLatest[]> {
  const { data: rows, error } = await supabase
    .from('user_contacts')
    .select('contact_id, owner_id, nickname, profiles!contact_id(*)')
    .eq('owner_id', ownerProfileId);

  if (error) throw error;
  if (!rows || rows.length === 0) return [];

  const results: ContactWithLatest[] = await Promise.all(
    rows.map(async (row: { contact_id: string; owner_id: string; nickname: string | null; profiles: Profile }) => {
      const profile = row.profiles;
      const { data: packets } = await supabase
        .from('emergency_packets')
        .select('*')
        .eq('user_id', profile.device_id)
        .order('created_at', { ascending: false })
        .limit(1);

      return {
        contact_id: row.contact_id,
        owner_id: row.owner_id,
        nickname: row.nickname,
        profile,
        latest_packet: packets?.[0] ?? null,
      };
    })
  );

  return results;
}

export async function addContact(
  ownerProfileId: string,
  contactProfileId: string,
  nickname?: string
): Promise<void> {
  if (ownerProfileId === contactProfileId) {
    throw new Error('You cannot add your own account to your contacts.');
  }

  const { error } = await supabase.from('user_contacts').insert({
    owner_id: ownerProfileId,
    contact_id: contactProfileId,
    nickname: nickname ?? null,
  });
  if (error) throw error;
}

export async function removeContact(
  ownerProfileId: string,
  contactProfileId: string
): Promise<void> {
  const { error } = await supabase
    .from('user_contacts')
    .delete()
    .eq('owner_id', ownerProfileId)
    .eq('contact_id', contactProfileId);
  if (error) throw error;
}
