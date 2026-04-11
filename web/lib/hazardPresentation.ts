import { EmergencyPacket, Profile, statusColor, severityColor, timeSince } from '@/lib/types';

export type HazardKind =
  | 'earthquake'
  | 'tsunami'
  | 'flood'
  | 'storm'
  | 'wildfire'
  | 'volcano'
  | 'drought'
  | 'unknown';

export interface PopupField {
  label: string;
  value: string;
  accent?: string;
  emphasis?: boolean;
}

export interface HazardPopupModel {
  sourceLabel: string;
  sourceDetail?: string;
  title: string;
  titleAccent?: string;
  hazardLabel: string;
  hazardAccent: string;
  summary?: string;
  fields: PopupField[];
  link?: { label: string; href: string };
}

export function buildPacketDetailModel(packet: EmergencyPacket, profile?: Profile): HazardPopupModel {
  const accent = statusColor(packet.status);
  const identity = packet.display_name ?? packet.user_id.slice(0, 8);

  const triageFields: PopupField[] = [];
  if (packet.severity != null) {
    triageFields.push({ label: 'Severity', value: packet.severity.toUpperCase(), accent: severityColor(packet.severity), emphasis: true });
  }
  if (packet.is_trapped != null) {
    triageFields.push({ label: 'Trapped', value: packet.is_trapped ? 'YES' : 'NO', accent: packet.is_trapped ? statusColors.DANGER : statusColors.SAFE });
  }
  if (packet.needs_medical != null) {
    triageFields.push({ label: 'Needs Medical', value: packet.needs_medical ? 'YES' : 'NO', accent: packet.needs_medical ? eqColors.medium : statusColors.SAFE });
  }
  if (packet.can_move != null) {
    triageFields.push({ label: 'Can Move', value: packet.can_move ? 'YES' : 'NO' });
  }
  if (packet.people_count != null) {
    triageFields.push({ label: 'People', value: String(packet.people_count) });
  }
  if (profile?.blood_type != null) {
    triageFields.push({ label: 'Blood Type', value: profile.blood_type, emphasis: true });
  }
  if (profile?.medical_notes != null) {
    triageFields.push({ label: 'Medical Notes', value: profile.medical_notes });
  }

  return {
    sourceLabel: 'Emergency Packet',
    sourceDetail: 'Mesh report',
    title: identity,
    titleAccent: accent,
    hazardLabel: packet.status,
    hazardAccent: accent,
    summary: packet.note ?? 'Live packet received from the emergency reporting mesh.',
    fields: [
      { label: 'Status', value: packet.status, accent, emphasis: true },
      { label: 'Tier', value: packet.connectivity_tier ?? 'Unknown', emphasis: true },
      { label: 'Attempts', value: String(packet.delivery_attempts) },
      { label: 'Delivered', value: timeSince(packet.delivered_at) },
      {
        label: 'Coordinates',
        value:
          packet.lat != null && packet.lng != null
            ? `${packet.lat.toFixed(4)}, ${packet.lng.toFixed(4)}`
            : 'No GPS fix',
      },
      { label: 'Relayed By', value: packet.relayed_by ? packet.relayed_by.slice(0, 8) : 'Direct' },
      ...triageFields,
    ],
  };
}

import { hazardColors, eqColors, statusColors } from './tokens';

export function getHazardColor(kind: HazardKind): string {
  return hazardColors[kind] ?? hazardColors.unknown;
}

export function getEqColor(mag: number): string {
  if (mag >= 6) return eqColors.high;
  if (mag >= 4) return eqColors.medium;
  return eqColors.low;
}

export function getGdacsSeverityRadius(alertLevel?: string): number {
  if (alertLevel === 'Red') return 10;
  if (alertLevel === 'Orange') return 8;
  if (alertLevel === 'Green') return 6;
  return 5;
}

export function getHazardKindFromGdacsEventType(eventType?: string): HazardKind {
  switch (eventType) {
    case 'EQ':
      return 'earthquake';
    case 'TS':
      return 'tsunami';
    case 'FL':
      return 'flood';
    case 'TC':
      return 'storm';
    case 'WF':
      return 'wildfire';
    case 'VO':
      return 'volcano';
    case 'DR':
      return 'drought';
    default:
      return 'unknown';
  }
}

export function getHazardKindFromEonetCategory(categoryId?: string): HazardKind {
  switch (categoryId) {
    case 'severeStorms':
      return 'storm';
    case 'volcanoes':
      return 'volcano';
    case 'seaLakeIce':
      return 'flood';
    case 'floods':
      return 'flood';
    case 'drought':
      return 'drought';
    default:
      return 'unknown';
  }
}

export function popupCardStyle(minWidth: number): React.CSSProperties {
  return {
    fontFamily: 'system-ui, sans-serif',
    minWidth,
    padding: '10px 12px',
    background:
      'linear-gradient(180deg, rgba(255,255,255,0.78) 0%, rgba(248,250,252,0.72) 100%)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
    borderRadius: 14,
    border: '1px solid rgba(148,163,184,0.28)',
    boxShadow: '0 10px 28px rgba(15,23,42,0.16)',
  };
}

export function popupLabelStyle(): React.CSSProperties {
  return {
    fontSize: 10,
    color: '#64748b',
    fontWeight: 700,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 3,
  };
}

export function popupValueStyle(emphasis = false): React.CSSProperties {
  return {
    fontSize: emphasis ? 13 : 12,
    color: '#0f172a',
    fontWeight: emphasis ? 700 : 600,
    lineHeight: 1.4,
  };
}

export function buildEarthquakePopupModel(input: {
  mag: number;
  place: string;
  depth: number;
  time: number;
}): HazardPopupModel {
  const date = new Date(input.time);
  const radiusKm = Math.pow(10, 0.5 * input.mag);
  const accent = getEqColor(input.mag);

  return {
    sourceLabel: 'USGS',
    sourceDetail: 'Earthquake Feed',
    title: input.place,
    titleAccent: accent,
    hazardLabel: `M${input.mag.toFixed(1)} Earthquake`,
    hazardAccent: accent,
    fields: [
      { label: 'Severity', value: `Magnitude ${input.mag.toFixed(1)}`, accent, emphasis: true },
      { label: 'Location', value: input.place, emphasis: true },
      { label: 'Depth', value: `${input.depth.toFixed(1)} km` },
      { label: 'Time', value: date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) },
      { label: 'Geometry', value: 'Point + estimated impact radius' },
      { label: 'Impact Radius', value: `~${Math.round(radiusKm).toLocaleString()} km` },
    ],
  };
}

export function buildGdacsPopupModel(input: {
  alertlevel?: string;
  country?: string;
  eventtype?: string;
  fromdate?: string;
  name?: string;
  severitydata?: { severitytext?: string };
  source?: string;
  todate?: string;
  url?: { report?: string };
}): HazardPopupModel {
  const hazardKind = getHazardKindFromGdacsEventType(input.eventtype);
  const accent = getHazardColor(hazardKind);
  const timeLabel = input.fromdate || input.todate
    ? `${input.fromdate ? new Date(input.fromdate).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Unknown'}${input.todate ? ` -> ${new Date(input.todate).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}`
    : 'Unknown';

  return {
    sourceLabel: 'GDACS',
    sourceDetail: 'Global Disaster Alert',
    title: input.name ?? 'Unnamed disaster event',
    hazardLabel: input.eventtype ? `${input.eventtype} Hazard` : 'Global Disaster',
    hazardAccent: accent,
    summary: input.severitydata?.severitytext,
    fields: [
      { label: 'Severity', value: input.alertlevel ? `Alert ${input.alertlevel}` : 'Unknown' },
      { label: 'Location', value: input.country ?? 'Unknown', emphasis: true },
      { label: 'Source', value: input.source ?? 'Unknown' },
      { label: 'Time', value: timeLabel },
      { label: 'Geometry', value: 'Centroid + optional event boundary' },
      { label: 'Detail', value: input.severitydata?.severitytext ?? 'Unknown' },
    ],
    link: input.url?.report ? { label: 'View GDACS report', href: input.url.report } : undefined,
  };
}

export function buildFirePopupModel(input: {
  acq_date: string;
  acq_time: string;
  brightness: number;
  confidence: number;
  daynight?: string;
  frp: number;
  satellite?: string;
}): HazardPopupModel {
  const formattedTime = input.acq_time
    ? `${input.acq_time.padStart(4, '0').slice(0, 2)}:${input.acq_time.padStart(4, '0').slice(2)} UTC`
    : 'Unknown';
  const accent = getHazardColor('wildfire');

  return {
    sourceLabel: 'NASA FIRMS',
    sourceDetail: 'Active Fire Detection',
    title: 'Wildfire Hotspot',
    hazardLabel: 'Wildfire',
    hazardAccent: accent,
    summary: 'Satellite hotspot detection, not perimeter geometry',
    fields: [
      { label: 'Confidence', value: `${Math.round(input.confidence)}%`, accent, emphasis: true },
      { label: 'Satellite', value: input.satellite ?? 'Unknown', emphasis: true },
      { label: 'FRP', value: input.frp.toFixed(1) },
      { label: 'Brightness', value: `${input.brightness.toFixed(1)} K` },
      { label: 'Day / Night', value: input.daynight === 'N' ? 'Night' : 'Day' },
      { label: 'Time', value: `${input.acq_date || 'Unknown'} · ${formattedTime}` },
    ],
  };
}

export function buildEonetPopupModel(input: {
  categoryLabel?: string;
  description?: string | null;
  geometryDate?: string;
  hazardKind: HazardKind;
  sourceLabel?: string;
  title?: string;
}): HazardPopupModel {
  const accent = getHazardColor(input.hazardKind);

  return {
    sourceLabel: 'NASA EONET',
    sourceDetail: 'Natural Events',
    title: input.title ?? 'Unnamed event',
    hazardLabel: input.categoryLabel ?? 'Natural Event',
    hazardAccent: accent,
    summary: input.description ?? undefined,
    fields: [
      { label: 'Category', value: input.categoryLabel ?? 'Natural Event', accent, emphasis: true },
      { label: 'Source', value: input.sourceLabel ?? 'NASA EONET' },
      { label: 'Time', value: input.geometryDate ? new Date(input.geometryDate).toLocaleString() : 'Unknown' },
      { label: 'Geometry', value: 'Point or event area from source feed' },
    ],
  };
}
