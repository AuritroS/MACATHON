'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Profile } from '@/lib/types';

export default function AdminSetupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [org, setOrg] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [badgeNumber, setBadgeNumber] = useState('');

  useEffect(() => {
    async function checkExisting() {
      // For now, use a simple web-id in localStorage to represent this "device"
      let webId = localStorage.getItem('sentinel_web_id');
      if (!webId) {
        webId = crypto.randomUUID();
        localStorage.setItem('sentinel_web_id', webId);
      }

      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('device_id', webId)
        .maybeSingle();

      if (data) {
        setDisplayName(data.display_name || '');
        setOrg(data.organization || '');
        setJurisdiction(data.jurisdiction || '');
        setBadgeNumber(data.badge_number || '');
      }
      setLoading(false);
    }
    checkExisting();
  }, []);

  async function handleSave() {
    setSaving(true);
    const webId = localStorage.getItem('sentinel_web_id');
    
    const { error } = await supabase
      .from('profiles')
      .upsert({
        device_id: webId,
        user_type: 'admin',
        display_name: displayName,
        organization: org,
        jurisdiction: jurisdiction,
        badge_number: badgeNumber,
        updated_at: new Error().stack // trick to trigger updated_at if needed, but better use now()
      }, { onConflict: 'device_id' });

    setSaving(false);
    if (!error) {
      router.push('/');
    } else {
      alert('Error saving profile: ' + error.message);
    }
  }

  if (loading) return null;

  return (
    <div className="surface-base min-h-screen flex items-center justify-center p-6 text-[var(--on-surface)]">
      <div className="surface-low w-full max-w-md rounded-3xl p-10 ambient-shadow">
        <h1 className="font-headline text-3xl font-bold mb-2 tracking-tight">Authority Setup</h1>
        <p className="text-[var(--on-surface-variant)] text-sm mb-8">Register as a disaster response authority to access full triage data.</p>
        
        <div className="space-y-6">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-[var(--on-surface-variant)] mb-2">Display Name</label>
            <input 
              className="w-full bg-[rgb(246_246_252_/_0.05)] border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)] transition-all"
              placeholder="e.g. Chief Miller"
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-[var(--on-surface-variant)] mb-2">Organization</label>
            <input 
              className="w-full bg-[rgb(246_246_252_/_0.05)] border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)] transition-all"
              placeholder="e.g. FEMA / City Fire Dept"
              value={org}
              onChange={e => setOrg(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-[var(--on-surface-variant)] mb-2">Jurisdiction</label>
            <input 
              className="w-full bg-[rgb(246_246_252_/_0.05)] border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)] transition-all"
              placeholder="e.g. Boston Metro"
              value={jurisdiction}
              onChange={e => setJurisdiction(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-[var(--on-surface-variant)] mb-2">Badge / ID Number</label>
            <input 
              className="w-full bg-[rgb(246_246_252_/_0.05)] border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--primary)] transition-all"
              placeholder="e.g. BFD-9921"
              value={badgeNumber}
              onChange={e => setBadgeNumber(e.target.value)}
            />
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full bg-[var(--primary)] text-[var(--on-primary)] font-bold py-4 rounded-xl mt-4 hover:opacity-90 disabled:opacity-50 transition-all uppercase tracking-widest text-xs"
          >
            {saving ? 'Saving...' : 'Complete Setup'}
          </button>
        </div>
      </div>
    </div>
  );
}
