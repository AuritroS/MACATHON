'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import Map, { Marker, NavigationControl, MapRef, Source, Layer, Popup } from 'react-map-gl/mapbox';
import type * as GeoJSON from 'geojson';
import { EmergencyPacket, statusColor } from '@/lib/types';

const USGS_URL =
  'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=now-24hours&minmagnitude=2.5';
const GDACS_URL = 'https://www.gdacs.org/gdacsapi/api/Events/geteventlist/EVENTS4APP';
const FIRMS_SOURCE = 'MODIS_NRT';
const EONET_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events/geojson?status=open&limit=200';

interface EqProperties {
  mag: number;
  place: string;
  time: number;
  depth: number;
}

interface EqPopupState {
  longitude: number;
  latitude: number;
  properties: EqProperties;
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

interface GdacsPopupState {
  longitude: number;
  latitude: number;
  properties: GdacsProperties;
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
  hazardKind: 'wildfire';
}

interface FirePopupState {
  longitude: number;
  latitude: number;
  properties: FireProperties;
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

interface EonetPopupState {
  longitude: number;
  latitude: number;
  properties: EonetProperties;
}

type HazardKind =
  | 'earthquake'
  | 'tsunami'
  | 'flood'
  | 'storm'
  | 'wildfire'
  | 'volcano'
  | 'drought'
  | 'unknown';

interface Props {
  packets: EmergencyPacket[];
  selected: EmergencyPacket | null;
  onSelect: (p: EmergencyPacket) => void;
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

  return { type: 'Polygon', coordinates: [coords] };
}

function getHazardKindFromGdacsEventType(eventType?: string): HazardKind {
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

function getHazardColor(kind: HazardKind): string {
  switch (kind) {
    case 'earthquake':
      return '#f59e0b';
    case 'tsunami':
      return '#06b6d4';
    case 'flood':
      return '#3b82f6';
    case 'storm':
      return '#f97316';
    case 'wildfire':
      return '#ef4444';
    case 'volcano':
      return '#d946ef';
    case 'drought':
      return '#ca8a04';
    default:
      return '#94a3b8';
  }
}

function getEqColor(mag: number): string {
  if (mag >= 6) return '#ef4444';
  if (mag >= 4) return '#f59e0b';
  return '#facc15';
}

function getGdacsSeverityRadius(alertLevel?: string): number {
  if (alertLevel === 'Red') return 10;
  if (alertLevel === 'Orange') return 8;
  if (alertLevel === 'Green') return 6;
  return 5;
}

function getHazardKindFromEonetCategory(categoryId?: string): HazardKind {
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

function normalizeEonetFeature(feature: GeoJSON.Feature): GeoJSON.Feature | null {
  const geometryType = feature.geometry?.type;
  if (geometryType !== 'Point' && geometryType !== 'Polygon' && geometryType !== 'MultiPolygon') {
    return null;
  }

  const props = feature.properties as {
    categories?: EonetCategory[];
    sources?: EonetSource[];
    geometryDate?: string;
    [key: string]: unknown;
  } | undefined;
  const primaryCategory = props?.categories?.[0];
  const categoryId = primaryCategory?.id;

  if (categoryId === 'wildfires' || categoryId === 'earthquakes') {
    return null;
  }

  return {
    ...feature,
    properties: {
      ...feature.properties,
      hazardKind: getHazardKindFromEonetCategory(categoryId),
      categoryLabel: primaryCategory?.title ?? 'Natural Event',
      sourceLabel: props?.sources?.[0]?.id ?? 'NASA EONET',
    },
  };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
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

    if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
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
    return { type: 'FeatureCollection', features: [] };
  }

  const headers = parseCsvLine(lines[0]);
  const features = lines
    .slice(1)
    .map(line => {
      const cols = parseCsvLine(line);
      const row = Object.fromEntries(headers.map((header, idx) => [header, cols[idx] ?? '']));
      const latitude = Number.parseFloat(row.latitude);
      const longitude = Number.parseFloat(row.longitude);
      const brightness = Number.parseFloat(row.brightness ?? row.bright_ti4 ?? '0');
      const confidence = Number.parseFloat(row.confidence ?? '0');
      const frp = Number.parseFloat(row.frp ?? '0');

      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return null;
      }

      const properties: FireProperties = {
        latitude,
        longitude,
        brightness: Number.isFinite(brightness) ? brightness : 0,
        confidence: Number.isFinite(confidence) ? confidence : 0,
        frp: Number.isFinite(frp) ? frp : 0,
        acq_date: row.acq_date ?? '',
        acq_time: row.acq_time ?? '',
        satellite: row.satellite,
        daynight: row.daynight,
        hazardKind: 'wildfire',
      };

      return {
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [longitude, latitude] },
        properties,
      };
    })
    .filter((feature): feature is GeoJSON.Feature<GeoJSON.Point, FireProperties> => feature != null)
    .sort((a, b) => {
      const frpDelta = (b.properties?.frp ?? 0) - (a.properties?.frp ?? 0);
      if (frpDelta !== 0) return frpDelta;
      return (b.properties?.confidence ?? 0) - (a.properties?.confidence ?? 0);
    })
    .slice(0, 2500);

  return { type: 'FeatureCollection', features };
}

function popupCardStyle(minWidth: number): React.CSSProperties {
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

function popupLabelStyle(): React.CSSProperties {
  return {
    fontSize: 10,
    color: '#64748b',
    fontWeight: 700,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 3,
  };
}

function popupValueStyle(emphasis = false): React.CSSProperties {
  return {
    fontSize: emphasis ? 13 : 12,
    color: '#0f172a',
    fontWeight: emphasis ? 700 : 600,
    lineHeight: 1.4,
  };
}

export default function DashboardMap({ packets, selected, onSelect }: Props) {
  const mapRef = useRef<MapRef>(null);
  const gdacsGeometryCacheRef = useRef<Record<string, GeoJSON.FeatureCollection | null>>({});

  // ── Earthquake layer ────────────────────────────────────────────────────
  const [eqVisible, setEqVisible] = useState(true);
  const [eqData, setEqData] = useState<GeoJSON.FeatureCollection | null>(null);
  const [eqRadiusData, setEqRadiusData] = useState<GeoJSON.FeatureCollection | null>(null);
  const [eqPopup, setEqPopup] = useState<EqPopupState | null>(null);
  const [fireVisible, setFireVisible] = useState(true);
  const [fireData, setFireData] = useState<GeoJSON.FeatureCollection>({
    type: 'FeatureCollection',
    features: [],
  });
  const [firePopup, setFirePopup] = useState<FirePopupState | null>(null);
  const [eonetVisible, setEonetVisible] = useState(true);
  const [eonetPointData, setEonetPointData] = useState<GeoJSON.FeatureCollection>({
    type: 'FeatureCollection',
    features: [],
  });
  const [eonetAreaData, setEonetAreaData] = useState<GeoJSON.FeatureCollection>({
    type: 'FeatureCollection',
    features: [],
  });
  const [eonetPopup, setEonetPopup] = useState<EonetPopupState | null>(null);

  // ── GDACS global disasters layer ────────────────────────────────────────
  const [gdacsVisible, setGdacsVisible] = useState(true);
  const [gdacsData, setGdacsData] = useState<GeoJSON.FeatureCollection>({
    type: 'FeatureCollection',
    features: [],
  });
  const [gdacsPopup, setGdacsPopup] = useState<GdacsPopupState | null>(null);
  const [gdacsGeometryData, setGdacsGeometryData] = useState<GeoJSON.FeatureCollection | null>(null);
  const [gdacsGeometryKey, setGdacsGeometryKey] = useState<string | null>(null);
  const [gdacsGeometryColor, setGdacsGeometryColor] = useState<string | null>(null);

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
            type: 'Feature',
            geometry: makeGeodesicCircle(coords[0], coords[1], radiusKm),
            properties: props,
          });
        }

        setEqData({ type: 'FeatureCollection', features: points });
        setEqRadiusData({ type: 'FeatureCollection', features: radii });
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
        const rawFeatures = Array.isArray(json.features) ? (json.features as GeoJSON.Feature[]) : [];
        const features = rawFeatures
          .map(normalizeEonetFeature)
          .filter((feature): feature is GeoJSON.Feature => feature != null)
          .slice(0, 200);

        setEonetPointData({
          type: 'FeatureCollection',
          features: features.filter(feature => feature.geometry?.type === 'Point'),
        });
        setEonetAreaData({
          type: 'FeatureCollection',
          features: features.filter(feature => {
            const geometryType = feature.geometry?.type;
            return geometryType === 'Polygon' || geometryType === 'MultiPolygon';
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
        setFireData({ type: 'FeatureCollection', features: [] });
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
        const rawFeatures = Array.isArray(json.features) ? (json.features as GeoJSON.Feature[]) : [];
        const features = rawFeatures
          .filter(feature => {
            const geometryType = feature.geometry?.type;
            const props = feature.properties as GdacsProperties | undefined;
            return geometryType === 'Point' && props?.eventtype !== 'EQ';
          })
          .slice(0, 100)
          .map(feature => ({
            ...feature,
            properties: {
              ...feature.properties,
              hazardKind: getHazardKindFromGdacsEventType(
                (feature.properties as GdacsProperties | undefined)?.eventtype,
              ),
            },
          }));

        setGdacsData({ type: 'FeatureCollection', features });
      } catch {
        // Non-critical layer — swallow fetch errors silently
      }
    }

    fetchGdacsEvents();
    const timerId = setInterval(fetchGdacsEvents, 300_000);
    return () => clearInterval(timerId);
  }, []);

  // ── Existing packet camera logic (unchanged) ────────────────────────────
  const withCoords = packets.filter(p => p.lat != null && p.lng != null);

  const flyTo = useCallback((p: EmergencyPacket) => {
    mapRef.current?.flyTo({
      center: [p.lng!, p.lat!],
      zoom: 10,
      duration: 800,
    });
  }, []);

  useEffect(() => {
    if (selected?.lat != null) flyTo(selected);
  }, [selected, flyTo]);

  useEffect(() => {
    if (withCoords.length === 0) return;
    const map = mapRef.current;
    if (!map) return;

    if (withCoords.length === 1) {
      map.flyTo({ center: [withCoords[0].lng!, withCoords[0].lat!], zoom: 8, duration: 800 });
      return;
    }

    const lngs = withCoords.map(p => p.lng!);
    const lats = withCoords.map(p => p.lat!);
    map.fitBounds(
      [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
      { padding: 80, duration: 800 }
    );
  // Only run once on first data load
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withCoords.length > 0]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Map
        ref={mapRef}
        mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
        initialViewState={{ longitude: 0, latitude: 20, zoom: 1.5 }}
        mapStyle="mapbox://styles/mapbox/dark-v11"
        style={{ width: '100%', height: '100%' }}
        interactiveLayerIds={[
          ...(eqVisible ? ['earthquakes-circles'] : []),
          ...(gdacsVisible ? ['gdacs-events-circles'] : []),
          ...(fireVisible ? ['wildfire-hotspots'] : []),
          ...(eonetVisible ? ['eonet-events-points', 'eonet-events-areas'] : []),
        ]}
        onClick={e => {
          const feature = e.features?.[0];
          if (feature?.layer?.id === 'earthquakes-circles') {
            const coords = (feature.geometry as GeoJSON.Point).coordinates;
            setEqPopup({
              longitude: coords[0],
              latitude: coords[1],
              properties: feature.properties as EqProperties,
            });
            setGdacsPopup(null);
            setFirePopup(null);
          } else if (feature?.layer?.id === 'gdacs-events-circles') {
            const coords = (feature.geometry as GeoJSON.Point).coordinates;
            const clickedProperties = feature.properties as GdacsProperties;
            const matchingFeature = gdacsData.features.find(candidate => {
              const candidateProps = candidate.properties as GdacsProperties | undefined;
              return (
                candidateProps?.eventid === clickedProperties.eventid &&
                candidateProps?.episodeid === clickedProperties.episodeid
              );
            });
            const properties =
              (matchingFeature?.properties as GdacsProperties | undefined) ?? clickedProperties;
            const hazardColor = getHazardColor(getHazardKindFromGdacsEventType(properties.eventtype));

            setGdacsPopup({
              longitude: coords[0],
              latitude: coords[1],
              properties,
            });
            setEqPopup(null);
            setGdacsGeometryColor(hazardColor);
            setFirePopup(null);
            setEonetPopup(null);
            setFirePopup(null);

            const geometryKey = `${properties.eventtype ?? 'unknown'}:${properties.eventid ?? 'unknown'}:${properties.episodeid ?? 'unknown'}`;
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
                .then(async res => {
                  if (!res.ok) return null;
                  return res.json();
                })
                .then(json => {
                  if (!json) return;

                  if (json.type === 'FeatureCollection' && Array.isArray(json.features)) {
                    const featureCollection = json as GeoJSON.FeatureCollection;
                    gdacsGeometryCacheRef.current[geometryKey] = featureCollection;
                    setGdacsGeometryKey(geometryKey);
                    setGdacsGeometryData(featureCollection);
                    return;
                  }

                  if (json.type === 'Feature') {
                    const featureCollection = {
                      type: 'FeatureCollection',
                      features: [json as GeoJSON.Feature],
                    };
                    gdacsGeometryCacheRef.current[geometryKey] = featureCollection;
                    setGdacsGeometryKey(geometryKey);
                    setGdacsGeometryData(featureCollection);
                  }
                })
                .catch(() => {
                  // Geometry is optional per event — ignore failures.
                });
            }
          } else {
            if (feature?.layer?.id === 'wildfire-hotspots') {
              const coords = (feature.geometry as GeoJSON.Point).coordinates;
              setFirePopup({
                longitude: coords[0],
                latitude: coords[1],
                properties: feature.properties as FireProperties,
              });
              setEqPopup(null);
              setGdacsPopup(null);
              setEonetPopup(null);
              return;
            }

            if (feature?.layer?.id === 'eonet-events-points' || feature?.layer?.id === 'eonet-events-areas') {
              if (feature.geometry.type === 'Point') {
                const coords = (feature.geometry as GeoJSON.Point).coordinates;
                setEonetPopup({
                  longitude: coords[0],
                  latitude: coords[1],
                  properties: feature.properties as EonetProperties,
                });
              } else {
                setEonetPopup({
                  longitude: e.lngLat.lng,
                  latitude: e.lngLat.lat,
                  properties: feature.properties as EonetProperties,
                });
              }
              setEqPopup(null);
              setGdacsPopup(null);
              setFirePopup(null);
              return;
            }

            setEqPopup(null);
            setGdacsPopup(null);
            setFirePopup(null);
            setEonetPopup(null);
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
                'fill-color': [
                  'coalesce',
                  ['get', 'color'],
                  gdacsGeometryColor ?? getHazardColor('unknown'),
                ] as unknown as string,
                'fill-opacity': 0.18,
              }}
            />
            <Layer
              id="gdacs-geometry-outline"
              type="line"
              paint={{
                'line-color': gdacsGeometryColor ?? getHazardColor('unknown'),
                'line-width': 2,
                'line-opacity': 0.85,
              }}
            />
          </Source>
        )}

        {/* ── GDACS global disaster centroids ─────────────────────────── */}
        {gdacsVisible && (
          <Source id="gdacs-events" type="geojson" data={gdacsData}>
            <Layer
              id="gdacs-events-circles"
              type="circle"
              paint={{
                'circle-radius': [
                  'match', ['get', 'alertlevel'],
                  'Red', 10,
                  'Orange', 8,
                  'Green', 6,
                  5,
                ] as unknown as number,
                'circle-color': [
                  'match', ['get', 'hazardKind'],
                  'earthquake', getHazardColor('earthquake'),
                  'tsunami', getHazardColor('tsunami'),
                  'flood', getHazardColor('flood'),
                  'storm', getHazardColor('storm'),
                  'wildfire', getHazardColor('wildfire'),
                  'volcano', getHazardColor('volcano'),
                  'drought', getHazardColor('drought'),
                  getHazardColor('unknown'),
                ] as unknown as string,
                'circle-opacity': 0.85,
                'circle-stroke-width': 1.5,
                'circle-stroke-color': 'rgba(15,23,42,0.9)',
              }}
            />
          </Source>
        )}

        {fireVisible && (
          <Source id="wildfire-firms" type="geojson" data={fireData}>
            <Layer
              id="wildfire-hotspots"
              type="circle"
              paint={{
                'circle-radius': [
                  'interpolate', ['linear'], ['get', 'frp'],
                  0, 3,
                  20, 5,
                  80, 7,
                  200, 10,
                ] as unknown as number,
                'circle-color': getHazardColor('wildfire'),
                'circle-opacity': [
                  'interpolate', ['linear'], ['get', 'confidence'],
                  0, 0.45,
                  50, 0.65,
                  100, 0.85,
                ] as unknown as number,
                'circle-stroke-width': 1,
                'circle-stroke-color': 'rgba(255,255,255,0.35)',
              }}
            />
          </Source>
        )}

        {eonetVisible && eonetAreaData.features.length > 0 && (
          <Source id="eonet-areas" type="geojson" data={eonetAreaData}>
            <Layer
              id="eonet-events-areas"
              type="fill"
              paint={{
                'fill-color': [
                  'match', ['get', 'hazardKind'],
                  'storm', getHazardColor('storm'),
                  'flood', getHazardColor('flood'),
                  'volcano', getHazardColor('volcano'),
                  'drought', getHazardColor('drought'),
                  getHazardColor('unknown'),
                ] as unknown as string,
                'fill-opacity': 0.16,
                'fill-outline-color': [
                  'match', ['get', 'hazardKind'],
                  'storm', getHazardColor('storm'),
                  'flood', getHazardColor('flood'),
                  'volcano', getHazardColor('volcano'),
                  'drought', getHazardColor('drought'),
                  getHazardColor('unknown'),
                ] as unknown as string,
              }}
            />
          </Source>
        )}

        {eonetVisible && eonetPointData.features.length > 0 && (
          <Source id="eonet-points" type="geojson" data={eonetPointData}>
            <Layer
              id="eonet-events-points"
              type="circle"
              paint={{
                'circle-radius': 6,
                'circle-color': [
                  'match', ['get', 'hazardKind'],
                  'storm', getHazardColor('storm'),
                  'flood', getHazardColor('flood'),
                  'volcano', getHazardColor('volcano'),
                  'drought', getHazardColor('drought'),
                  getHazardColor('unknown'),
                ] as unknown as string,
                'circle-opacity': 0.8,
                'circle-stroke-width': 1.2,
                'circle-stroke-color': 'rgba(15,23,42,0.7)',
              }}
            />
          </Source>
        )}

        {/* ── Earthquake radius fills (below epicenter dots) ──────────── */}
        {eqRadiusData && eqVisible && (
          <Source id="earthquakes-radii" type="geojson" data={eqRadiusData}>
            <Layer
              id="earthquakes-radii-fill"
              type="fill"
              paint={{
                'fill-color': [
                  'step', ['get', 'mag'],
                  '#facc15',    // < 4: yellow
                  4, '#f59e0b', // 4–6: amber
                  6, '#ef4444', // > 6: red
                ] as unknown as string,
                'fill-opacity': [
                  'step', ['get', 'depth'],
                  0.12,       // 0–70 km: shallow
                  70, 0.08,   // 70–300 km: intermediate
                  300, 0.05,  // > 300 km: deep
                ] as unknown as number,
              }}
            />
            <Layer
              id="earthquakes-radii-outline"
              type="line"
              paint={{
                'line-color': [
                  'step', ['get', 'mag'],
                  '#facc15',
                  4, '#f59e0b',
                  6, '#ef4444',
                ] as unknown as string,
                'line-opacity': [
                  'step', ['get', 'depth'],
                  0.5,
                  70, 0.35,
                  300, 0.2,
                ] as unknown as number,
                'line-width': 1,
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
                'circle-radius': [
                  'max',
                  3,
                  ['*', 0.7, ['^', 10, ['*', 0.25, ['get', 'mag']]]],
                ] as unknown as number,
                'circle-color': [
                  'step', ['get', 'mag'],
                  '#facc15',
                  4, '#f59e0b',
                  6, '#ef4444',
                ] as unknown as string,
                'circle-opacity': [
                  'step', ['get', 'depth'],
                  0.9,
                  70, 0.7,
                  300, 0.5,
                ] as unknown as number,
                'circle-stroke-width': 1.5,
                'circle-stroke-color': 'rgba(0,0,0,0.5)',
              }}
            />
          </Source>
        )}

        {/* ── Earthquake click popup ─────────────────────────────────── */}
        {eqPopup && (
          <Popup
            longitude={eqPopup.longitude}
            latitude={eqPopup.latitude}
            onClose={() => setEqPopup(null)}
            closeOnClick={false}
            maxWidth="260px"
            style={{ opacity: 0.94 }}
          >
            <EqPopupContent {...eqPopup.properties} />
          </Popup>
        )}

        {/* ── GDACS click popup ───────────────────────────────────────── */}
        {gdacsPopup && (
          <Popup
            longitude={gdacsPopup.longitude}
            latitude={gdacsPopup.latitude}
            onClose={() => setGdacsPopup(null)}
            closeOnClick={false}
            maxWidth="280px"
            style={{ opacity: 0.94 }}
          >
            <GdacsPopupContent {...gdacsPopup.properties} />
          </Popup>
        )}

        {firePopup && (
          <Popup
            longitude={firePopup.longitude}
            latitude={firePopup.latitude}
            onClose={() => setFirePopup(null)}
            closeOnClick={false}
            maxWidth="280px"
            style={{ opacity: 0.94 }}
          >
            <FirePopupContent {...firePopup.properties} />
          </Popup>
        )}

        {eonetPopup && (
          <Popup
            longitude={eonetPopup.longitude}
            latitude={eonetPopup.latitude}
            onClose={() => setEonetPopup(null)}
            closeOnClick={false}
            maxWidth="280px"
            style={{ opacity: 0.94 }}
          >
            <EonetPopupContent {...eonetPopup.properties} />
          </Popup>
        )}

        {/* ── Emergency packet markers (unchanged) ───────────────────── */}
        {withCoords.map(packet => {
          const isSelected = selected?.id === packet.id;
          const color = statusColor(packet.status);
          const size = isSelected ? 44 : 34;

          return (
            <Marker
              key={packet.id}
              longitude={packet.lng!}
              latitude={packet.lat!}
              anchor="center"
              onClick={e => { e.originalEvent.stopPropagation(); onSelect(packet); }}
            >
              <div
                style={{
                  width: size,
                  height: size,
                  borderRadius: '50%',
                  backgroundColor: color,
                  border: `${isSelected ? 3 : 2}px solid white`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: isSelected ? 18 : 14,
                  fontWeight: 800,
                  color: 'white',
                  boxShadow: isSelected
                    ? `0 0 0 4px ${color}55, 0 4px 12px rgba(0,0,0,0.5)`
                    : '0 2px 6px rgba(0,0,0,0.4)',
                  transition: 'all 0.2s ease',
                }}
              >
                {packet.status === 'DANGER' ? '!' : packet.status === 'SAFE' ? '✓' : '?'}
              </div>
            </Marker>
          );
        })}
      </Map>

      {/* ── Layer toggle (top-left, above GL canvas) ───────────────────── */}
      <button
        onClick={() => { setEqVisible(v => !v); setEqPopup(null); }}
        style={{
          position: 'absolute',
          top: 10,
          left: 10,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 8,
          border: `1px solid ${eqVisible ? '#f97316' : '#334155'}`,
          backgroundColor: eqVisible ? 'rgba(249,115,22,0.15)' : 'rgba(15,23,42,0.85)',
          color: eqVisible ? '#fb923c' : '#64748b',
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
          backdropFilter: 'blur(4px)',
          transition: 'all 0.15s ease',
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: eqVisible ? '#f97316' : '#334155',
            display: 'inline-block',
            flexShrink: 0,
          }}
        />
        Earthquakes
      </button>

      <button
        onClick={() => {
          setGdacsVisible(v => {
            if (v) {
              setGdacsPopup(null);
              setGdacsGeometryData(null);
              setGdacsGeometryKey(null);
              setGdacsGeometryColor(null);
            }
            return !v;
          });
        }}
        style={{
          position: 'absolute',
          top: 10,
          left: 122,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 8,
          border: `1px solid ${gdacsVisible ? '#ef4444' : '#334155'}`,
          backgroundColor: gdacsVisible ? 'rgba(239,68,68,0.15)' : 'rgba(15,23,42,0.85)',
          color: gdacsVisible ? '#f87171' : '#64748b',
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
          backdropFilter: 'blur(4px)',
          transition: 'all 0.15s ease',
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: gdacsVisible ? '#ef4444' : '#334155',
            display: 'inline-block',
            flexShrink: 0,
          }}
        />
        Global Disasters
      </button>

      <button
        onClick={() => { setFireVisible(v => !v); setFirePopup(null); }}
        style={{
          position: 'absolute',
          top: 10,
          left: 260,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 8,
          border: `1px solid ${fireVisible ? '#ef4444' : '#334155'}`,
          backgroundColor: fireVisible ? 'rgba(239,68,68,0.15)' : 'rgba(15,23,42,0.85)',
          color: fireVisible ? '#f87171' : '#64748b',
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
          backdropFilter: 'blur(4px)',
          transition: 'all 0.15s ease',
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: fireVisible ? '#ef4444' : '#334155',
            display: 'inline-block',
            flexShrink: 0,
          }}
        />
        Wildfires
      </button>

      <button
        onClick={() => { setEonetVisible(v => !v); setEonetPopup(null); }}
        style={{
          position: 'absolute',
          top: 10,
          left: 360,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 8,
          border: `1px solid ${eonetVisible ? '#0ea5e9' : '#334155'}`,
          backgroundColor: eonetVisible ? 'rgba(14,165,233,0.15)' : 'rgba(15,23,42,0.85)',
          color: eonetVisible ? '#38bdf8' : '#64748b',
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
          backdropFilter: 'blur(4px)',
          transition: 'all 0.15s ease',
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: eonetVisible ? '#0ea5e9' : '#334155',
            display: 'inline-block',
            flexShrink: 0,
          }}
        />
        Natural Events
      </button>
    </div>
  );
}

function EqPopupContent({ mag, place, depth, time }: EqProperties) {
  const date = new Date(time);
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const magColor = getEqColor(mag);
  const radiusKm = Math.pow(10, 0.5 * mag);

  return (
    <div style={popupCardStyle(220)}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
        <div>
          <div style={{ ...popupLabelStyle(), marginBottom: 6 }}>Earthquake</div>
          <div style={{ fontSize: 14, color: '#0f172a', fontWeight: 800, lineHeight: 1.3, maxWidth: 180 }}>
            {place}
          </div>
        </div>
        <span style={{ fontSize: 24, fontWeight: 800, color: magColor, lineHeight: 1 }}>
          M{mag.toFixed(1)}
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div>
          <div style={popupLabelStyle()}>Depth</div>
          <div style={popupValueStyle(true)}>{depth.toFixed(1)} km</div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Time</div>
          <div style={popupValueStyle()}>{timeStr} · {dateStr}</div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Impact Radius</div>
          <div style={popupValueStyle()}>~{Math.round(radiusKm).toLocaleString()} km</div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Hazard</div>
          <div style={{ ...popupValueStyle(), color: magColor }}>Seismic event</div>
        </div>
      </div>
    </div>
  );
}

function GdacsPopupContent({
  alertlevel,
  country,
  eventtype,
  fromdate,
  name,
  severitydata,
  source,
  todate,
  url,
}: GdacsProperties) {
  const dateRangeText = (fromdate || todate)
    ? `${fromdate
      ? new Date(fromdate).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Unknown'}${todate
      ? ` -> ${new Date(todate).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`
      : ''}`
    : 'Unknown';
  const hazardColor = getHazardColor(getHazardKindFromGdacsEventType(eventtype));
  const severityRadius = getGdacsSeverityRadius(alertlevel);

  return (
    <div style={popupCardStyle(240)}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
        <div>
          <div style={{ ...popupLabelStyle(), marginBottom: 6 }}>Global Disaster</div>
          <div style={{ fontSize: 14, color: '#0f172a', fontWeight: 800, lineHeight: 1.3, maxWidth: 190 }}>
            {name ?? 'Unnamed disaster event'}
          </div>
        </div>
        <div
          style={{
            minWidth: 56,
            padding: '5px 8px',
            borderRadius: 999,
            backgroundColor: `${hazardColor}22`,
            border: `1px solid ${hazardColor}44`,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 10, color: '#64748b', fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase' }}>
            Severity
          </div>
          <div style={{ fontSize: 12, color: hazardColor, fontWeight: 800 }}>
            {alertlevel ?? 'Info'}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <span
          style={{
            width: severityRadius,
            height: severityRadius,
            borderRadius: '50%',
            backgroundColor: hazardColor,
            display: 'inline-block',
            boxShadow: `0 0 0 4px ${hazardColor}22`,
          }}
        />
        <span style={{ fontSize: 12, color: '#334155', fontWeight: 700 }}>
          {eventtype ?? 'Unknown'} hazard
        </span>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        <div>
          <div style={popupLabelStyle()}>Country</div>
          <div style={popupValueStyle(true)}>
            {country ?? 'Unknown'}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <div style={popupLabelStyle()}>Source</div>
            <div style={popupValueStyle()}>
              {source ?? 'Unknown'}
            </div>
          </div>
          <div>
            <div style={popupLabelStyle()}>Time</div>
            <div style={popupValueStyle()}>
              {dateRangeText}
            </div>
          </div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Detail</div>
          <div style={popupValueStyle()}>
            {severitydata?.severitytext ?? 'Unknown'}
          </div>
        </div>
        {url?.report && (
          <a
            href={url.report}
            target="_blank"
            rel="noreferrer"
            style={{
              fontSize: 12,
              color: '#2563eb',
              fontWeight: 700,
              textDecoration: 'none',
              marginTop: 2,
            }}
          >
            View GDACS report
          </a>
        )}
      </div>
    </div>
  );
}

function FirePopupContent({
  acq_date,
  acq_time,
  brightness,
  confidence,
  daynight,
  frp,
  satellite,
}: FireProperties) {
  const formattedTime = acq_time
    ? `${acq_time.padStart(4, '0').slice(0, 2)}:${acq_time.padStart(4, '0').slice(2)}`
    : 'Unknown';

  return (
    <div style={popupCardStyle(240)}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
        <div>
          <div style={{ ...popupLabelStyle(), marginBottom: 6 }}>Wildfire Hotspot</div>
          <div style={{ fontSize: 14, color: '#0f172a', fontWeight: 800, lineHeight: 1.3, maxWidth: 190 }}>
            FIRMS active fire detection
          </div>
        </div>
        <div style={{ fontSize: 12, color: getHazardColor('wildfire'), fontWeight: 800 }}>
          FRP {frp.toFixed(1)}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div>
          <div style={popupLabelStyle()}>Satellite</div>
          <div style={popupValueStyle(true)}>{satellite ?? 'Unknown'}</div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Confidence</div>
          <div style={{ ...popupValueStyle(true), color: getHazardColor('wildfire') }}>
            {Math.round(confidence)}%
          </div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Brightness</div>
          <div style={popupValueStyle()}>{brightness.toFixed(1)} K</div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Day / Night</div>
          <div style={popupValueStyle()}>{daynight === 'N' ? 'Night' : 'Day'}</div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Date</div>
          <div style={popupValueStyle()}>{acq_date || 'Unknown'}</div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Time</div>
          <div style={popupValueStyle()}>{formattedTime} UTC</div>
        </div>
      </div>
    </div>
  );
}

function EonetPopupContent({
  categoryLabel,
  description,
  geometryDate,
  hazardKind,
  sourceLabel,
  title,
}: EonetProperties) {
  const accent = getHazardColor(hazardKind);

  return (
    <div style={popupCardStyle(240)}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
        <div>
          <div style={{ ...popupLabelStyle(), marginBottom: 6 }}>Natural Event</div>
          <div style={{ fontSize: 14, color: '#0f172a', fontWeight: 800, lineHeight: 1.3, maxWidth: 190 }}>
            {title ?? 'Unnamed event'}
          </div>
        </div>
        <div style={{ fontSize: 12, color: accent, fontWeight: 800 }}>
          {categoryLabel ?? 'Event'}
        </div>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        <div>
          <div style={popupLabelStyle()}>Category</div>
          <div style={{ ...popupValueStyle(true), color: accent }}>{categoryLabel ?? 'Natural Event'}</div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Source</div>
          <div style={popupValueStyle()}>{sourceLabel ?? 'NASA EONET'}</div>
        </div>
        <div>
          <div style={popupLabelStyle()}>Date</div>
          <div style={popupValueStyle()}>{geometryDate ? new Date(geometryDate).toLocaleString() : 'Unknown'}</div>
        </div>
        {description && (
          <div>
            <div style={popupLabelStyle()}>Detail</div>
            <div style={popupValueStyle()}>{description}</div>
          </div>
        )}
      </div>
    </div>
  );
}
