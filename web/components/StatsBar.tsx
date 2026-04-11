'use client';

import { EmergencyPacket } from '@/lib/types';

interface Props {
  packets: EmergencyPacket[];
}

export default function StatsBar({ packets }: Props) {
  const danger = packets.filter(p => p.status === 'DANGER').length;
  const safe = packets.filter(p => p.status === 'SAFE').length;
  const unknown = packets.filter(p => p.status === 'UNKNOWN').length;
  const withGps = packets.filter(p => p.lat != null).length;

  return (
    <header className="flex items-center justify-between px-6 py-3 bg-slate-900 border-b border-slate-700/50 z-10">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-slate-100 font-bold text-base">MACATHON Command</span>
        </div>
        <span className="text-slate-600 text-sm">Emergency Dashboard</span>
      </div>

      <div className="flex items-center gap-6">
        <Stat label="Total" value={packets.length} color="text-slate-300" />
        <Stat label="Danger" value={danger} color="text-red-400" />
        <Stat label="Safe" value={safe} color="text-green-400" />
        <Stat label="Unknown" value={unknown} color="text-slate-400" />
        <Stat label="GPS" value={withGps} color="text-blue-400" />
      </div>
    </header>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="text-center">
      <p className={`text-lg font-black ${color}`}>{value}</p>
      <p className="text-slate-500 text-xs">{label}</p>
    </div>
  );
}
