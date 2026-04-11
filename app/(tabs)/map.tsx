import React, { useRef, useState, useCallback, useEffect } from 'react';
import { StyleSheet, View, TouchableOpacity, Text } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import * as Location from 'expo-location';

import { COLORS } from '../../theme';
import { DisasterEvent, Person } from '../../types';
import { DISASTER_EVENTS, PEOPLE } from '../../data/mockData';
import { EventPopup } from '../../components/EventPopup';
import { PersonPopup } from '../../components/PersonPopup';

function buildMapHtml(
  events: DisasterEvent[],
  people: Person[],
  userLocation: { latitude: number; longitude: number } | null
): string {
  const userLocationJson = JSON.stringify(userLocation);
  const eventsJson = JSON.stringify(events);
  const peopleJson = JSON.stringify(people);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"><\/script>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  html, body, #map { width:100%; height:100%; overflow:hidden; }
  body { background:#1a2035; }
  .leaflet-control-zoom a { background:#1e2a3a !important; color:#fff !important; border:1px solid #2d3d52 !important; }
  .leaflet-control-zoom a:hover { background:#2d3d52 !important; }

  .leaflet-bottom.leaflet-right {
    bottom: 24px !important;
    right: 16px !important;
  }

  .leaflet-control-zoom {
    margin-bottom: 70px !important;
    margin-right: 0 !important;
  }
  .leaflet-tile-pane { filter: saturate(0.9) brightness(0.92); }
  .leaflet-control-attribution { display: none; }
  @keyframes pulseOut {
    0%   { transform: scale(0.85); opacity: 0.55; }
    100% { transform: scale(2.4);  opacity: 0; }
  }
  @keyframes pulseOut2 {
    0%   { transform: scale(0.85); opacity: 0.4; }
    100% { transform: scale(2.4);  opacity: 0; }
  }
</style>
</head>
<body>
<div id="map"></div>
<script>
  const USER_LOCATION = ${userLocationJson};
  const EVENTS = ${eventsJson};
  const PEOPLE = ${peopleJson};
  const ZOOM_THRESHOLD = 13;

  const map = L.map('map', {
    zoomControl: false,
    attributionControl: false
  }).setView([EVENTS[0].lat, EVENTS[0].lng], 14);

  L.control.zoom({ position: 'bottomright' }).addTo(map);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    subdomains: ['a','b','c']
  }).addTo(map);

  let userMarker = null;

  if (USER_LOCATION) {
    userMarker = L.circleMarker(
      [USER_LOCATION.latitude, USER_LOCATION.longitude],
      {
        radius: 8,
        fillColor: '#2F80ED',
        fillOpacity: 1,
        color: '#ffffff',
        weight: 3
      }
    ).addTo(map);

    L.circle(
      [USER_LOCATION.latitude, USER_LOCATION.longitude],
      {
        radius: 40,
        fillColor: '#2F80ED',
        fillOpacity: 0.15,
        color: '#2F80ED',
        weight: 1
      }
    ).addTo(map);
  }

  // Zone circles
  const zoneLayers = L.layerGroup().addTo(map);
  function drawZones() {
    zoneLayers.clearLayers();
    if (map.getZoom() < ZOOM_THRESHOLD) return;
    EVENTS.forEach(ev => {
      const c = [ev.lat, ev.lng];
      L.circle(c, { radius: ev.radiusGreen,  fillColor:'#22c55e', fillOpacity:0.13, weight:0 }).addTo(zoneLayers);
      L.circle(c, { radius: ev.radiusYellow, fillColor:'#f59e0b', fillOpacity:0.18, weight:0 }).addTo(zoneLayers);
      L.circle(c, { radius: ev.radiusRed,    fillColor:'#dc2626', fillOpacity:0.22, weight:0 }).addTo(zoneLayers);
    });
  }
  map.on('zoomend', drawZones);
  drawZones();

  // Epicenter icon
  function makeEpicenterIcon(zoomed) {
    const size = zoomed ? 52 : 68;
    const inner = zoomed ? size : Math.round(size * 0.76);
    const badge = (!zoomed && PEOPLE.length > 0)
      ? '<div style="position:absolute;top:0;right:0;width:20px;height:20px;border-radius:10px;background:#E8692A;border:2.5px solid white;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:white;font-family:sans-serif;z-index:3;">' + PEOPLE.length + '</div>'
      : '';
    const pulseRings = !zoomed
      ? '<div style="position:absolute;inset:0;border-radius:50%;background:#E8692A;animation:pulseOut 1.8s ease-out infinite;"></div>'
        + '<div style="position:absolute;inset:0;border-radius:50%;background:#E8692A;animation:pulseOut2 1.8s ease-out 0.9s infinite;"></div>'
      : '';
    return L.divIcon({
      className: '',
      iconSize: [size, size],
      iconAnchor: [size/2, size/2],
      html:
        '<div style="position:relative;width:' + size + 'px;height:' + size + 'px;display:flex;align-items:center;justify-content:center;">'
          + pulseRings
          + '<div style="width:' + inner + 'px;height:' + inner + 'px;border-radius:50%;background:#E8692A;display:flex;align-items:center;justify-content:center;position:relative;z-index:2;cursor:pointer;">'
              + '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>'
            + '</div>'
          + badge
        + '</div>'
    });
  }

  // Person icon
  function makePersonIcon(person) {
    const safe = person.status === 'safe';
    return L.divIcon({
      className: '',
      iconSize: [46, 54],
      iconAnchor: [23, 54],
      html:
        '<div style="position:relative;width:46px;height:54px;cursor:pointer;">'
          + '<div style="width:42px;height:42px;border-radius:50%;background:white;border:3px solid ' + person.color + ';display:flex;align-items:center;justify-content:center;">'
              + '<div style="width:34px;height:34px;border-radius:50%;background:' + person.color + ';display:flex;align-items:center;justify-content:center;color:white;font-size:13px;font-weight:700;font-family:sans-serif;">' + person.initials + '</div>'
            + '</div>'
          + '<div style="position:absolute;top:-2px;right:-2px;width:14px;height:14px;border-radius:7px;background:' + (safe ? '#16a34a' : '#dc2626') + ';border:2.5px solid white;"></div>'
          + '<div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:10px solid ' + person.color + ';margin:0 auto;margin-top:-2px;"></div>'
        + '</div>'
    });
  }

  // Add epicenter markers
  const epicenterMarkers = EVENTS.map(ev => {
    const m = L.marker([ev.lat, ev.lng], { icon: makeEpicenterIcon(false) }).addTo(map);

    m.on('click', function(e) {
      L.DomEvent.stopPropagation(e);

      const zoomed = map.getZoom() >= ZOOM_THRESHOLD;

      if (!zoomed) {
        map.flyTo([ev.lat, ev.lng], ZOOM_THRESHOLD + 1, {
          animate: true,
          duration: 1.2
        });
      }

      window.ReactNativeWebView.postMessage(
        JSON.stringify({ type: 'EVENT_PRESS', payload: ev })
      );
    });

    return { marker: m, event: ev };
  });

  // Add person markers
  const personMarkers = PEOPLE.map(person => {
    const m = L.marker([person.lat, person.lng], { icon: makePersonIcon(person) });
    m.on('click', function(e) {
      L.DomEvent.stopPropagation(e);
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'PERSON_PRESS', payload: person }));
    });
    return { marker: m, person };
  });

  // Update on zoom
  function updateOnZoom() {
    const zoomed = map.getZoom() >= ZOOM_THRESHOLD;
    personMarkers.forEach(({ marker }) => {
      if (zoomed && !map.hasLayer(marker)) marker.addTo(map);
      if (!zoomed && map.hasLayer(marker)) map.removeLayer(marker);
    });
    epicenterMarkers.forEach(({ marker, event }) => {
      marker.setIcon(makeEpicenterIcon(zoomed));
    });
  }
  map.on('zoomend', updateOnZoom);
  updateOnZoom();

  // Close popups on map tap
  map.on('click', function() {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'MAP_PRESS' }));
  });

  function moveToUserLocation() {
    if (!USER_LOCATION) return;

    map.flyTo([USER_LOCATION.latitude, USER_LOCATION.longitude], 15, {
      animate: true,
      duration: 1.2
    });
  }

  function handleIncomingMessage(rawData) {
    try {
      const msg = JSON.parse(rawData);

      if (msg.type === 'GO_TO_USER_LOCATION') {
        moveToUserLocation();
      }
    } catch (e) {}
  }

  document.addEventListener('message', function(event) {
    handleIncomingMessage(event.data);
  });

  window.addEventListener('message', function(event) {
    handleIncomingMessage(event.data);
  });
<\/script>
</body>
</html>`;
}

export default function MapTab() {
  const webViewRef = useRef<WebView>(null);
  const [selectedEvent, setSelectedEvent] = useState<DisasterEvent | null>(null);
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);
  const [showEventPopup, setShowEventPopup] = useState(false);
  const [showPersonPopup, setShowPersonPopup] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  useEffect(() => {
    async function requestLocation() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;

        const location = await Location.getCurrentPositionAsync({});
        setUserLocation({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });
      } catch (_) {}
    }

    requestLocation();
  }, []);

  const html = buildMapHtml(DISASTER_EVENTS, PEOPLE, userLocation);

  const handleMessage = useCallback((e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'EVENT_PRESS') {
        setSelectedEvent(msg.payload);
        setShowPersonPopup(false);
        setShowEventPopup(true);
      } else if (msg.type === 'PERSON_PRESS') {
        setSelectedPerson(msg.payload);
        setShowEventPopup(false);
        setShowPersonPopup(true);
      } else if (msg.type === 'MAP_PRESS') {
        setShowEventPopup(false);
        setShowPersonPopup(false);
      }
    } catch (_) {}
  }, []);

  const goToUserLocation = useCallback(() => {
    if (!userLocation || !webViewRef.current) return;

    webViewRef.current.postMessage(
      JSON.stringify({ type: 'GO_TO_USER_LOCATION' })
    );
  }, [userLocation]);

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        style={styles.webview}
        source={{ html }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={['*']}
        scrollEnabled={false}
        bounces={false}
        mixedContentMode="always"
        androidLayerType="hardware"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
      />

      <TouchableOpacity style={styles.recenterButton} onPress={goToUserLocation}>
        <Text style={styles.recenterText}>◎</Text>
      </TouchableOpacity>

      <EventPopup
        event={selectedEvent}
        visible={showEventPopup}
        onClose={() => setShowEventPopup(false)}
      />
      <PersonPopup
        person={selectedPerson}
        visible={showPersonPopup}
        onClose={() => setShowPersonPopup(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.black },
  webview: { flex: 1 },

  recenterButton: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1.5,
    borderColor: '#D0D0D0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },

  recenterText: {
    fontSize: 24,
    color: '#333',
    fontWeight: '700',
  },
});