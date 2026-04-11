"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import Map, {
  Marker,
  NavigationControl,
  MapRef,
  Source,
  Layer,
} from "react-map-gl/mapbox";
import type * as GeoJSON from "geojson";
import { EmergencyPacket, statusColor, severityColor } from "@/lib/types";
import {
  type HazardKind,
  type HazardPopupModel,
  buildEarthquakePopupModel,
  buildEonetPopupModel,
  buildFirePopupModel,
  buildGdacsPopupModel,
  getHazardColor,
  getGdacsSeverityRadius,
  getHazardKindFromEonetCategory,
  getHazardKindFromGdacsEventType,
} from "@/lib/hazardPresentation";
import { eqColors } from "@/lib/tokens";

const BUSHEHR_COORDS: [number, number] = [50.8385, 28.9184];
const BEHBAHAN_COORDS: [number, number] = [50.2417, 30.5959];
const DEFAULT_VIEW = {
  longitude: (BUSHEHR_COORDS[0] + BEHBAHAN_COORDS[0]) / 2,
  latitude: (BUSHEHR_COORDS[1] + BEHBAHAN_COORDS[1]) / 2,
  zoom: 7.1,
};

const USGS_URL =
  "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=now-24hours&minmagnitude=2.5";
const GDACS_URL =
  "https://www.gdacs.org/gdacsapi/api/Events/geteventlist/EVENTS4APP";
const FIRMS_SOURCE = "MODIS_NRT";
const EONET_URL =
  "https://eonet.gsfc.nasa.gov/api/v3/events/geojson?status=open&limit=200";
const MIN_ZOOM_EQ_RADII = 1.5;
const MIN_ZOOM_GDACS = 1.5;
const MIN_ZOOM_EONET_AREAS = 2;
const MIN_ZOOM_EONET_POINTS = 2.5;
const MIN_ZOOM_FIRMS = 3;
const MAX_GDACS_EVENTS = 80;
const MAX_EONET_EVENTS = 120;

interface EqProperties {
  mag: number;
  place: string;
  time: number;
  depth: number;
}

interface GdacsProperties {
  eventtype?: string;
  eventid?: number;
  episodeid?: number;
  name?: string;
  description?: string;
  country?: string;
  source?: string;
  alertlevel?: string;
  fromdate?: string;
  todate?: string;
  url?: {
    geometry?: string;
    report?: string;
    details?: string;
  };
  severitydata?: {
    severity?: number;
    severitytext?: string;
    severityunit?: string;
  };
  hazardKind?: HazardKind;
}

interface FireProperties {
  latitude: number;
  longitude: number;
  brightness: number;
  confidence: number;
  frp: number;
  acq_date: string;
  acq_time: string;
  satellite?: string;
  daynight?: string;
  hazardKind: "wildfire";
}

interface EonetCategory {
  id?: string;
  title?: string;
}

interface EonetSource {
  id?: string;
  url?: string;
}

interface EonetProperties {
  id?: string;
  title?: string;
  description?: string | null;
  link?: string;
  closed?: string | null;
  categories?: EonetCategory[];
  sources?: EonetSource[];
  geometryDate?: string;
  hazardKind: HazardKind;
  categoryLabel?: string;
  sourceLabel?: string;
}

interface Props {
  packets: EmergencyPacket[];
  selected: EmergencyPacket | null;
  onSelect: (p: EmergencyPacket) => void;
  onHazardFocus?: (model: HazardPopupModel | null) => void;
  onContextChange?: (context: MapContext | null) => void;
  locationFilter?: {
    lat: number;
    lng: number;
    label: string;
    radiusKm: number;
  } | null;
}

export interface MapContext {
  mode: "hazard";
  title: string;
  detail: string;
  accent: string;
  count?: number;
  countLabel?: string;
}

/**
 * Generates a geodesic circle polygon approximation.
 * radiusKm is the real-world radius; the resulting GeoJSON Polygon
 * will scale correctly as the user zooms the map.
 */
function makeGeodesicCircle(
  lng: number,
  lat: number,
  radiusKm: number,
  steps = 64,
): GeoJSON.Polygon {
  const R = 6371;
  const d = radiusKm / R;
  const lat1 = (lat * Math.PI) / 180;
  const lon1 = (lng * Math.PI) / 180;
  const coords: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    const bearing = (i / steps) * 2 * Math.PI;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(d) +
        Math.cos(lat1) * Math.sin(d) * Math.cos(bearing),
    );
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(d) * Math.cos(lat1),
        Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
      );
    coords.push([(lon2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }

  return { type: "Polygon", coordinates: [coords] };
}

function normalizeEonetFeature(
  feature: GeoJSON.Feature,
): GeoJSON.Feature | null {
  const geometryType = feature.geometry?.type;
  if (
    geometryType !== "Point" &&
    geometryType !== "Polygon" &&
    geometryType !== "MultiPolygon"
  ) {
    return null;
  }

  const props = feature.properties as
    | {
        categories?: EonetCategory[];
        sources?: EonetSource[];
        geometryDate?: string;
        [key: string]: unknown;
      }
    | undefined;
  const primaryCategory = props?.categories?.[0];
  const categoryId = primaryCategory?.id;

  if (categoryId === "wildfires" || categoryId === "earthquakes") {
    return null;
  }

  return {
    ...feature,
    properties: {
      ...feature.properties,
      hazardKind: getHazardKindFromEonetCategory(categoryId),
      categoryLabel: primaryCategory?.title ?? "Natural Event",
      sourceLabel: props?.sources?.[0]?.id ?? "NASA EONET",
    },
  };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
      continue;
    }

    current += char;
  }

  result.push(current);
  return result;
}

function parseFirmsCsv(csvText: string): GeoJSON.FeatureCollection {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) {
    return { type: "FeatureCollection", features: [] };
  }

  const headers = parseCsvLine(lines[0]);
  const features = lines
    .slice(1)
    .map((line) => {
      const cols = parseCsvLine(line);
      const row = Object.fromEntries(
        headers.map((header, idx) => [header, cols[idx] ?? ""]),
      );
      const latitude = Number.parseFloat(row.latitude);
      const longitude = Number.parseFloat(row.longitude);
      const brightness = Number.parseFloat(
        row.brightness ?? row.bright_ti4 ?? "0",
      );
      const confidence = Number.parseFloat(row.confidence ?? "0");
      const frp = Number.parseFloat(row.frp ?? "0");

      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return null;
      }

      const properties: FireProperties = {
        latitude,
        longitude,
        brightness: Number.isFinite(brightness) ? brightness : 0,
        confidence: Number.isFinite(confidence) ? confidence : 0,
        frp: Number.isFinite(frp) ? frp : 0,
        acq_date: row.acq_date ?? "",
        acq_time: row.acq_time ?? "",
        satellite: row.satellite,
        daynight: row.daynight,
        hazardKind: "wildfire",
      };

      return {
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [longitude, latitude],
        },
        properties,
      };
    })
    .filter(
      (feature): feature is GeoJSON.Feature<GeoJSON.Point, FireProperties> =>
        feature != null,
    )
    .sort((a, b) => {
      const frpDelta = (b.properties?.frp ?? 0) - (a.properties?.frp ?? 0);
      if (frpDelta !== 0) return frpDelta;
      return (b.properties?.confidence ?? 0) - (a.properties?.confidence ?? 0);
    })
    .slice(0, 2500);

  return { type: "FeatureCollection", features };
}

function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const haversine =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(aLat)) *
      Math.cos(toRad(bLat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function extractCenter(feature: GeoJSON.Feature): [number, number] | null {
  const geometry = feature.geometry;
  if (!geometry) return null;

  if (geometry.type === "Point") {
    const [lng, lat] = geometry.coordinates;
    return [lng, lat];
  }

  if (geometry.type === "Polygon") {
    const ring = geometry.coordinates[0];
    if (!ring || ring.length === 0) return null;
    const points = ring.slice(0, Math.min(ring.length, 128));
    const lng = points.reduce((sum, point) => sum + point[0], 0) / points.length;
    const lat = points.reduce((sum, point) => sum + point[1], 0) / points.length;
    return [lng, lat];
  }

  if (geometry.type === "MultiPolygon") {
    const points = geometry.coordinates.flatMap((polygon) => polygon[0] ?? []).slice(0, 128);
    if (points.length === 0) return null;
    const lng = points.reduce((sum, point) => sum + point[0], 0) / points.length;
    const lat = points.reduce((sum, point) => sum + point[1], 0) / points.length;
    return [lng, lat];
  }

  return null;
}

function getHazardRadiusKm(layerId: string, properties: Record<string, unknown> | undefined): number {
  if (layerId === "earthquakes-circles") {
    const magnitude = Number(properties?.mag ?? 0);
    return Math.max(80, Math.pow(10, 0.5 * magnitude));
  }
  if (layerId === "gdacs-events-circles") {
    return getGdacsSeverityRadius(String(properties?.alertlevel ?? "")) * 60;
  }
  if (layerId === "wildfire-hotspots") return 40;
  if (layerId === "eonet-events-points") return 180;
  if (layerId === "eonet-events-areas") return 260;
  return 150;
}

export default function DashboardMap({
  packets,
  selected,
  onSelect,
  onHazardFocus,
  onContextChange,
  locationFilter,
}: Props) {
  const mapRef = useRef<MapRef>(null);
  const skipNextSelectionFlyRef = useRef(true);
  const gdacsGeometryCacheRef = useRef<
    Record<string, GeoJSON.FeatureCollection | null>
  >({});

  // ── Earthquake layer ────────────────────────────────────────────────────
  const [eqVisible, setEqVisible] = useState(true);
  const [eqData, setEqData] = useState<GeoJSON.FeatureCollection | null>(null);
  const [eqRadiusData, setEqRadiusData] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [fireVisible, setFireVisible] = useState(true);
  const [fireData, setFireData] = useState<GeoJSON.FeatureCollection>({
    type: "FeatureCollection",
    features: [],
  });
  const [eonetVisible, setEonetVisible] = useState(true);
  const [eonetPointData, setEonetPointData] =
    useState<GeoJSON.FeatureCollection>({
      type: "FeatureCollection",
      features: [],
    });
  const [eonetAreaData, setEonetAreaData] = useState<GeoJSON.FeatureCollection>(
    {
      type: "FeatureCollection",
      features: [],
    },
  );

  // ── GDACS global disasters layer ────────────────────────────────────────
  const [gdacsVisible, setGdacsVisible] = useState(true);
  const [gdacsData, setGdacsData] = useState<GeoJSON.FeatureCollection>({
    type: "FeatureCollection",
    features: [],
  });
  const [gdacsGeometryData, setGdacsGeometryData] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [gdacsGeometryKey, setGdacsGeometryKey] = useState<string | null>(null);
  const [gdacsGeometryColor, setGdacsGeometryColor] = useState<string | null>(
    null,
  );
  const [legendOpen, setLegendOpen] = useState(true);
  const [mapZoom, setMapZoom] = useState(1.5);

  useEffect(() => {
    async function fetchQuakes() {
      try {
        const res = await fetch(USGS_URL);
        if (!res.ok) return;
        const json = await res.json();

        const points: GeoJSON.Feature[] = [];
        const radii: GeoJSON.Feature[] = [];

        for (const f of json.features as GeoJSON.Feature[]) {
          const coords = (f.geometry as GeoJSON.Point).coordinates;
          const mag: number = (f.properties as EqProperties).mag;
          const depth = coords[2] ?? 0;
          const props = { ...f.properties, depth };

          // Point feature — epicenter dot
          points.push({ ...f, properties: props });

          // Polygon feature — geographic affected radius
          // Formula: radius_km = 10^(0.5 * mag)
          const radiusKm = Math.pow(10, 0.5 * mag);
          radii.push({
            type: "Feature",
            geometry: makeGeodesicCircle(coords[0], coords[1], radiusKm),
            properties: props,
          });
        }

        setEqData({ type: "FeatureCollection", features: points });
        setEqRadiusData({ type: "FeatureCollection", features: radii });
      } catch {
        // Non-critical layer — swallow fetch errors silently
      }
    }

    fetchQuakes();
    const timerId = setInterval(fetchQuakes, 60_000);
    return () => clearInterval(timerId);
  }, []);

  useEffect(() => {
    async function fetchEonetEvents() {
      try {
        const res = await fetch(EONET_URL);
        if (!res.ok) return;

        const json = await res.json();
        const rawFeatures = Array.isArray(json.features)
          ? (json.features as GeoJSON.Feature[])
          : [];
        const features = rawFeatures
          .map(normalizeEonetFeature)
          .filter((feature): feature is GeoJSON.Feature => feature != null)
          .slice(0, MAX_EONET_EVENTS);

        setEonetPointData({
          type: "FeatureCollection",
          features: features.filter(
            (feature) => feature.geometry?.type === "Point",
          ),
        });
        setEonetAreaData({
          type: "FeatureCollection",
          features: features.filter((feature) => {
            const geometryType = feature.geometry?.type;
            return (
              geometryType === "Polygon" || geometryType === "MultiPolygon"
            );
          }),
        });
      } catch {
        // Non-critical layer — swallow fetch errors silently
      }
    }

    fetchEonetEvents();
    const timerId = setInterval(fetchEonetEvents, 600_000);
    return () => clearInterval(timerId);
  }, []);

  useEffect(() => {
    async function fetchFires() {
      const mapKey = process.env.NEXT_PUBLIC_FIRMS_MAP_KEY;
      if (!mapKey) {
        setFireData({ type: "FeatureCollection", features: [] });
        return;
      }

      try {
        const res = await fetch(
          `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${mapKey}/${FIRMS_SOURCE}/world/1`,
        );
        if (!res.ok) return;

        const csvText = await res.text();
        setFireData(parseFirmsCsv(csvText));
      } catch {
        // Non-critical layer — swallow fetch errors silently
      }
    }

    fetchFires();
    const timerId = setInterval(fetchFires, 600_000);
    return () => clearInterval(timerId);
  }, []);

  useEffect(() => {
    async function fetchGdacsEvents() {
      try {
        const res = await fetch(GDACS_URL);
        if (!res.ok) return;

        const json = await res.json();
        const rawFeatures = Array.isArray(json.features)
          ? (json.features as GeoJSON.Feature[])
          : [];
        const features = rawFeatures
          .filter((feature) => {
            const geometryType = feature.geometry?.type;
            const props = feature.properties as GdacsProperties | undefined;
            return (
              geometryType === "Point" &&
              props?.eventtype !== "EQ" &&
              props?.eventtype !== "WF"
            );
          })
          .slice(0, MAX_GDACS_EVENTS)
          .map((feature) => ({
            ...feature,
            properties: {
              ...feature.properties,
              hazardKind: getHazardKindFromGdacsEventType(
                (feature.properties as GdacsProperties | undefined)?.eventtype,
              ),
            },
          }));

        setGdacsData({ type: "FeatureCollection", features });
      } catch {
        // Non-critical layer — swallow fetch errors silently
      }
    }

    fetchGdacsEvents();
    const timerId = setInterval(fetchGdacsEvents, 300_000);
    return () => clearInterval(timerId);
  }, []);

  // ── Existing packet camera logic (unchanged) ────────────────────────────
  const withCoords = packets.filter((p) => p.lat != null && p.lng != null);

  const flyTo = useCallback((p: EmergencyPacket) => {
    mapRef.current?.flyTo({
      center: [p.lng!, p.lat!],
      zoom: 10,
      duration: 800,
    });
  }, []);

  useEffect(() => {
    if (skipNextSelectionFlyRef.current) {
      skipNextSelectionFlyRef.current = false;
      return;
    }
    if (selected?.lat != null) flyTo(selected);
  }, [selected, flyTo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.fitBounds(
      [
        [BUSHEHR_COORDS[0], BUSHEHR_COORDS[1]],
        [BEHBAHAN_COORDS[0], BEHBAHAN_COORDS[1]],
      ],
      { padding: 80, duration: 0 },
    );
  }, []);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <style>{`
        @keyframes pulse-critical {
          0% { transform: scale(1); box-shadow: 0 0 0 0 ${eqColors.high}77; }
          70% { transform: scale(1.05); box-shadow: 0 0 0 15px ${eqColors.high}00; }
          100% { transform: scale(1); box-shadow: 0 0 0 0 ${eqColors.high}00; }
        }
        .marker-pulse-critical {
          animation: pulse-critical 2s infinite;
        }
      `}</style>
      <Map
        ref={mapRef}
        mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
        initialViewState={DEFAULT_VIEW}
        mapStyle="mapbox://styles/mapbox/dark-v11"
        style={{ width: "100%", height: "100%" }}
        onMove={(evt) => {
          setMapZoom(evt.viewState.zoom);
        }}
        interactiveLayerIds={[
          ...(eqVisible ? ["earthquakes-circles"] : []),
          ...(gdacsVisible && mapZoom >= MIN_ZOOM_GDACS
            ? ["gdacs-events-circles"]
            : []),
          ...(fireVisible && mapZoom >= MIN_ZOOM_FIRMS
            ? ["wildfire-hotspots"]
            : []),
          ...(eonetVisible && mapZoom >= MIN_ZOOM_EONET_POINTS
            ? ["eonet-events-points"]
            : []),
          ...(eonetVisible && mapZoom >= MIN_ZOOM_EONET_AREAS
            ? ["eonet-events-areas"]
            : []),
        ]}
        onClick={(e) => {
          const feature = e.features?.[0];
          if (feature?.layer?.id === "earthquakes-circles") {
            const properties = feature.properties as EqProperties;
            const center = extractCenter(feature);
            const radiusKm = getHazardRadiusKm("earthquakes-circles", properties as unknown as Record<string, unknown>);
            const affectedPackets =
              center == null
                ? 0
                : withCoords.filter(packet => distanceKm(packet.lat!, packet.lng!, center[1], center[0]) <= radiusKm).length;
            const model = buildEarthquakePopupModel(
              properties,
            );
            onHazardFocus?.(model);
            onContextChange?.({
              mode: "hazard",
              title: `${affectedPackets} active signal${affectedPackets === 1 ? "" : "s"} in radius`,
              detail: `Earthquake impact geometry is active. Operators should compare packet clustering against the projected shake radius.`,
              accent: getHazardColor("earthquake"),
              count: affectedPackets,
              countLabel: "signals in radius",
            });
          } else if (feature?.layer?.id === "gdacs-events-circles") {
            const clickedProperties = feature.properties as GdacsProperties;
            const matchingFeature = gdacsData.features.find((candidate) => {
              const candidateProps = candidate.properties as
                | GdacsProperties
                | undefined;
              return (
                candidateProps?.eventid === clickedProperties.eventid &&
                candidateProps?.episodeid === clickedProperties.episodeid
              );
            });
            const properties =
              (matchingFeature?.properties as GdacsProperties | undefined) ??
              clickedProperties;
            const hazardColor = getHazardColor(
              getHazardKindFromGdacsEventType(properties.eventtype),
            );

            setGdacsGeometryColor(hazardColor);
            onHazardFocus?.(buildGdacsPopupModel(properties));
            const center = extractCenter(feature);
            const radiusKm = getHazardRadiusKm("gdacs-events-circles", properties as unknown as Record<string, unknown>);
            const affectedPackets =
              center == null
                ? 0
                : withCoords.filter(packet => distanceKm(packet.lat!, packet.lng!, center[1], center[0]) <= radiusKm).length;
            onContextChange?.({
              mode: "hazard",
              title: `${affectedPackets} active signal${affectedPackets === 1 ? "" : "s"} near hazard`,
              detail: `GDACS ${properties.eventtype ?? "event"} selection is active. Cross-check packet density before staging resources.`,
              accent: hazardColor,
              count: affectedPackets,
              countLabel: "signals near hazard",
            });

            const geometryKey = `${properties.eventtype ?? "unknown"}:${properties.eventid ?? "unknown"}:${properties.episodeid ?? "unknown"}`;
            const geometryUrl = properties.url?.geometry;

            if (gdacsGeometryKey === geometryKey && gdacsGeometryData) {
              return;
            }

            const cachedGeometry = gdacsGeometryCacheRef.current[geometryKey];
            if (cachedGeometry) {
              setGdacsGeometryKey(geometryKey);
              setGdacsGeometryData(cachedGeometry);
              return;
            }

            if (geometryUrl) {
              void fetch(geometryUrl)
                .then(async (res) => {
                  if (!res.ok) return null;
                  return res.json();
                })
                .then((json) => {
                  if (!json) return;

                  if (
                    json.type === "FeatureCollection" &&
                    Array.isArray(json.features)
                  ) {
                    const featureCollection = json as GeoJSON.FeatureCollection;
                    gdacsGeometryCacheRef.current[geometryKey] =
                      featureCollection;
                    setGdacsGeometryKey(geometryKey);
                    setGdacsGeometryData(featureCollection);
                    return;
                  }

                  if (json.type === "Feature") {
                    const featureCollection = {
                      type: "FeatureCollection",
                      features: [json as GeoJSON.Feature],
                    };
                    gdacsGeometryCacheRef.current[geometryKey] =
                      featureCollection;
                    setGdacsGeometryKey(geometryKey);
                    setGdacsGeometryData(featureCollection);
                  }
                })
                .catch(() => {
                  // Geometry is optional per event — ignore failures.
                });
            }
          } else {
            if (feature?.layer?.id === "wildfire-hotspots") {
              const center = extractCenter(feature);
              const radiusKm = getHazardRadiusKm("wildfire-hotspots", feature.properties as Record<string, unknown>);
              const affectedPackets =
                center == null
                  ? 0
                  : withCoords.filter(packet => distanceKm(packet.lat!, packet.lng!, center[1], center[0]) <= radiusKm).length;
              const model = buildFirePopupModel(
                feature.properties as FireProperties,
              );
              onHazardFocus?.(model);
              onContextChange?.({
                mode: "hazard",
                title: `${affectedPackets} active signal${affectedPackets === 1 ? "" : "s"} near hotspot`,
                detail: "Wildfire hotspots are directional and fast-moving. Prioritize packets with trapped or medical flags downwind of the fire line.",
                accent: getHazardColor("wildfire"),
                count: affectedPackets,
                countLabel: "signals near hotspot",
              });
              return;
            }

            if (
              feature?.layer?.id === "eonet-events-points" ||
              feature?.layer?.id === "eonet-events-areas"
            ) {
              const properties = feature.properties as EonetProperties;
              const center = extractCenter(feature);
              const radiusKm = getHazardRadiusKm(feature.layer.id, properties as unknown as Record<string, unknown>);
              const affectedPackets =
                center == null
                  ? 0
                  : withCoords.filter(packet => distanceKm(packet.lat!, packet.lng!, center[1], center[0]) <= radiusKm).length;
              const model = buildEonetPopupModel(
                properties,
              );
              onHazardFocus?.(model);
              onContextChange?.({
                mode: "hazard",
                title: `${affectedPackets} active signal${affectedPackets === 1 ? "" : "s"} in event area`,
                detail: `${properties.categoryLabel ?? "Natural event"} is selected. Use packet clustering to judge whether this event is creating human impact.`,
                accent: getHazardColor(properties.hazardKind),
                count: affectedPackets,
                countLabel: "signals in event area",
              });
              return;
            }

            onHazardFocus?.(null);
            onContextChange?.(null);
          }
        }}
      >
        <NavigationControl position="top-right" />

        {/* ── GDACS event geometry (loaded on click when available) ───── */}
        {gdacsGeometryData && gdacsVisible && (
          <Source id="gdacs-geometry" type="geojson" data={gdacsGeometryData}>
            <Layer
              id="gdacs-geometry-fill"
              type="fill"
              paint={{
                "fill-color": [
                  "coalesce",
                  ["get", "color"],
                  gdacsGeometryColor ?? getHazardColor("unknown"),
                ] as unknown as string,
                "fill-opacity": 0.18,
                "fill-opacity-transition": { duration: 200 },
              }}
            />
            <Layer
              id="gdacs-geometry-outline"
              type="line"
              paint={{
                "line-color": gdacsGeometryColor ?? getHazardColor("unknown"),
                "line-width": 2,
                "line-opacity": 0.85,
              }}
            />
          </Source>
        )}

        {/* ── GDACS global disaster centroids ─────────────────────────── */}
        {gdacsVisible && mapZoom >= MIN_ZOOM_GDACS && (
          <Source id="gdacs-events" type="geojson" data={gdacsData}>
            <Layer
              id="gdacs-events-circles"
              type="circle"
              paint={{
                "circle-radius": [
                  "match",
                  ["get", "alertlevel"],
                  "Red",
                  10,
                  "Orange",
                  8,
                  "Green",
                  6,
                  5,
                ] as unknown as number,
                "circle-color": [
                  "match",
                  ["get", "hazardKind"],
                  "earthquake",
                  getHazardColor("earthquake"),
                  "tsunami",
                  getHazardColor("tsunami"),
                  "flood",
                  getHazardColor("flood"),
                  "storm",
                  getHazardColor("storm"),
                  "wildfire",
                  getHazardColor("wildfire"),
                  "volcano",
                  getHazardColor("volcano"),
                  "drought",
                  getHazardColor("drought"),
                  getHazardColor("unknown"),
                ] as unknown as string,
                "circle-opacity": 0.52,
                "circle-stroke-width": 1.5,
                "circle-stroke-color": "rgba(15,23,42,0.9)",
              }}
            />
          </Source>
        )}

        {fireVisible && mapZoom >= MIN_ZOOM_FIRMS && (
          <Source id="wildfire-firms" type="geojson" data={fireData}>
            <Layer
              id="wildfire-hotspots"
              type="circle"
              minzoom={MIN_ZOOM_FIRMS}
              paint={{
                "circle-radius": [
                  "interpolate",
                  ["linear"],
                  ["get", "frp"],
                  0,
                  2.5,
                  20,
                  4,
                  80,
                  6,
                  200,
                  8,
                ] as unknown as number,
                "circle-color": getHazardColor("wildfire"),
                "circle-opacity": [
                  "interpolate",
                  ["linear"],
                  ["get", "confidence"],
                  0,
                  0.18,
                  50,
                  0.28,
                  100,
                  0.42,
                ] as unknown as number,
                "circle-stroke-width": 1,
                "circle-stroke-color": "rgba(255,255,255,0.35)",
              }}
            />
          </Source>
        )}

        {eonetVisible &&
          eonetAreaData.features.length > 0 &&
          mapZoom >= MIN_ZOOM_EONET_AREAS && (
            <Source id="eonet-areas" type="geojson" data={eonetAreaData}>
              <Layer
                id="eonet-events-areas"
                type="fill"
                minzoom={MIN_ZOOM_EONET_AREAS}
                paint={{
                  "fill-color": [
                    "match",
                    ["get", "hazardKind"],
                    "storm",
                    getHazardColor("storm"),
                    "flood",
                    getHazardColor("flood"),
                    "volcano",
                    getHazardColor("volcano"),
                    "drought",
                    getHazardColor("drought"),
                    getHazardColor("unknown"),
                  ] as unknown as string,
                  "fill-opacity": 0.08,
                  "fill-outline-color": [
                    "match",
                    ["get", "hazardKind"],
                    "storm",
                    getHazardColor("storm"),
                    "flood",
                    getHazardColor("flood"),
                    "volcano",
                    getHazardColor("volcano"),
                    "drought",
                    getHazardColor("drought"),
                    getHazardColor("unknown"),
                  ] as unknown as string,
                }}
              />
            </Source>
          )}

        {eonetVisible &&
          eonetPointData.features.length > 0 &&
          mapZoom >= MIN_ZOOM_EONET_POINTS && (
            <Source id="eonet-points" type="geojson" data={eonetPointData}>
              <Layer
                id="eonet-events-points"
                type="circle"
                minzoom={MIN_ZOOM_EONET_POINTS}
                paint={{
                  "circle-radius": 5,
                  "circle-color": [
                    "match",
                    ["get", "hazardKind"],
                    "storm",
                    getHazardColor("storm"),
                    "flood",
                    getHazardColor("flood"),
                    "volcano",
                    getHazardColor("volcano"),
                    "drought",
                    getHazardColor("drought"),
                    getHazardColor("unknown"),
                  ] as unknown as string,
                  "circle-opacity": 0.46,
                  "circle-stroke-width": 1.2,
                  "circle-stroke-color": "rgba(15,23,42,0.7)",
                }}
              />
            </Source>
          )}

        {/* ── Earthquake radius fills (below epicenter dots) ──────────── */}
        {eqRadiusData && eqVisible && mapZoom >= MIN_ZOOM_EQ_RADII && (
          <Source id="earthquakes-radii" type="geojson" data={eqRadiusData}>
            <Layer
              id="earthquakes-radii-fill"
              type="fill"
              minzoom={MIN_ZOOM_EQ_RADII}
              paint={{
                "fill-color": [
                  "step",
                  ["get", "mag"],
                  "#facc15", // < 4: yellow
                  4,
                  "#f59e0b", // 4–6: amber
                  6,
                  "#ef4444", // > 6: red
                ] as unknown as string,
                "fill-opacity": [
                  "step",
                  ["get", "depth"],
                  0.08, // 0–70 km: shallow
                  70,
                  0.05, // 70–300 km: intermediate
                  300,
                  0.03, // > 300 km: deep
                ] as unknown as number,
              }}
            />
            <Layer
              id="earthquakes-radii-outline"
              type="line"
              minzoom={MIN_ZOOM_EQ_RADII}
              paint={{
                "line-color": [
                  "step",
                  ["get", "mag"],
                  "#facc15",
                  4,
                  "#f59e0b",
                  6,
                  "#ef4444",
                ] as unknown as string,
                "line-opacity": [
                  "step",
                  ["get", "depth"],
                  0.5,
                  70,
                  0.35,
                  300,
                  0.2,
                ] as unknown as number,
                "line-width": 1,
              }}
            />
          </Source>
        )}

        {/* ── Earthquake epicenter dots ───────────────────────────────── */}
        {eqData && eqVisible && (
          <Source id="earthquakes" type="geojson" data={eqData}>
            <Layer
              id="earthquakes-circles"
              type="circle"
              paint={{
                "circle-radius": [
                  "max",
                  3,
                  ["*", 0.7, ["^", 10, ["*", 0.25, ["get", "mag"]]]],
                ] as unknown as number,
                "circle-color": [
                  "step",
                  ["get", "mag"],
                  "#facc15",
                  4,
                  "#f59e0b",
                  6,
                  "#ef4444",
                ] as unknown as string,
                "circle-opacity": [
                  "step",
                  ["get", "depth"],
                  0.72,
                  70,
                  0.58,
                  300,
                  0.42,
                ] as unknown as number,
                "circle-stroke-width": 1.5,
                "circle-stroke-color": "rgba(0,0,0,0.5)",
              }}
            />
          </Source>
        )}

        {/* ── Emergency packet markers ───────────────────────────────── */}
        {locationFilter ? (
          <Source
            id="location-filter-radius"
            type="geojson"
            data={{
              type: "FeatureCollection",
              features: [
                {
                  type: "Feature",
                  geometry: makeGeodesicCircle(
                    locationFilter.lng,
                    locationFilter.lat,
                    locationFilter.radiusKm,
                  ),
                  properties: {},
                },
              ],
            }}
          >
            <Layer
              id="location-filter-fill"
              type="fill"
              paint={{
                "fill-color": "#6ab2ff",
                "fill-opacity": 0.08,
              }}
            />
            <Layer
              id="location-filter-outline"
              type="line"
              paint={{
                "line-color": "#6ab2ff",
                "line-width": 2,
                "line-opacity": 0.7,
                "line-dasharray": [2, 2],
              }}
            />
          </Source>
        ) : null}

        {withCoords.map((packet) => {
          const isSelected = selected?.id === packet.id;
          const color = statusColor(packet.status);
          const sColor = severityColor(packet.severity);
          const size = isSelected ? 44 : 34;
          const isCritical = packet.severity === 'critical';

          return (
            <Marker
              key={packet.id}
              longitude={packet.lng!}
              latitude={packet.lat!}
              anchor="center"
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                onHazardFocus?.(null);
                onSelect(packet);
              }}
            >
              <div
                className={isCritical ? 'marker-pulse-critical' : ''}
                style={{
                  width: size,
                  height: size,
                  borderRadius: "50%",
                  backgroundColor: color,
                  border: `${isSelected ? 3 : 2}px solid white`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  fontSize: isSelected ? 18 : 14,
                  fontWeight: 800,
                  color: "white",
                  boxShadow: isSelected
                    ? `0 0 0 5px ${color}55, 0 10px 24px rgba(0,0,0,0.65)`
                    : "0 4px 10px rgba(0,0,0,0.48)",
                  transition: "all 0.2s ease",
                  position: 'relative'
                }}
              >
                {/* Severity Ring */}
                {packet.severity && (
                  <div style={{
                    position: 'absolute',
                    top: -6,
                    left: -6,
                    right: -6,
                    bottom: -6,
                    borderRadius: '50%',
                    border: `3px solid ${sColor}`,
                    opacity: 0.8
                  }} />
                )}
                {packet.status === "DANGER"
                  ? "!"
                  : packet.status === "SAFE"
                    ? "✓"
                    : "?"}
              </div>
            </Marker>
          );
        })}

        {locationFilter ? (
          <Marker
            longitude={locationFilter.lng}
            latitude={locationFilter.lat}
            anchor="center"
          >
            <div
              style={{
                width: 14,
                height: 14,
                borderRadius: "50%",
                backgroundColor: "#6ab2ff",
                border: "2px solid white",
                boxShadow: "0 0 0 6px rgba(106,178,255,0.18), 0 6px 16px rgba(0,0,0,0.45)",
              }}
              title={`${locationFilter.label} • ${locationFilter.radiusKm} km`}
            />
          </Marker>
        ) : null}
      </Map>

      {/* ── Layer toggles (top-left, flex row) ──────────────────────────── */}
      <div
        style={{
          position: "absolute",
          top: 10,
          left: 10,
          zIndex: 10,
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          maxWidth: "calc(100% - 20px)",
        }}
      >
        {(
          [
            {
              label: "Earthquakes",
              active: eqVisible,
              onClick: () => {
                setEqVisible((v) => !v);
                onHazardFocus?.(null);
              },
            },
            {
              label: "Global Disasters",
              active: gdacsVisible,
              onClick: () => {
                setGdacsVisible((v) => {
                  if (v) {
                    setGdacsGeometryData(null);
                    setGdacsGeometryKey(null);
                    setGdacsGeometryColor(null);
                  }
                  return !v;
                });
                onHazardFocus?.(null);
              },
            },
            {
              label: "Wildfires",
              active: fireVisible,
              onClick: () => {
                setFireVisible((v) => !v);
                onHazardFocus?.(null);
              },
            },
            {
              label: "Natural Events",
              active: eonetVisible,
              onClick: () => {
                setEonetVisible((v) => !v);
                onHazardFocus?.(null);
              },
            },
          ] as { label: string; active: boolean; onClick: () => void }[]
        ).map(({ label, active, onClick }) => (
          <button
            key={label}
            onClick={onClick}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "6px 14px",
              borderRadius: 8,
              border: `1px solid ${active ? "#64748b" : "#2d3748"}`,
              backgroundColor: active
                ? "rgba(100,116,139,0.18)"
                : "rgba(15,23,42,0.80)",
              color: active ? "#cbd5e1" : "#4b5563",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              backdropFilter: "blur(6px)",
              transition: "all 0.15s ease",
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                backgroundColor: active ? "#94a3b8" : "#334155",
                display: "inline-block",
                flexShrink: 0,
              }}
            />
            {label}
          </button>
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          right: 10,
          bottom: 10,
          zIndex: 10,
          width: legendOpen ? 320 : "auto",
          borderRadius: 12,
          border: "1px solid rgba(51,65,85,0.9)",
          backgroundColor: "rgba(15,23,42,0.72)",
          color: "#e2e8f0",
          backdropFilter: "blur(10px)",
          boxShadow: "0 10px 30px rgba(2,6,23,0.35)",
          overflow: "hidden",
        }}
      >
        <button
          onClick={() => setLegendOpen((v) => !v)}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "10px 12px",
            background: "transparent",
            border: "none",
            color: "#f8fafc",
            cursor: "pointer",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          <span>Map Legend</span>
          <span style={{ color: "#94a3b8", fontSize: 12 }}>
            {legendOpen ? "Hide" : "Show"}
          </span>
        </button>

        {legendOpen && (
          <div style={{ padding: "0 12px 12px" }}>
            <div
              style={{
                fontSize: 11,
                color: "#94a3b8",
                fontWeight: 700,
                letterSpacing: 0.7,
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            ></div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                columnGap: 18,
                rowGap: 8,
                marginBottom: 12,
              }}
            >
              {[
                ["Earthquake", getHazardColor("earthquake")],
                ["Wildfire", getHazardColor("wildfire")],
                ["Flood / Water", getHazardColor("flood")],
                ["Storm / Cyclone", getHazardColor("storm")],
                ["Volcano", getHazardColor("volcano")],
                ["Drought / Heat", getHazardColor("drought")],
              ].map(([label, color]) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 12,
                    color: "#cbd5e1",
                    whiteSpace: "nowrap",
                  }}
                >
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: "50%",
                      backgroundColor: color,
                      display: "inline-block",
                      flexShrink: 0,
                    }}
                  />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
