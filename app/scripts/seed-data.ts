import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables from .env
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY; // Note: Service role key is better if RLS is strict

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase URL or Key in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function seed() {
  console.log('🚀 Starting deterministic seed...');

  // 1. Clean up existing test data (Optional, but makes it deterministic)
  // We only delete the specific test IDs to avoid wiping your real data
  const testDeviceIds = ['device-001', 'device-002', 'device-003', 'device-004', 'device-old-1'];
  
  await supabase.from('emergency_packets').delete().in('user_id', testDeviceIds);
  await supabase.from('profiles').delete().in('device_id', testDeviceIds);

  console.log('🧹 Cleaned up old test data.');

  // 2. Insert Profiles
  const { data: profiles, error: pError } = await supabase.from('profiles').insert([
    { 
      device_id: 'device-001', 
      user_type: 'user', 
      display_name: 'Alice (Critical)', 
      full_name: 'Alice Johnson', 
      blood_type: 'O+', 
      medical_notes: 'Allergic to Peanuts. Needs asthma inhaler.' 
    },
    { 
      device_id: 'device-002', 
      user_type: 'user', 
      display_name: 'Bob (High)', 
      full_name: 'Bob Smith', 
      blood_type: 'A-', 
      medical_notes: 'Type 1 Diabetes' 
    },
    { 
      device_id: 'device-003', 
      user_type: 'user', 
      display_name: 'Charlie (Medium)', 
      full_name: 'Charlie Brown', 
      blood_type: 'B+', 
      medical_notes: 'None' 
    }
  ]).select();

  if (pError) console.error('Error seeding profiles:', pError);
  else console.log('✅ Profiles seeded.');

  // 3. Insert Emergency Packets
  const { error: eError } = await supabase.from('emergency_packets').insert([
    {
      user_id: 'device-001',
      status: 'DANGER',
      lat: 37.7749,
      lng: -122.4194,
      display_name: 'Alice (Critical)',
      note: 'Building collapsed, trapped under desk in the basement.',
      connectivity_tier: 'direct',
      needs_medical: true,
      is_trapped: true,
      can_move: false,
      people_count: 1,
      severity: 'critical'
    },
    {
      user_id: 'device-002',
      status: 'DANGER',
      lat: 37.7833,
      lng: -122.4167,
      display_name: 'Bob (High)',
      note: 'Severe leg laceration, bleeding heavily but conscious.',
      connectivity_tier: 'mesh',
      needs_medical: true,
      is_trapped: false,
      can_move: true,
      people_count: 2,
      severity: 'high'
    },
    {
      user_id: 'device-003',
      status: 'DANGER',
      lat: 37.7550,
      lng: -122.4400,
      display_name: 'Charlie (Medium)',
      note: 'Lost in heavy smoke on 4th floor. No fire visible yet.',
      connectivity_tier: 'satellite',
      needs_medical: false,
      is_trapped: false,
      can_move: true,
      people_count: 5,
      severity: 'medium'
    }
  ]);

  if (eError) console.error('Error seeding packets:', eError);
  else console.log('✅ Emergency packets seeded.');

  console.log('🏁 Seed complete. Check your dashboard!');
}

seed();
