'use client';

import { EmergencyPacket, statusColor, timeSince } from '@/lib/types';

interface Props {
  packets: EmergencyPacket[];
  selected: EmergencyPacket | null;
  filter: 'ALL' | 'DANGER' | 'SAFE' | 'UNKNOWN';
  onFilterChange: (f: 'ALL' | 'DANGER' | 'SAFE' | 'UNKNOWN') => void;
  onSelect: (p: EmergencyPacket) => void;
}

const FILTERS = ['ALL', 'DANGER', 'SAFE', 'UNKNOWN'] as const;

export default function AlertFeed({ packets, selected, filter, onFilterChange, onSelect }: Props) {
  const filtered = filter === 'ALL' ? packets : packets.filter(p => p.status === filter);

  return (
    <div className="flex flex-col h-full bg-slate-900 border-l border-slate-700/50">
      {/* Filter tabs */}
      <div className="flex gap-1 p-3 border-b border-slate-700/50">
        {FILTERS.map(f => (
          <button
            key={f}
            onClick={() => onFilterChange(f)}
            className={`flex-1 py-1.5 rounded text-xs font-bold transition-colors ${
              filter === f
                ? f === 'DANGER'
                  ? 'bg-red-600 text-white'
                  : f === 'SAFE'
                  ? 'bg-green-700 text-white'
                  : f === 'UNKNOWN'
                  ? 'bg-slate-500 text-white'
                  : 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            {f === 'ALL' ? `All (${packets.length})` : f}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="text-slate-500 text-sm text-center mt-12">No alerts</p>
        ) : (
          filtered.map(packet => {
            const color = statusColor(packet.status);
            const isSelected = selected?.id === packet.id;

            return (
              <button
                key={packet.id}
                onClick={() => onSelect(packet)}
                className={`w-full text-left px-4 py-3 border-b border-slate-800 transition-colors ${
                  isSelected ? 'bg-slate-700' : 'hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-slate-100 text-sm font-semibold truncate">
                      {packet.display_name ?? packet.user_id.slice(0, 8)}
                    </span>
                  </div>
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded ml-2 flex-shrink-0"
                    style={{ backgroundColor: color + '33', color }}
                  >
                    {packet.status}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500 ml-4">
                  <span>{timeSince(packet.delivered_at ?? packet.created_at)}</span>
                  {packet.lat != null && (
                    <span className="text-slate-600">
                      {packet.lat.toFixed(3)}, {packet.lng!.toFixed(3)}
                    </span>
                  )}
                  {packet.connectivity_tier && (
                    <span className="text-slate-600">{packet.connectivity_tier}</span>
                  )}
                </div>

                {packet.note && (
                  <p className="text-xs text-slate-400 italic mt-1 ml-4 truncate">
                    {packet.note}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
