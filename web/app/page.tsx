'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import {
  EmergencyPacket,
  Profile,
  Severity,
  severityColor,
  statusColor,
  timeSince,
} from '@/lib/types';
import {
  buildPacketDetailModel,
  getHazardColor,
  type HazardPopupModel,
} from '@/lib/hazardPresentation';
import type { MapContext } from '@/components/DashboardMap';

const DashboardMap = dynamic(() => import('@/components/DashboardMap'), { ssr: false });

const STREAM_LIMIT = 80;
const DISPATCH_ACTIONS = [
  { key: 'ems', label: 'Dispatch EMS', accent: '#f59e0b' },
  { key: 'fire', label: 'Dispatch Fire', accent: '#ef4444' },
  { key: 'rescue', label: 'Assign Rescue', accent: '#6ab2ff' },
  { key: 'broadcast', label: 'Broadcast Alert', accent: '#8b5cf6' },
] as const;

type DispatchActionKey = (typeof DISPATCH_ACTIONS)[number]['key'];

function buildOverviewModel(stats: {
  total: number;
  danger: number;
  safe: number;
  gps: number;
  medical: number;
  trapped: number;
}): HazardPopupModel {
  return {
    sourceLabel: 'Sentinel',
    sourceDetail: 'Operational overview',
    title: 'Incident theater',
    hazardLabel: 'Live Summary',
    hazardAccent: getHazardColor('unknown'),
    summary: `Natural hazard overlays remain active while ${stats.total} field packets stream in for triage and dispatch.`,
    fields: [
      { label: 'Live Reports', value: String(stats.total), emphasis: true },
      { label: 'Danger Reports', value: String(stats.danger), emphasis: true },
      { label: 'Safe Check-ins', value: String(stats.safe) },
      { label: 'GPS Fixes', value: String(stats.gps) },
      { label: 'Medical Cases', value: String(stats.medical) },
      { label: 'Trapped Cases', value: String(stats.trapped) },
    ],
  };
}

function LiveStream({
  packets,
  selected,
  onSelect,
  dispatchByPacket,
  stats,
}: {
  packets: EmergencyPacket[];
  selected: EmergencyPacket | null;
  onSelect: (packet: EmergencyPacket) => void;
  dispatchByPacket: Record<string, DispatchActionKey[]>;
  stats: {
    total: number;
    danger: number;
    medical: number;
    trapped: number;
  };
}) {
  return (
    <aside className="surface-low flex h-full w-[340px] shrink-0 flex-col border-r border-white/6">
      <div className="border-b border-white/6 px-5 py-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="font-headline text-lg font-bold text-[var(--on-surface)]">Live Incident Stream</div>
          <div className="flex items-center gap-2 rounded-full bg-[var(--primary)]/10 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--primary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--primary)] animate-pulse" />
            Live
          </div>
        </div>
        <p className="text-sm leading-6 text-[var(--on-surface-variant)]">
          New emergency packets appear here first. Select one to correlate it against the active hazard field on the map.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 border-b border-white/6 px-5 py-3">
        <div className="surface-container rounded-2xl px-3 py-3 text-center">
          <div className="text-lg font-bold text-[var(--on-surface)]">{stats.total}</div>
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--on-surface-variant)]">Packets</div>
        </div>
        <div className="surface-container rounded-2xl px-3 py-3 text-center">
          <div className="text-lg font-bold text-[var(--error)]">
            {stats.danger}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--on-surface-variant)]">Danger</div>
        </div>
        <div className="surface-container rounded-2xl px-3 py-3 text-center">
          <div className="text-lg font-bold text-[#f59e0b]">
            {stats.medical}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--on-surface-variant)]">Medical</div>
        </div>
        <div className="surface-container rounded-2xl px-3 py-3 text-center">
          <div className="text-lg font-bold text-[#fb7185]">{stats.trapped}</div>
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--on-surface-variant)]">Trapped</div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="space-y-3">
          {packets.length === 0 ? (
            <div className="surface-container rounded-3xl px-5 py-8 text-center text-sm text-[var(--on-surface-variant)]">
              No packets match the active filters.
            </div>
          ) : (
            packets.map(packet => {
              const isSelected = selected?.id === packet.id;
              const packetColor = statusColor(packet.status);
              const severity = packet.severity ? packet.severity.toUpperCase() : 'UNTRIAGED';
              const dispatchState = dispatchByPacket[packet.id] ?? [];

              return (
                <button
                  key={packet.id}
                  onClick={() => onSelect(packet)}
                  className={`w-full rounded-3xl border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-[var(--primary)] bg-[var(--primary)]/10 shadow-[0_0_0_1px_rgba(106,178,255,0.15)]'
                      : 'border-white/6 bg-white/[0.025] hover:border-white/14 hover:bg-white/[0.045]'
                  }`}
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="mb-1 flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: packetColor }} />
                        <span className="truncate font-semibold text-[var(--on-surface)]">
                          {packet.display_name ?? packet.user_id.slice(0, 8)}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--on-surface-variant)]">
                        {timeSince(packet.delivered_at ?? packet.created_at)} • {packet.lat != null ? 'mapped' : 'no gps'}
                      </div>
                    </div>

                    <span
                      className="rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em]"
                      style={{ backgroundColor: `${packetColor}22`, color: packetColor }}
                    >
                      {packet.status}
                    </span>
                  </div>

                  <div className="mb-3 flex flex-wrap gap-2">
                    <span
                      className="rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em]"
                      style={{
                        backgroundColor: `${severityColor(packet.severity)}22`,
                        color: severityColor(packet.severity),
                      }}
                    >
                      {severity}
                    </span>
                    <span className="rounded-full bg-white/6 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--on-surface-variant)]">
                      {packet.connectivity_tier ?? 'unknown link'}
                    </span>
                    <span className="rounded-full bg-white/6 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--on-surface-variant)]">
                      attempt {packet.delivery_attempts}
                    </span>
                    {dispatchState.map(actionKey => {
                      const action = DISPATCH_ACTIONS.find(item => item.key === actionKey);
                      if (!action) return null;
                      return (
                        <span
                          key={action.key}
                          className="rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em]"
                          style={{ backgroundColor: `${action.accent}20`, color: action.accent }}
                        >
                          {action.key}
                        </span>
                      );
                    })}
                  </div>

                  {packet.note ? (
                    <p className="line-clamp-2 text-sm leading-6 text-[rgb(246_246_252_/_0.82)]">
                      {packet.note}
                    </p>
                  ) : (
                    <p className="text-sm leading-6 text-[var(--text-faint)]">
                      No freeform note attached. Use the map and triage fields for context.
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}

function CommandPanel({
  model,
  selected,
  focusedHazard,
  mapContext,
  filterSeverity,
  setFilterSeverity,
  filterTrapped,
  setFilterTrapped,
  filterMedical,
  setFilterMedical,
  dispatchState,
  onToggleDispatch,
}: {
  model: HazardPopupModel;
  selected: EmergencyPacket | null;
  focusedHazard: HazardPopupModel | null;
  mapContext: MapContext | null;
  filterSeverity: Severity | null;
  setFilterSeverity: (severity: Severity | null) => void;
  filterTrapped: boolean;
  setFilterTrapped: (value: boolean) => void;
  filterMedical: boolean;
  setFilterMedical: (value: boolean) => void;
  dispatchState: DispatchActionKey[];
  onToggleDispatch: (action: DispatchActionKey) => void;
}) {
  const isPacketSelected = Boolean(selected && !focusedHazard);

  return (
    <aside className="surface-low flex h-full w-[390px] shrink-0 flex-col border-l border-white/6">
      <div className="border-b border-white/6 px-5 py-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="font-headline text-lg font-bold text-[var(--on-surface)]">Command Panel</div>
          <span
            className="rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em]"
            style={{
              backgroundColor: `${model.hazardAccent}18`,
              color: model.hazardAccent,
              border: `1px solid ${model.hazardAccent}33`,
            }}
          >
            {model.hazardLabel}
          </span>
        </div>
        <p className="text-sm leading-6 text-[var(--on-surface-variant)]">
          Use the live map to understand the hazard field, then triage and stage dispatch from here.
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="space-y-4">
        <section className="surface-container rounded-[28px] p-4">
          {mapContext ? (
            <div
              className="mb-4 rounded-2xl border px-4 py-3.5"
              style={{
                borderColor: `${mapContext.accent}44`,
                backgroundColor: `${mapContext.accent}12`,
              }}
            >
              <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: mapContext.accent }}>
                Hazard Signal
              </div>
              <div className="mb-1 text-sm font-bold text-[var(--on-surface)]">{mapContext.title}</div>
              <div className="text-sm leading-6 text-[rgb(246_246_252_/_0.82)]">{mapContext.detail}</div>
            </div>
          ) : null}

          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
                Selected Focus
              </div>
              <h2 className="font-headline text-2xl font-bold tracking-[-0.04em] text-[var(--on-surface)]">
                {model.title}
              </h2>
            </div>
          </div>

          {model.summary ? (
            <p className="mb-4 text-sm leading-6 text-[rgb(246_246_252_/_0.82)]">{model.summary}</p>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5">
            {model.fields.slice(0, 8).map(field => (
              <div
                key={field.label}
                className="rounded-2xl border border-white/6 bg-black/10 px-3 py-3"
              >
                <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--on-surface-variant)]">
                  {field.label}
                </div>
                <div
                  className={field.emphasis ? 'text-sm font-bold text-[var(--on-surface)]' : 'text-sm text-[rgb(246_246_252_/_0.82)]'}
                  style={field.accent ? { color: field.accent } : undefined}
                >
                  {field.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="surface-container rounded-[28px] p-4">
          <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
            Filters
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {(['low', 'medium', 'high', 'critical'] as Severity[]).map(severity => (
              <button
                key={severity}
                onClick={() => setFilterSeverity(filterSeverity === severity ? null : severity)}
                className="min-w-[88px] rounded-2xl border px-3 py-2 text-center text-[10px] font-bold uppercase tracking-[0.16em] transition-colors"
                style={{
                  borderColor: `${severityColor(severity)}44`,
                  backgroundColor: filterSeverity === severity ? `${severityColor(severity)}20` : 'rgba(255,255,255,0.03)',
                  color: severityColor(severity),
                  boxShadow: filterSeverity === severity ? `inset 0 0 0 1px ${severityColor(severity)}55` : 'none',
                }}
              >
                {severity}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <ToggleCard
              label="Trapped only"
              active={filterTrapped}
              accent="var(--error)"
              onClick={() => setFilterTrapped(!filterTrapped)}
            />
            <ToggleCard
              label="Medical only"
              active={filterMedical}
              accent="#f59e0b"
              onClick={() => setFilterMedical(!filterMedical)}
            />
          </div>
        </section>

        <section className="surface-container rounded-[28px] p-4">
          <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--on-surface-variant)]">
            Dispatch Actions
          </div>
          <p className="mb-3 text-sm leading-6 text-[var(--on-surface-variant)]">
            Placeholder controls for the demo. They communicate operator intent without pretending the dispatch backend is finished.
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            {DISPATCH_ACTIONS.map(action => {
              const active = dispatchState.includes(action.key);
              return (
                <button
                  key={action.key}
                  onClick={() => onToggleDispatch(action.key)}
                  disabled={!isPacketSelected}
                  className={`min-h-[68px] rounded-2xl border px-4 py-3 text-left transition-all ${
                    isPacketSelected ? 'cursor-pointer' : 'cursor-not-allowed opacity-45'
                  }`}
                  style={{
                    borderColor: active ? `${action.accent}88` : 'rgba(255,255,255,0.08)',
                    backgroundColor: active ? `${action.accent}16` : 'rgba(255,255,255,0.03)',
                  }}
                >
                  <div className="mb-1 text-sm font-bold text-[var(--on-surface)]">{action.label}</div>
                  <div className="text-[11px] uppercase tracking-[0.16em]" style={{ color: active ? action.accent : 'var(--on-surface-variant)' }}>
                    {active ? 'queued for demo' : 'placeholder'}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        </div>
      </div>
    </aside>
  );
}

function ToggleCard({
  label,
  active,
  accent,
  onClick,
}: {
  label: string;
  active: boolean;
  accent: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="min-h-[48px] rounded-2xl border px-4 py-3 text-left transition-colors"
      style={{
        borderColor: active ? `color-mix(in srgb, ${accent} 45%, rgba(255,255,255,0.08))` : 'rgba(255,255,255,0.08)',
        backgroundColor: active ? `color-mix(in srgb, ${accent} 12%, rgba(255,255,255,0.03))` : 'rgba(255,255,255,0.03)',
        color: active ? accent : 'var(--on-surface-variant)',
        boxShadow: active ? `inset 0 0 0 1px color-mix(in srgb, ${accent} 28%, transparent)` : 'none',
      }}
    >
      <div className="text-xs font-bold uppercase tracking-[0.16em]">{label}</div>
    </button>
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
  const [dispatchByPacket, setDispatchByPacket] = useState<Record<string, DispatchActionKey[]>>({});
  const [mapContext, setMapContext] = useState<MapContext | null>(null);

  const loadProfileForPacket = useCallback(async (packet: EmergencyPacket | null) => {
    if (!packet || packet.status !== 'DANGER') {
      setSelectedProfile(null);
      return;
    }

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('device_id', packet.user_id)
      .maybeSingle();

    setSelectedProfile(data ?? null);
  }, []);

  useEffect(() => {
    supabase
      .from('emergency_packets')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(STREAM_LIMIT)
      .then(({ data }) => {
        if (!data) return;

        setPackets(data);
        const initialSelection = data.find(packet => packet.status === 'DANGER') ?? data[0] ?? null;
        setSelected(initialSelection);
        void loadProfileForPacket(initialSelection);
      });

    const channel = supabase
      .channel('admin:emergency_packets')
      .on(
        'postgres_changes' as const,
        { event: '*', schema: 'public', table: 'emergency_packets' },
        payload => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as EmergencyPacket;
            setPackets(prev => [incoming, ...prev.filter(packet => packet.id !== incoming.id)].slice(0, STREAM_LIMIT));
            if (incoming.status === 'DANGER') {
              setFocusedHazard(null);
              setMapContext(null);
              setSelected(incoming);
              void loadProfileForPacket(incoming);
            }
          } else if (payload.eventType === 'UPDATE') {
            const incoming = payload.new as EmergencyPacket;
            setPackets(prev => prev.map(packet => (packet.id === incoming.id ? incoming : packet)));
            setSelected(prev => {
              if (prev?.id !== incoming.id) return prev;
              void loadProfileForPacket(incoming);
              return incoming;
            });
          } else if (payload.eventType === 'DELETE') {
            const id = (payload.old as { id: string }).id;
            setPackets(prev => prev.filter(packet => packet.id !== id));
            setSelected(prev => {
              if (prev?.id !== id) return prev;
              setSelectedProfile(null);
              return null;
            });
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadProfileForPacket]);

  async function handleSelect(packet: EmergencyPacket) {
    setFocusedHazard(null);
    const toggled = activeSelected?.id === packet.id ? null : packet;
    setMapContext(null);
    setSelected(toggled);
    await loadProfileForPacket(toggled);
  }

  const filteredPackets = useMemo(() => {
    return packets.filter(packet => {
      if (filterSeverity && packet.severity !== filterSeverity) return false;
      if (filterTrapped && packet.is_trapped !== true) return false;
      if (filterMedical && packet.needs_medical !== true) return false;
      return true;
    });
  }, [packets, filterSeverity, filterTrapped, filterMedical]);

  const activeSelected =
    selected && filteredPackets.some(packet => packet.id === selected.id)
      ? selected
      : null;

  const stats = useMemo(() => {
    const danger = packets.filter(packet => packet.status === 'DANGER').length;
    const safe = packets.filter(packet => packet.status === 'SAFE').length;
    const gps = packets.filter(packet => packet.lat != null && packet.lng != null).length;
    const medical = packets.filter(packet => packet.needs_medical).length;
    const trapped = packets.filter(packet => packet.is_trapped).length;

    return {
      total: packets.length,
      danger,
      safe,
      gps,
      medical,
      trapped,
    };
  }, [packets]);

  const detailModel = useMemo(() => {
    if (focusedHazard) return focusedHazard;
    if (activeSelected) return buildPacketDetailModel(activeSelected, selectedProfile ?? undefined);
    return buildOverviewModel(stats);
  }, [focusedHazard, activeSelected, selectedProfile, stats]);

  const selectedDispatch = activeSelected ? dispatchByPacket[activeSelected.id] ?? [] : [];

  const toggleDispatch = useCallback((action: DispatchActionKey) => {
    if (!activeSelected) return;
    setDispatchByPacket(prev => {
      const existing = prev[activeSelected.id] ?? [];
      const next = existing.includes(action)
        ? existing.filter(item => item !== action)
        : [...existing, action];
      return { ...prev, [activeSelected.id]: next };
    });
  }, [activeSelected]);

  return (
    <div className="surface-base h-screen overflow-hidden text-[var(--on-surface)]">
      <header className="flex h-16 items-center justify-between border-b border-white/6 bg-[#07090d]/90 px-6 backdrop-blur-xl">
        <div className="font-headline text-xl font-bold tracking-[-0.03em] text-white">MACATHON</div>
      </header>

      <div className="flex h-[calc(100vh-4rem)] min-h-0">
        <LiveStream
          packets={filteredPackets}
          selected={activeSelected}
          onSelect={handleSelect}
          dispatchByPacket={dispatchByPacket}
          stats={{
            total: stats.total,
            danger: stats.danger,
            medical: stats.medical,
            trapped: stats.trapped,
          }}
        />

        <main className="relative min-w-0 flex-1">
          <div className="absolute inset-0">
            <div className="map-stage-gradient pointer-events-none absolute inset-0 z-10" />
            <DashboardMap
              packets={filteredPackets}
              selected={activeSelected}
              onSelect={handleSelect}
              onHazardFocus={setFocusedHazard}
              onContextChange={setMapContext}
            />
          </div>

          {typeof mapContext?.count === 'number' ? (
            <div className="pointer-events-none absolute left-4 top-20 z-20">
              <div
                className="glass-panel rounded-3xl border px-4 py-4 shadow-[0_16px_30px_rgba(2,6,23,0.38)]"
                style={{ borderColor: `${mapContext.accent}44` }}
              >
                <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: mapContext.accent }}>
                  Hazard Correlation
                </div>
                <div className="mb-1 flex items-end gap-2">
                  <span className="font-headline text-3xl font-bold text-[var(--on-surface)]">
                    {mapContext.count}
                  </span>
                  <span className="pb-1 text-xs font-bold uppercase tracking-[0.16em] text-[var(--on-surface-variant)]">
                    {mapContext.countLabel ?? 'signals'}
                  </span>
                </div>
                <div className="max-w-[240px] text-sm leading-6 text-[rgb(246_246_252_/_0.82)]">
                  {mapContext.title}
                </div>
              </div>
            </div>
          ) : null}
        </main>

        <CommandPanel
          model={detailModel}
          selected={activeSelected}
          focusedHazard={focusedHazard}
          mapContext={mapContext}
          filterSeverity={filterSeverity}
          setFilterSeverity={setFilterSeverity}
          filterTrapped={filterTrapped}
          setFilterTrapped={setFilterTrapped}
          filterMedical={filterMedical}
          setFilterMedical={setFilterMedical}
          dispatchState={selectedDispatch}
          onToggleDispatch={toggleDispatch}
        />
      </div>
    </div>
  );
}
