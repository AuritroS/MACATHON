'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import { EmergencyPacket } from '@/lib/types';
import { type HazardPopupModel } from '@/lib/hazardPresentation';

const DashboardMap = dynamic(() => import('@/components/DashboardMap'), { ssr: false });

function fieldValue(model: HazardPopupModel | null, label: string, fallback = 'Unknown') {
  return model?.fields.find(field => field.label === label)?.value ?? fallback;
}

export default function DashboardPage() {
  const [packets, setPackets] = useState<EmergencyPacket[]>([]);
  const [selected, setSelected] = useState<EmergencyPacket | null>(null);
  const [focusedHazard, setFocusedHazard] = useState<HazardPopupModel | null>(null);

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

  function handleSelect(packet: EmergencyPacket) {
    setFocusedHazard(null);
    setSelected(prev => prev?.id === packet.id ? null : packet);
  }

  const stats = useMemo(() => {
    const danger = packets.filter(packet => packet.status === 'DANGER').length;
    const safe = packets.filter(packet => packet.status === 'SAFE').length;
    const gps = packets.filter(packet => packet.lat != null && packet.lng != null).length;
    return { total: packets.length, danger, safe, gps };
  }, [packets]);

  const latestCritical = useMemo(
    () => packets.find(packet => packet.status === 'DANGER') ?? packets[0] ?? null,
    [packets],
  );

  const panelTitle = focusedHazard?.title
    ?? selected?.display_name
    ?? latestCritical?.display_name
    ?? 'Global Situation Overview';

  const panelEyebrow = focusedHazard
    ? `HAZARD: ${focusedHazard.hazardLabel.toUpperCase()}`
    : selected
      ? `PACKET: ${selected.status}`
      : 'GLOBAL MONITORING';

  const panelSummary = focusedHazard?.summary
    ?? selected?.note
    ?? 'Calm editorial monitoring view across live hazard layers and packet traffic.';

  const primaryMetric = focusedHazard?.fields[0]?.value ?? `${stats.total}`;
  const primaryMetricLabel = focusedHazard?.fields[0]?.label ?? 'Live Reports';
  const secondaryMetric = focusedHazard?.fields[1]?.value ?? `${stats.danger}`;
  const secondaryMetricLabel = focusedHazard?.fields[1]?.label ?? 'Danger Reports';
  const tertiaryMetric = focusedHazard?.fields[2]?.value ?? `${stats.gps}`;
  const tertiaryMetricLabel = focusedHazard?.fields[2]?.label ?? 'GPS Fixes';

  return (
    <div className="surface-base h-screen overflow-hidden text-[var(--on-surface)]">
      <header className="fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between bg-[#07090d]/80 px-6 backdrop-blur-xl">
        <div className="flex items-center gap-8">
          <div className="font-headline text-xl font-bold tracking-[-0.03em] text-white">Sentinel</div>
          <nav className="hidden items-center gap-6 md:flex">
            <span className="font-headline border-b-2 border-[var(--primary)] py-1 text-sm text-[var(--primary)]">Global Map</span>
            <span className="font-headline py-1 text-sm text-[var(--on-surface-variant)]">Analytics</span>
            <span className="font-headline py-1 text-sm text-[var(--on-surface-variant)]">Reports</span>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <button className="glass-panel flex h-10 w-10 items-center justify-center rounded-lg text-[var(--on-surface-variant)]">⟳</button>
          <button className="glass-panel flex h-10 w-10 items-center justify-center rounded-lg text-[var(--on-surface-variant)]">⚙</button>
          <div className="surface-container flex h-10 w-10 items-center justify-center rounded-lg font-headline text-sm font-bold text-[var(--primary)]">
            AR
          </div>
        </div>
      </header>

      <div className="flex h-full pt-16">
        <aside className="surface-low hidden h-full w-64 flex-col md:flex">
          <div className="px-6 pb-8 pt-6">
            <h2 className="font-headline text-xl font-bold text-[var(--primary)]">Disaster Center</h2>
            <p className="mt-1 text-xs text-[var(--on-surface-variant)]">Live Monitoring</p>
          </div>

          <nav className="space-y-1 px-3">
            {[
              ['Dashboard', true],
              ['Global Map', false],
              ['Live Feed', false],
              ['Analytics', false],
              ['Reports', false],
            ].map(([label, active]) => (
              <div
                key={label}
                className={`flex items-center gap-3 px-4 py-3 text-sm ${active ? 'bg-[rgb(68_165_255_/_0.1)] text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'}`}
                style={active ? { boxShadow: 'inset 3px 0 0 var(--primary)' } : undefined}
              >
                <span className="text-base">{active ? '▣' : '◦'}</span>
                <span>{label}</span>
              </div>
            ))}
          </nav>

          <div className="mt-auto p-5">
            <div className="surface-high rounded-xl p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--error)]" />
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">Critical Alert</span>
              </div>
              <div className="text-sm text-[var(--on-surface)]">
                {latestCritical?.note ?? latestCritical?.display_name ?? 'No critical packet selected'}
              </div>
              <button className="mt-4 h-10 w-full rounded-md bg-[var(--error-container,rgba(159,5,25,0.9))] text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                Respond
              </button>
            </div>
          </div>
        </aside>

        <main className="relative flex min-w-0 flex-1">
          <section className="relative flex-1 overflow-hidden">
            <div className="map-stage-gradient pointer-events-none absolute inset-0 z-10" />
            <DashboardMap
              packets={packets}
              selected={selected}
              onSelect={handleSelect}
              onHazardFocus={setFocusedHazard}
            />
          </section>

          <aside className="surface-low ambient-shadow hidden w-[420px] shrink-0 flex-col lg:flex">
            <div className="flex-1 overflow-y-auto p-8">
              <div className="mb-8 flex items-start justify-between gap-4">
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: focusedHazard?.hazardAccent ?? 'var(--secondary)' }}>
                    {panelEyebrow}
                  </p>
                  <h1 className="font-headline text-4xl font-bold leading-none tracking-[-0.04em] text-[var(--on-surface)]">
                    {panelTitle}
                  </h1>
                </div>
                <span className="rounded-md bg-[rgb(255_152_0_/_0.18)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--secondary)]">
                  {focusedHazard ? 'ACTIVE' : 'LIVE'}
                </span>
              </div>

              <div className="mb-8 grid grid-cols-2 gap-4">
                <div className="surface-container col-span-2 rounded-xl p-5">
                  <p className="mb-4 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
                    {primaryMetricLabel}
                  </p>
                  <div className="flex items-end justify-between">
                    <span className="font-headline text-5xl font-bold leading-none text-[var(--on-surface)]">
                      {primaryMetric}
                    </span>
                    <div className="flex h-12 items-end gap-1">
                      {[18, 24, 30, 38, 48].map(height => (
                        <span key={height} className="w-1.5 bg-[var(--primary)]" style={{ height, opacity: height / 52 }} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="surface-container rounded-xl p-4">
                  <div className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
                    {secondaryMetricLabel}
                  </div>
                  <div className="font-headline text-2xl font-bold text-[var(--on-surface)]">{secondaryMetric}</div>
                  <div className="mt-1 text-[10px]" style={{ color: focusedHazard?.hazardAccent ?? 'var(--secondary)' }}>
                    {focusedHazard ? fieldValue(focusedHazard, 'Time') : `${stats.danger} critical`}
                  </div>
                </div>

                <div className="surface-container rounded-xl p-4">
                  <div className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
                    {tertiaryMetricLabel}
                  </div>
                  <div className="font-headline text-2xl font-bold text-[var(--on-surface)]">{tertiaryMetric}</div>
                  <div className="mt-1 text-[10px] text-[var(--on-surface-variant)]">
                    {focusedHazard ? fieldValue(focusedHazard, 'Geometry') : `${stats.gps} mapped`}
                  </div>
                </div>

                <div className="surface-container col-span-2 rounded-xl p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">Containment Status</span>
                    <span className="text-[10px] font-bold text-[var(--on-surface)]">
                      {focusedHazard ? fieldValue(focusedHazard, 'Severity') : `${stats.safe} stable`}
                    </span>
                  </div>
                  <div className="surface-highest h-1.5 w-full overflow-hidden rounded-full">
                    <div className="h-full bg-[var(--secondary)]" style={{ width: focusedHazard ? '42%' : `${Math.min(100, Math.max(8, stats.safe * 8))}%` }} />
                  </div>
                </div>
              </div>

              <div className="mb-8 space-y-4">
                <h3 className="font-headline text-sm font-bold uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
                  Live Intelligence Summary
                </h3>
                <p className="text-sm leading-7 text-[rgb(246_246_252_/_0.8)]">
                  {panelSummary}
                </p>
              </div>

              <button className="mb-6 flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[var(--primary)] to-[var(--primary-container)] font-bold text-black transition hover:brightness-110">
                <span>⟐</span>
                <span>Deploy Emergency Response</span>
              </button>
            </div>

            <div className="surface-container px-8 py-5">
              <div className="grid grid-cols-2 gap-3">
                <button className="surface-high rounded-xl px-4 py-4 text-sm font-medium text-[var(--on-surface-variant)]">
                  Export Data
                </button>
                <button className="surface-high rounded-xl px-4 py-4 text-sm font-medium text-[var(--on-surface-variant)]">
                  Notify Partners
                </button>
              </div>
            </div>
          </aside>
        </main>
      </div>
    </div>
  );
}
