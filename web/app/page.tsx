'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import { EmergencyPacket } from '@/lib/types';
import AlertFeed from '@/components/AlertFeed';
import AlertDetail from '@/components/AlertDetail';
import StatsBar from '@/components/StatsBar';

// Map must be client-only (no SSR) — mapbox-gl uses window
const DashboardMap = dynamic(() => import('@/components/DashboardMap'), { ssr: false });

export default function DashboardPage() {
  const [packets, setPackets] = useState<EmergencyPacket[]>([]);
  const [selected, setSelected] = useState<EmergencyPacket | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'DANGER' | 'SAFE' | 'UNKNOWN'>('ALL');

  useEffect(() => {
    // Initial fetch
    supabase
      .from('emergency_packets')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setPackets(data); });

    // Real-time subscription
    const channel = supabase
      .channel('admin:emergency_packets')
      .on(
        'postgres_changes' as const,
        { event: '*', schema: 'public', table: 'emergency_packets' },
        payload => {
          if (payload.eventType === 'INSERT') {
            setPackets(prev => [payload.new as EmergencyPacket, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setPackets(prev =>
              prev.map(p => p.id === payload.new.id ? (payload.new as EmergencyPacket) : p)
            );
            setSelected(prev =>
              prev?.id === payload.new.id ? (payload.new as EmergencyPacket) : prev
            );
          } else if (payload.eventType === 'DELETE') {
            const id = (payload.old as { id: string }).id;
            setPackets(prev => prev.filter(p => p.id !== id));
            setSelected(prev => prev?.id === id ? null : prev);
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  function handleSelect(packet: EmergencyPacket) {
    setSelected(prev => prev?.id === packet.id ? null : packet);
  }

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-white overflow-hidden">
      <StatsBar packets={packets} />

      <div className="flex flex-1 min-h-0">
        {/* Map — takes up most of the screen */}
        <div className="relative flex-1">
          <DashboardMap
            packets={packets}
            selected={selected}
            onSelect={handleSelect}
          />

          {selected && (
            <AlertDetail
              packet={selected}
              onClose={() => setSelected(null)}
            />
          )}
        </div>

        {/* Sidebar — alert feed */}
        <div className="w-80 flex-shrink-0">
          <AlertFeed
            packets={packets}
            selected={selected}
            filter={filter}
            onFilterChange={setFilter}
            onSelect={handleSelect}
          />
        </div>
      </div>
    </div>
  );
}
