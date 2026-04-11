import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase URL or publishable key in app/.env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const DEMO_DEVICES = [
  'demo-alex-001',
  'demo-sam-002',
  'demo-priya-003',
  'demo-maya-004',
  'demo-liam-005',
  'demo-noah-006',
] as const;

const profileSeed = [
  {
    device_id: 'demo-alex-001',
    user_type: 'user' as const,
    display_name: 'Alex Chen',
    full_name: 'Alex Chen',
    phone: '+1 415 555 0101',
    blood_type: 'O+' as const,
    medical_notes: 'Asthma. Inhaler in backpack.',
  },
  {
    device_id: 'demo-sam-002',
    user_type: 'user' as const,
    display_name: 'Sam Rivera',
    full_name: 'Samuel Rivera',
    phone: '+1 415 555 0102',
    blood_type: 'A-' as const,
    medical_notes: 'Left ankle fracture from debris impact.',
  },
  {
    device_id: 'demo-priya-003',
    user_type: 'user' as const,
    display_name: 'Priya Patel',
    full_name: 'Priya Patel',
    phone: '+1 415 555 0103',
    blood_type: 'B+',
    medical_notes: 'No known conditions.',
  },
  {
    device_id: 'demo-maya-004',
    user_type: 'user' as const,
    display_name: 'Maya Thompson',
    full_name: 'Maya Thompson',
    phone: '+1 415 555 0104',
    blood_type: 'AB+',
    medical_notes: 'Pregnant, second trimester.',
  },
  {
    device_id: 'demo-liam-005',
    user_type: 'user' as const,
    display_name: 'Liam Brooks',
    full_name: 'Liam Brooks',
    phone: '+1 415 555 0105',
    blood_type: 'O-',
    medical_notes: 'Diabetic, insulin in jacket pocket.',
  },
  {
    device_id: 'demo-noah-006',
    user_type: 'admin' as const,
    display_name: 'Noah Ruiz',
    full_name: 'Noah Ruiz',
    phone: '+1 415 555 0106',
    organization: 'MACATHON Command',
    jurisdiction: 'Downtown Response Sector',
    badge_number: 'CMD-204',
    blood_type: 'unknown' as const,
    medical_notes: null,
  },
];

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

const packetSeed = [
  {
    id: 'a1111111-1111-4111-8111-111111111111',
    user_id: 'demo-sam-002',
    display_name: 'Sam Rivera',
    status: 'DANGER' as const,
    lat: 28.9714,
    lng: 50.8203,
    connectivity_tier: 'direct' as const,
    delivery_attempts: 1,
    queued_at: minutesAgo(18),
    delivered_at: minutesAgo(17),
    relayed_by: null,
    note: 'Pinned under a light shelf in the lobby. Bleeding from lower leg.',
    needs_medical: true,
    is_trapped: true,
    can_move: false,
    people_count: 1,
    severity: 'critical' as const,
    created_at: minutesAgo(18),
  },
  {
    id: 'b2222222-2222-4222-8222-222222222222',
    user_id: 'demo-priya-003',
    display_name: 'Priya Patel',
    status: 'DANGER' as const,
    lat: 30.5819,
    lng: 50.2294,
    connectivity_tier: 'mesh' as const,
    delivery_attempts: 2,
    queued_at: minutesAgo(14),
    delivered_at: minutesAgo(11),
    relayed_by: 'relay-west-01',
    note: 'Smoke in the stairwell. Escorting two coworkers to the roof access door.',
    needs_medical: false,
    is_trapped: false,
    can_move: true,
    people_count: 3,
    severity: 'high' as const,
    created_at: minutesAgo(14),
  },
  {
    id: 'c3333333-3333-4333-8333-333333333333',
    user_id: 'demo-maya-004',
    display_name: 'Maya Thompson',
    status: 'DANGER' as const,
    lat: 29.1646,
    lng: 50.9058,
    connectivity_tier: 'satellite' as const,
    delivery_attempts: 1,
    queued_at: minutesAgo(9),
    delivered_at: minutesAgo(8),
    relayed_by: null,
    note: 'Sheltering in parking garage with limited air flow. Requesting priority extraction.',
    needs_medical: true,
    is_trapped: false,
    can_move: true,
    people_count: 2,
    severity: 'high' as const,
    created_at: minutesAgo(9),
  },
  {
    id: 'd4444444-4444-4444-8444-444444444444',
    user_id: 'demo-liam-005',
    display_name: 'Liam Brooks',
    status: 'SAFE' as const,
    lat: 30.5968,
    lng: 50.2584,
    connectivity_tier: 'queued' as const,
    delivery_attempts: 3,
    queued_at: minutesAgo(6),
    delivered_at: minutesAgo(4),
    relayed_by: null,
    note: 'Evacuated to the south assembly point with first aid supplies.',
    needs_medical: false,
    is_trapped: false,
    can_move: true,
    people_count: 4,
    severity: 'low' as const,
    created_at: minutesAgo(6),
  },
  {
    id: 'e5555555-5555-4555-8555-555555555555',
    user_id: 'demo-alex-001',
    display_name: 'Alex Chen',
    status: 'SAFE' as const,
    lat: 28.9184,
    lng: 50.8385,
    connectivity_tier: 'direct' as const,
    delivery_attempts: 1,
    queued_at: minutesAgo(3),
    delivered_at: minutesAgo(2),
    relayed_by: null,
    note: 'Checked in before heading to assist nearby coworkers.',
    needs_medical: false,
    is_trapped: false,
    can_move: true,
    people_count: 1,
    severity: 'low' as const,
    created_at: minutesAgo(3),
  },
];

async function cleanupExistingData(): Promise<void> {
  const { data: existingProfiles } = await supabase
    .from('profiles')
    .select('id')
    .in('device_id', [...DEMO_DEVICES]);

  const existingProfileIds = (existingProfiles ?? []).map(profile => profile.id);
  if (existingProfileIds.length > 0) {
    await supabase.from('user_contacts').delete().in('owner_id', existingProfileIds);
    await supabase.from('user_contacts').delete().in('contact_id', existingProfileIds);
  }

  await supabase.from('emergency_packets').delete().in('user_id', [...DEMO_DEVICES]);
  await supabase.from('profiles').delete().in('device_id', [...DEMO_DEVICES]);
}

async function seedProfiles() {
  const { data, error } = await supabase
    .from('profiles')
    .insert(profileSeed)
    .select('id, device_id');

  if (error) {
    throw error;
  }

  const profileIds = new Map<string, string>();
  for (const profile of data ?? []) {
    profileIds.set(profile.device_id, profile.id);
  }

  return profileIds;
}

async function seedContacts(profileIds: Map<string, string>) {
  const contactRows = [
    {
      owner_id: profileIds.get('demo-alex-001'),
      contact_id: profileIds.get('demo-sam-002'),
      nickname: 'Sam',
    },
    {
      owner_id: profileIds.get('demo-alex-001'),
      contact_id: profileIds.get('demo-priya-003'),
      nickname: 'Priya',
    },
    {
      owner_id: profileIds.get('demo-alex-001'),
      contact_id: profileIds.get('demo-maya-004'),
      nickname: 'Maya',
    },
    {
      owner_id: profileIds.get('demo-priya-003'),
      contact_id: profileIds.get('demo-alex-001'),
      nickname: 'Alex',
    },
  ].filter(
    (
      row,
    ): row is {
      owner_id: string;
      contact_id: string;
      nickname: string;
    } => Boolean(row.owner_id && row.contact_id),
  );

  if (contactRows.length === 0) {
    return;
  }

  const { error } = await supabase.from('user_contacts').insert(contactRows);
  if (error) {
    throw error;
  }
}

async function seedPackets() {
  const { error } = await supabase.from('emergency_packets').insert(packetSeed);
  if (error) {
    throw error;
  }
}

async function seed() {
  console.log('Seeding demo scenario...');

  await cleanupExistingData();
  console.log('Removed previous demo rows.');

  const profileIds = await seedProfiles();
  console.log(`Seeded ${profileIds.size} demo profiles.`);

  await seedContacts(profileIds);
  console.log('Seeded demo contact graph.');

  await seedPackets();
  console.log(`Seeded ${packetSeed.length} demo packets.`);

  console.log('Demo seed complete.');
}

seed().catch(error => {
  console.error('Demo seed failed:', error);
  process.exit(1);
});
