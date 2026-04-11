'use client';

import { EmergencyPacket, statusColor, timeSince } from '@/lib/types';

interface Props {
  packet: EmergencyPacket;
  onClose: () => void;
}

export default function AlertDetail({ packet, onClose }: Props) {
  const color = statusColor(packet.status);

  return (
    <div className="absolute bottom-6 left-6 w-80 bg-slate-800 rounded-2xl shadow-2xl border border-slate-700/50 overflow-hidden z-10">
      {/* Status bar */}
      <div className="h-1 w-full" style={{ backgroundColor: color }} />

      <div className="p-5">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white font-black text-lg flex-shrink-0"
              style={{ backgroundColor: color }}
            >
              {packet.status === 'DANGER' ? '!' : packet.status === 'SAFE' ? '✓' : '?'}
            </div>
            <div>
              <p className="text-slate-100 font-bold text-base leading-tight">
                {packet.display_name ?? packet.user_id.slice(0, 8)}
              </p>
              <p className="text-xs font-bold mt-0.5" style={{ color }}>
                {packet.status}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-300 text-xl leading-none ml-2 transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <Stat label="TIER" value={packet.connectivity_tier ?? '—'} />
          <Stat label="ATTEMPTS" value={String(packet.delivery_attempts)} />
          <Stat label="DELIVERED" value={timeSince(packet.delivered_at)} />
          <Stat
            label="COORDS"
            value={
              packet.lat != null
                ? `${packet.lat.toFixed(4)}, ${packet.lng!.toFixed(4)}`
                : 'No GPS'
            }
          />
        </div>

        {packet.note && (
          <p className="text-slate-400 text-sm italic border-t border-slate-700 pt-3 mb-3">
            &ldquo;{packet.note}&rdquo;
          </p>
        )}

        {packet.relayed_by && (
          <p className="text-xs text-slate-500">
            Relayed by: <span className="text-slate-400">{packet.relayed_by.slice(0, 8)}</span>
          </p>
        )}

        <p className="text-xs text-slate-600 mt-2">
          Received {timeSince(packet.created_at)}
        </p>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-slate-500 text-xs font-bold tracking-wider">{label}</p>
      <p className="text-slate-200 text-sm mt-0.5">{value}</p>
    </div>
  );
}
