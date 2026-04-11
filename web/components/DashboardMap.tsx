'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import Map, { Marker, NavigationControl, MapRef, Source, Layer, Popup } from 'react-map-gl/mapbox';
import type * as GeoJSON from 'geojson';
import { EmergencyPacket, statusColor } from '@/lib/types';

const USGS_URL =
  'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=now-24hours&minmagnitude=2.5';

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

export default function DashboardMap({ packets, selected, onSelect }: Props) {
  const mapRef = useRef<MapRef>(null);

  // ── Earthquake layer ────────────────────────────────────────────────────
  const [eqVisible, setEqVisible] = useState(true);
  const [eqData, setEqData] = useState<GeoJSON.FeatureCollection | null>(null);
  const [eqRadiusData, setEqRadiusData] = useState<GeoJSON.FeatureCollection | null>(null);
  const [eqPopup, setEqPopup] = useState<EqPopupState | null>(null);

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
        interactiveLayerIds={eqVisible ? ['earthquakes-circles'] : []}
        onClick={e => {
          const feature = e.features?.[0];
          if (feature?.layer?.id === 'earthquakes-circles') {
            const coords = (feature.geometry as GeoJSON.Point).coordinates;
            setEqPopup({
              longitude: coords[0],
              latitude: coords[1],
              properties: feature.properties as EqProperties,
            });
          } else {
            setEqPopup(null);
          }
        }}
      >
        <NavigationControl position="top-right" />

        {/* ── Earthquake radius fills (below epicenter dots) ──────────── */}
        {eqRadiusData && eqVisible && (
          <Source id="earthquakes-radii" type="geojson" data={eqRadiusData}>
            <Layer
              id="earthquakes-radii-fill"
              type="fill"
              paint={{
                'fill-color': [
                  'step', ['get', 'mag'],
                  '#22c55e',    // < 4: green
                  4, '#eab308', // 4–6: yellow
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
                  '#22c55e',
                  4, '#eab308',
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
                  '#22c55e',
                  4, '#eab308',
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
          >
            <EqPopupContent {...eqPopup.properties} />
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
    </div>
  );
}

function EqPopupContent({ mag, place, depth, time }: EqProperties) {
  const date = new Date(time);
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const magColor = mag >= 6 ? '#ef4444' : mag >= 4 ? '#eab308' : '#22c55e';
  const radiusKm = Math.pow(10, 0.5 * mag);

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', padding: '2px 4px', minWidth: 200 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 22, fontWeight: 800, color: magColor }}>
          M{mag.toFixed(1)}
        </span>
        <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>EARTHQUAKE</span>
      </div>
      <div style={{ fontSize: 13, color: '#1e293b', marginBottom: 8, lineHeight: 1.4 }}>
        {place}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <div>
          <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700, letterSpacing: 0.5 }}>DEPTH</div>
          <div style={{ fontSize: 13, color: '#334155', fontWeight: 600 }}>{depth.toFixed(1)} km</div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700, letterSpacing: 0.5 }}>TIME</div>
          <div style={{ fontSize: 13, color: '#334155', fontWeight: 600 }}>{timeStr} · {dateStr}</div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700, letterSpacing: 0.5 }}>RADIUS</div>
          <div style={{ fontSize: 13, color: '#334155', fontWeight: 600 }}>~{Math.round(radiusKm).toLocaleString()} km</div>
        </div>
      </div>
    </div>
  );
}
