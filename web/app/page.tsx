'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import { EmergencyPacket, Profile, Severity, severityColor } from '@/lib/types';
import {
  buildPacketDetailModel,
  getHazardColor,
  type HazardPopupModel,
} from '@/lib/hazardPresentation';

const DashboardMap = dynamic(() => import('@/components/DashboardMap'), { ssr: false });

function buildOverviewModel(stats: { total: number; danger: number; safe: number; gps: number }): HazardPopupModel {
  return {
    sourceLabel: 'Sentinel',
    sourceDetail: 'Global monitoring',
    title: 'Live hazard monitoring',
    hazardLabel: 'System Overview',
    hazardAccent: getHazardColor('unknown'),
    summary: `Tracking ${stats.total} live reports, ${stats.danger} danger packets, and active global hazard layers in one operational view.`,
    fields: [
      { label: 'Live Reports', value: String(stats.total), emphasis: true },
      { label: 'Danger Reports', value: String(stats.danger), emphasis: true },
      { label: 'Stable Reports', value: String(stats.safe) },
      { label: 'GPS Fixes', value: String(stats.gps) },
      { label: 'Coverage', value: 'USGS, GDACS, NASA FIRMS, NASA EONET' },
      { label: 'Source Priority', value: 'USGS over GDACS for earthquakes, FIRMS over GDACS and EONET for wildfires' },
    ],
  };
}

function DetailSidebar({ model }: { model: HazardPopupModel }) {
  return (
    <aside className="surface-low ambient-shadow hidden w-[420px] shrink-0 flex-col lg:flex">
      <div className="flex flex-1 flex-col justify-center overflow-y-auto p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: model.hazardAccent }}>
              {model.sourceLabel}
            </p>
            <h1 className="font-headline text-3xl font-bold leading-tight tracking-[-0.04em] text-[var(--on-surface)]">
              {model.title}
            </h1>
            {model.sourceDetail ? (
              <p className="mt-3 text-xs uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
                {model.sourceDetail}
              </p>
            ) : null}
          </div>
          <span
            className="shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em]"
            style={{
              color: model.hazardAccent,
              borderColor: `${model.hazardAccent}55`,
              backgroundColor: `${model.hazardAccent}18`,
            }}
          >
            {model.hazardLabel}
          </span>
        </div>

        {model.summary ? (
          <div className="surface-container mb-6 rounded-2xl p-5">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
              Summary
            </div>
            <p className="text-sm leading-7 text-[rgb(246_246_252_/_0.82)]">
              {model.summary}
            </p>
          </div>
        ) : null}

        <div className="mb-6 grid grid-cols-2 gap-4">
          {model.fields.map(field => (
            <div
              key={field.label}
              className="surface-container rounded-2xl p-4"
              style={field.accent ? { borderColor: `${field.accent}44` } : undefined}
            >
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
                {field.label}
              </div>
              <div
                className={field.emphasis ? 'font-headline text-base font-bold text-[var(--on-surface)]' : 'text-sm text-[rgb(246_246_252_/_0.82)]'}
                style={field.accent ? { color: field.accent } : undefined}
              >
                {field.value}
              </div>
            </div>
          ))}
        </div>

        {model.link ? (
          <a
            className="inline-flex rounded-full border border-[rgb(106_178_255_/_0.22)] bg-[rgb(106_178_255_/_0.08)] px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]"
            href={model.link.href}
            target="_blank"
            rel="noreferrer"
          >
            {model.link.label}
          </a>
        ) : null}
      </div>
    </aside>
  );
}

export default function DashboardPage() {
  const [packets, setPackets] = useState<EmergencyPacket[]>([]);
  const [selected, setSelected] = useState<EmergencyPacket | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [focusedHazard, setFocusedHazard] = useState<HazardPopupModel | null>(null);
  const [filterSeverity, setFilterSeverity] = useState<Severity | null>(null);
  const [filterTrapped, setFilterTrapped] = useState(false);
  const [filterMedical, setFilterMedical] = useState(false);

  useEffect(() => {
    supabase
      .from('emergency_packets')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => { if (data) setPackets(data); });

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
              prev.map(p => p.id === payload.new.id ? (payload.new as EmergencyPacket) : p),
            );
            setSelected(prev =>
              prev?.id === payload.new.id ? (payload.new as EmergencyPacket) : prev,
            );
          } else if (payload.eventType === 'DELETE') {
            const id = (payload.old as { id: string }).id;
            setPackets(prev => prev.filter(p => p.id !== id));
            setSelected(prev => prev?.id === id ? null : prev);
          }
        },
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  async function handleSelect(packet: EmergencyPacket) {
    setFocusedHazard(null);
    const toggled = selected?.id === packet.id ? null : packet;
    setSelected(toggled);
    setSelectedProfile(null);
    if (toggled?.status === 'DANGER') {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('device_id', toggled.user_id)
        .maybeSingle();
      setSelectedProfile(data ?? null);
    }
  }

  const filteredPackets = useMemo(() => {
    return packets.filter(p => {
      if (filterSeverity && p.severity !== filterSeverity) return false;
      if (filterTrapped && p.is_trapped !== true) return false;
      if (filterMedical && p.needs_medical !== true) return false;
      return true;
    });
  }, [packets, filterSeverity, filterTrapped, filterMedical]);

  const stats = useMemo(() => {
    const danger = packets.filter(p => p.status === 'DANGER').length;
    const medical = packets.filter(p => p.needs_medical).length;
    const trapped = packets.filter(p => p.is_trapped).length;
    const safe = packets.filter(p => p.status === 'SAFE').length;
    return {
      total: packets.length,
      danger,
      safe,
      medical,
      trapped
    };
  }, [packets]);

  const latestCritical = useMemo(
    () => filteredPackets.find(packet => packet.status === 'DANGER') ?? filteredPackets[0] ?? null,
    [filteredPackets],
  );

  const detailModel = useMemo(() => {
    if (focusedHazard) return focusedHazard;
    if (selected) return buildPacketDetailModel(selected, selectedProfile ?? undefined);
    return buildOverviewModel(stats);
  }, [focusedHazard, selected, selectedProfile, stats]);

  return (
    <div className="surface-base h-screen overflow-hidden text-[var(--on-surface)]">
      <header className="fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between bg-[#07090d]/80 px-6 backdrop-blur-xl">
        <div className="flex items-center gap-8">
          <div className="font-headline text-xl font-bold tracking-[-0.03em] text-white">Sentinel</div>
          <div className="hidden items-center gap-4 md:flex">
            <span className="rounded-md bg-[rgb(106_178_255_/_0.12)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
              Global Map
            </span>
            <span className="text-xs text-[var(--on-surface-variant)]">
              {stats.total} live reports
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-[var(--on-surface-variant)]">
          <span>{stats.danger} critical</span>
          <span>{stats.gps} mapped</span>
        </div>
      </header>

      <div className="flex h-full pt-16">
        <aside className="surface-low hidden h-full w-64 flex-col md:flex">
          <div className="px-6 pb-8 pt-6">
            <h2 className="font-headline text-xl font-bold text-[var(--primary)]">Disaster Center</h2>
            <p className="mt-1 text-xs text-[var(--on-surface-variant)]">Live Monitoring</p>
          </div>

          <div className="space-y-4 px-6 text-sm text-[var(--on-surface-variant)]">
            <div className="rounded-xl bg-[rgb(68_165_255_/_0.08)] px-4 py-4 text-[var(--primary)]">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em]">Overview</div>
              <div className="mt-2 text-sm text-[var(--on-surface)]">Live map, hazard feeds, and emergency packets.</div>
            </div>
            <div className="surface-container rounded-xl px-4 py-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--on-surface-variant)]">Filters</div>
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(['low', 'medium', 'high', 'critical'] as Severity[]).map(sev => (
                    <button
                      key={sev}
                      onClick={() => setFilterSeverity(filterSeverity === sev ? null : sev)}
                      className="rounded px-2 py-1 text-[10px] font-bold uppercase transition-all"
                      style={{
                        backgroundColor: filterSeverity === sev ? severityColor(sev) : `${severityColor(sev)}22`,
                        color: filterSeverity === sev ? 'white' : severityColor(sev),
                        border: `1px solid ${severityColor(sev)}44`
                      }}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => setFilterTrapped(!filterTrapped)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-all ${filterTrapped ? 'border-[#dc2626] bg-[#dc262611] text-[#dc2626]' : 'border-white/10 hover:bg-white/5'}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${filterTrapped ? 'bg-[#dc2626]' : 'bg-white/20'}`} />
                    Trapped Only
                  </button>
                  <button
                    onClick={() => setFilterMedical(!filterMedical)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-all ${filterMedical ? 'border-[#f59e0b] bg-[#f59e0b11] text-[#f59e0b]' : 'border-white/10 hover:bg-white/5'}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${filterMedical ? 'h-2 w-2 bg-[#f59e0b]' : 'bg-white/20'}`} />
                    Medical Aid Only
                  </button>
                </div>
              </div>
            </div>

            <div className="surface-container rounded-xl px-4 py-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--on-surface-variant)]">Coverage</div>
              <div className="mt-2 space-y-2">
                <div>USGS Earthquakes</div>
                <div>GDACS Global Disasters</div>
                <div>NASA FIRMS Wildfires</div>
                <div>NASA EONET Natural Events</div>
              </div>
            </div>
          </div>

          <div className="mt-auto p-5">
            <div className="surface-high rounded-xl p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--error)]" />
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">Critical Alert</span>
              </div>
              <div className="text-sm text-[var(--on-surface)]">
                {latestCritical?.note ?? latestCritical?.display_name ?? 'No critical packet currently selected'}
              </div>
            </div>
          </div>
        </aside>

        <main className="relative flex min-w-0 flex-1">
          <section className="relative flex-1 overflow-hidden">
            <div className="map-stage-gradient pointer-events-none absolute inset-0 z-10" />
            <DashboardMap
              packets={filteredPackets}
              selected={selected}
              onSelect={handleSelect}
              onHazardFocus={setFocusedHazard}
            />
          </section>

          <DetailSidebar model={detailModel} />
        </main>
      </div>
    </div>
  );
}
