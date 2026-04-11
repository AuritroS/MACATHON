export type HazardKind =
  | "earthquake"
  | "tsunami"
  | "flood"
  | "storm"
  | "wildfire"
  | "volcano"
  | "drought"
  | "unknown";

export interface DetailField {
  label: string;
  value: string;
  accent?: string;
  emphasis?: boolean;
}

export interface SelectionDetailModel {
  sourceLabel: string;
  sourceDetail?: string;
  title: string;
  titleAccent?: string;
  hazardLabel: string;
  hazardAccent: string;
  summary?: string;
  fields: DetailField[];
  link?: { label: string; href: string };
}

export function timeSince(dateStr: string | null): string {
  if (!dateStr) return "—";
  const diff = Date.now() - new Date(dateStr).getTime();
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function statusColor(status: string): string {
  if (status === "DANGER") return "#dc2626";
  if (status === "SAFE") return "#16a34a";
  return "#6b7280";
}

export function getHazardColor(kind: HazardKind): string {
  switch (kind) {
    case "earthquake":
      return "#f59e0b";
    case "tsunami":
      return "#06b6d4";
    case "flood":
      return "#3b82f6";
    case "storm":
      return "#f97316";
    case "wildfire":
      return "#ef4444";
    case "volcano":
      return "#d946ef";
    case "drought":
      return "#ca8a04";
    default:
      return "#94a3b8";
  }
}

export function getEqColor(mag: number): string {
  if (mag >= 6) return "#ef4444";
  if (mag >= 4) return "#f59e0b";
  return "#facc15";
}

export function getGdacsSeverityRadius(alertLevel?: string): number {
  if (alertLevel === "Red") return 10;
  if (alertLevel === "Orange") return 8;
  if (alertLevel === "Green") return 6;
  return 5;
}

export function getHazardKindFromGdacsEventType(eventType?: string): HazardKind {
  switch (eventType) {
    case "EQ":
      return "earthquake";
    case "TS":
      return "tsunami";
    case "FL":
      return "flood";
    case "TC":
      return "storm";
    case "WF":
      return "wildfire";
    case "VO":
      return "volcano";
    case "DR":
      return "drought";
    default:
      return "unknown";
  }
}

export function getHazardKindFromEonetCategory(categoryId?: string): HazardKind {
  switch (categoryId) {
    case "severeStorms":
      return "storm";
    case "volcanoes":
      return "volcano";
    case "seaLakeIce":
      return "flood";
    case "floods":
      return "flood";
    case "drought":
      return "drought";
    default:
      return "unknown";
  }
}

export function buildPacketDetailModel(input: {
  user_id: string;
  display_name: string | null;
  status: "SAFE" | "DANGER" | "UNKNOWN";
  connectivity_tier: string | null;
  delivery_attempts: number;
  delivered_at: string | null;
  lat: number | null;
  lng: number | null;
  note: string | null;
  relayed_by: string | null;
}): SelectionDetailModel {
  const accent = statusColor(input.status);
  const identity = input.display_name ?? input.user_id.slice(0, 8);

  return {
    sourceLabel: "Emergency Packet",
    sourceDetail: "Mesh report",
    title: identity,
    titleAccent: accent,
    hazardLabel: input.status,
    hazardAccent: accent,
    summary: input.note ?? "Live packet received from the emergency reporting mesh.",
    fields: [
      { label: "Status", value: input.status, accent, emphasis: true },
      { label: "Tier", value: input.connectivity_tier ?? "Unknown", emphasis: true },
      { label: "Attempts", value: String(input.delivery_attempts) },
      { label: "Delivered", value: timeSince(input.delivered_at) },
      {
        label: "Coordinates",
        value:
          input.lat != null && input.lng != null
            ? `${input.lat.toFixed(4)}, ${input.lng.toFixed(4)}`
            : "No GPS fix",
      },
      { label: "Relayed By", value: input.relayed_by ? input.relayed_by.slice(0, 8) : "Direct" },
    ],
  };
}

export function buildEarthquakeDetailModel(input: {
  mag: number;
  place: string;
  depth: number;
  time: number;
}): SelectionDetailModel {
  const date = new Date(input.time);
  const radiusKm = Math.pow(10, 0.5 * input.mag);
  const accent = getEqColor(input.mag);

  return {
    sourceLabel: "USGS",
    sourceDetail: "Earthquake feed",
    title: input.place,
    titleAccent: accent,
    hazardLabel: `M${input.mag.toFixed(1)} Earthquake`,
    hazardAccent: accent,
    fields: [
      { label: "Severity", value: `Magnitude ${input.mag.toFixed(1)}`, accent, emphasis: true },
      { label: "Location", value: input.place, emphasis: true },
      { label: "Depth", value: `${input.depth.toFixed(1)} km` },
      { label: "Time", value: date.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) },
      { label: "Geometry", value: "Point + estimated impact radius" },
      { label: "Impact Radius", value: `~${Math.round(radiusKm).toLocaleString()} km` },
    ],
  };
}

export function buildGdacsDetailModel(input: {
  alertlevel?: string;
  country?: string;
  eventtype?: string;
  fromdate?: string;
  name?: string;
  severitydata?: { severitytext?: string };
  source?: string;
  todate?: string;
  url?: { report?: string };
}): SelectionDetailModel {
  const hazardKind = getHazardKindFromGdacsEventType(input.eventtype);
  const accent = getHazardColor(hazardKind);
  const timeLabel = input.fromdate || input.todate
    ? `${input.fromdate ? new Date(input.fromdate).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Unknown"}${input.todate ? ` -> ${new Date(input.todate).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}` : ""}`
    : "Unknown";

  return {
    sourceLabel: "GDACS",
    sourceDetail: "Global disaster alert",
    title: input.name ?? "Unnamed disaster event",
    hazardLabel: input.eventtype ? `${input.eventtype} Hazard` : "Global Disaster",
    hazardAccent: accent,
    summary: input.severitydata?.severitytext,
    fields: [
      { label: "Severity", value: input.alertlevel ? `Alert ${input.alertlevel}` : "Unknown" },
      { label: "Location", value: input.country ?? "Unknown", emphasis: true },
      { label: "Source", value: input.source ?? "Unknown" },
      { label: "Time", value: timeLabel },
      { label: "Geometry", value: "Centroid + optional event boundary" },
      { label: "Detail", value: input.severitydata?.severitytext ?? "Unknown" },
    ],
    link: input.url?.report ? { label: "View GDACS report", href: input.url.report } : undefined,
  };
}

export function buildFireDetailModel(input: {
  acq_date: string;
  acq_time: string;
  brightness: number;
  confidence: number;
  daynight?: string;
  frp: number;
  satellite?: string;
}): SelectionDetailModel {
  const formattedTime = input.acq_time
    ? `${input.acq_time.padStart(4, "0").slice(0, 2)}:${input.acq_time.padStart(4, "0").slice(2)} UTC`
    : "Unknown";
  const accent = getHazardColor("wildfire");

  return {
    sourceLabel: "NASA FIRMS",
    sourceDetail: "Active fire detection",
    title: "Wildfire Hotspot",
    hazardLabel: "Wildfire",
    hazardAccent: accent,
    summary: "Satellite hotspot detection, not perimeter geometry",
    fields: [
      { label: "Confidence", value: `${Math.round(input.confidence)}%`, accent, emphasis: true },
      { label: "Satellite", value: input.satellite ?? "Unknown", emphasis: true },
      { label: "FRP", value: input.frp.toFixed(1) },
      { label: "Brightness", value: `${input.brightness.toFixed(1)} K` },
      { label: "Day / Night", value: input.daynight === "N" ? "Night" : "Day" },
      { label: "Time", value: `${input.acq_date || "Unknown"} · ${formattedTime}` },
    ],
  };
}

export function buildEonetDetailModel(input: {
  categoryLabel?: string;
  description?: string | null;
  geometryDate?: string;
  hazardKind: HazardKind;
  sourceLabel?: string;
  title?: string;
}): SelectionDetailModel {
  const accent = getHazardColor(input.hazardKind);

  return {
    sourceLabel: "NASA EONET",
    sourceDetail: "Natural events",
    title: input.title ?? "Unnamed event",
    hazardLabel: input.categoryLabel ?? "Natural Event",
    hazardAccent: accent,
    summary: input.description ?? undefined,
    fields: [
      { label: "Category", value: input.categoryLabel ?? "Natural Event", accent, emphasis: true },
      { label: "Source", value: input.sourceLabel ?? "NASA EONET" },
      { label: "Time", value: input.geometryDate ? new Date(input.geometryDate).toLocaleString() : "Unknown" },
      { label: "Geometry", value: "Point or event area from source feed" },
    ],
  };
}
