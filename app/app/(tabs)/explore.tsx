import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MapboxGL from "@rnmapbox/maps";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import type * as GeoJSON from "geojson";
import { supabase } from "@/lib/supabase";

MapboxGL.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? "");

const USGS_URL =
  "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=now-24hours&minmagnitude=2.5";

// ── Layer registry ────────────────────────────────────────────────────────
// Add future layers here; the tray renders rows automatically.
interface LayerConfig {
  id: string;
  label: string;
  color: string;
}
const LAYER_CONFIGS: LayerConfig[] = [
  { id: "earthquakes", label: "Earthquakes", color: "#f97316" },
];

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

interface EmergencyPacket {
  id: string;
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
  created_at: string;
}

interface EqProperties {
  mag: number;
  place: string;
  time: number;
  depth: number;
}

function statusColor(status: string): string {
  if (status === "DANGER") return "#dc2626";
  if (status === "SAFE") return "#16a34a";
  return "#6b7280";
}

function timeSince(dateStr: string | null): string {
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

function PacketCard({
  packet,
  onClose,
}: {
  packet: EmergencyPacket;
  onClose: () => void;
}) {
  return (
    <View style={styles.detailCard}>
      <View style={styles.detailHeader}>
        <View style={styles.detailTitleRow}>
          <Text style={styles.detailName} numberOfLines={1}>
            {packet.display_name ?? packet.user_id.slice(0, 8)}
          </Text>
          <View
            style={[
              styles.badge,
              { backgroundColor: statusColor(packet.status) },
            ]}
          >
            <Text style={styles.badgeText}>{packet.status}</Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={onClose}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.closeBtn}>✕</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.detailGrid}>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>TIER</Text>
          <Text style={styles.detailValue}>
            {packet.connectivity_tier ?? "—"}
          </Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>ATTEMPTS</Text>
          <Text style={styles.detailValue}>{packet.delivery_attempts}</Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>DELIVERED</Text>
          <Text style={styles.detailValue}>
            {timeSince(packet.delivered_at)}
          </Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>COORDS</Text>
          <Text style={styles.detailValue}>
            {packet.lat != null && packet.lng != null
              ? `${packet.lat.toFixed(4)}, ${packet.lng.toFixed(4)}`
              : "No GPS"}
          </Text>
        </View>
      </View>
      {packet.note ? (
        <Text style={styles.detailNote}>{packet.note}</Text>
      ) : null}
      {packet.relayed_by ? (
        <Text style={styles.detailRelayed}>
          Relayed by: {packet.relayed_by.slice(0, 8)}
        </Text>
      ) : null}
    </View>
  );
}

function EqCard({ eq, onClose }: { eq: EqProperties; onClose: () => void }) {
  const magColor =
    eq.mag >= 6 ? "#ef4444" : eq.mag >= 4 ? "#eab308" : "#22c55e";
  const radiusKm = Math.pow(10, 0.5 * eq.mag);
  const date = new Date(eq.time);
  const timeStr = date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const dateStr = date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });

  return (
    <View
      style={[
        styles.detailCard,
        { borderTopWidth: 3, borderTopColor: magColor },
      ]}
    >
      <View style={styles.detailHeader}>
        <View style={styles.detailTitleRow}>
          <Text style={[styles.detailName, { color: magColor }]}>
            M{eq.mag.toFixed(1)}
          </Text>
          <View style={[styles.badge, { backgroundColor: magColor }]}>
            <Text style={styles.badgeText}>EARTHQUAKE</Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={onClose}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.closeBtn}>✕</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.detailNote} numberOfLines={2}>
        {eq.place}
      </Text>
      <View style={[styles.detailGrid, { marginTop: 10 }]}>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>DEPTH</Text>
          <Text style={styles.detailValue}>{eq.depth.toFixed(1)} km</Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>RADIUS</Text>
          <Text style={styles.detailValue}>
            ~{Math.round(radiusKm).toLocaleString()} km
          </Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>TIME</Text>
          <Text style={styles.detailValue}>{timeStr}</Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>DATE</Text>
          <Text style={styles.detailValue}>{dateStr}</Text>
        </View>
      </View>
    </View>
  );
}

export default function DashboardScreen() {
  const [packets, setPackets] = useState<EmergencyPacket[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [selected, setSelected] = useState<EmergencyPacket | null>(null);
  const cameraRef = useRef<MapboxGL.Camera>(null);
  const cardAnim = useRef(new Animated.Value(0)).current;

  // ── Earthquake data ───────────────────────────────────────────────────
  const [eqData, setEqData] = useState<GeoJSON.FeatureCollection | null>(null);
  const [eqRadiusData, setEqRadiusData] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [eqSelected, setEqSelected] = useState<EqProperties | null>(null);
  const eqCardAnim = useRef(new Animated.Value(0)).current;

  // ── Layer tray ────────────────────────────────────────────────────────
  // Keyed by LayerConfig.id — extend LAYER_CONFIGS above to add more layers.
  const [layerVisibility, setLayerVisibility] = useState<
    Record<string, boolean>
  >(() => Object.fromEntries(LAYER_CONFIGS.map((l) => [l.id, true])));
  const [trayOpen, setTrayOpen] = useState(false);
  const trayAnim = useRef(new Animated.Value(0)).current;

  function openTray() {
    setTrayOpen(true);
    Animated.timing(trayAnim, {
      toValue: 1,
      duration: 160,
      useNativeDriver: true,
    }).start();
  }

  function closeTray() {
    Animated.timing(trayAnim, {
      toValue: 0,
      duration: 120,
      useNativeDriver: true,
    }).start(() => setTrayOpen(false));
  }

  function toggleLayer(id: string) {
    setLayerVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
    if (id === "earthquakes" && eqSelected) deselectEarthquake();
  }

  // ── Locate ────────────────────────────────────────────────────────────
  const [locating, setLocating] = useState(false);

  async function locateUser() {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      cameraRef.current?.setCamera({
        centerCoordinate: [pos.coords.longitude, pos.coords.latitude],
        zoomLevel: 11,
        animationDuration: 800,
      });
    } finally {
      setLocating(false);
    }
  }

  // ── Earthquake fetch + poll ───────────────────────────────────────────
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

          points.push({ ...f, properties: props });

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

  const selectEarthquake = useCallback(
    (props: EqProperties) => {
      setSelected(null);
      setEqSelected(props);
      Animated.spring(eqCardAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 80,
        friction: 10,
      }).start();
    },
    [eqCardAnim],
  );

  const deselectEarthquake = useCallback(() => {
    Animated.timing(eqCardAnim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(() => setEqSelected(null));
  }, [eqCardAnim]);

  // ── Supabase realtime ─────────────────────────────────────────────────
  useEffect(() => {
    fetchAll();

    const channel = supabase
      .channel("dashboard:emergency_packets")
      .on(
        "postgres_changes" as const,
        { event: "*", schema: "public", table: "emergency_packets" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const incoming = payload.new as EmergencyPacket;
            setPackets((prev) => {
              const updated = [incoming, ...prev];
              if (incoming.lat != null && incoming.lng != null) {
                setTimeout(() => fitToPackets(updated), 150);
              }
              return updated;
            });
          } else if (payload.eventType === "UPDATE") {
            setPackets((prev) =>
              prev.map((p) =>
                p.id === payload.new.id ? (payload.new as EmergencyPacket) : p,
              ),
            );
            setSelected((prev) =>
              prev?.id === payload.new.id
                ? (payload.new as EmergencyPacket)
                : prev,
            );
          } else if (payload.eventType === "DELETE") {
            const deletedId = (payload.old as { id: string }).id;
            setPackets((prev) => prev.filter((p) => p.id !== deletedId));
            setSelected((prev) => (prev?.id === deletedId ? null : prev));
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function fetchAll() {
    const { data } = await supabase
      .from("emergency_packets")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) {
      setPackets(data);
      setTimeout(() => fitToPackets(data), 300);
    }
    setLoading(false);
  }

  function fitToPackets(data: EmergencyPacket[]) {
    const withCoords = data.filter((p) => p.lat != null && p.lng != null);
    if (withCoords.length === 0) return;
    if (withCoords.length === 1) {
      cameraRef.current?.flyTo([withCoords[0].lng!, withCoords[0].lat!], 800);
      return;
    }
    const lats = withCoords.map((p) => p.lat!);
    const lngs = withCoords.map((p) => p.lng!);
    cameraRef.current?.fitBounds(
      [Math.max(...lngs), Math.max(...lats)],
      [Math.min(...lngs), Math.min(...lats)],
      [80, 50, 220, 50],
      800,
    );
  }

  const selectPacket = useCallback(
    (packet: EmergencyPacket) => {
      setEqSelected(null);
      setSelected(packet);
      Animated.spring(cardAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 80,
        friction: 10,
      }).start();
      if (packet.lat != null && packet.lng != null) {
        cameraRef.current?.flyTo([packet.lng, packet.lat], 600);
      }
    },
    [cardAnim],
  );

  const deselectPacket = useCallback(() => {
    Animated.timing(cardAnim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(() => setSelected(null));
  }, [cardAnim]);

  const cardTranslateY = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [300, 0],
  });
  const eqCardTranslateY = eqCardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [300, 0],
  });
  const trayOpacity = trayAnim;
  const trayTranslateY = trayAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-8, 0],
  });

  const packetsWithCoords = packets.filter(
    (p) => p.lat != null && p.lng != null,
  );
  const noGpsCount = packets.length - packetsWithCoords.length;
  const eqVisible = layerVisibility["earthquakes"] ?? true;

  return (
    <View style={styles.container}>
      {/* ── Header ── */}
      <SafeAreaView edges={["top"]} style={styles.headerSafe}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Dashboard</Text>
            <View style={styles.liveRow}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>
                LIVE · {packets.length} reports
              </Text>
            </View>
          </View>
          <View style={styles.toggleGroup}>
            <TouchableOpacity
              style={[
                styles.toggleBtn,
                viewMode === "map" && styles.toggleBtnActive,
              ]}
              onPress={() => setViewMode("map")}
            >
              <Text
                style={[
                  styles.toggleBtnText,
                  viewMode === "map" && styles.toggleBtnTextActive,
                ]}
              >
                Map
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.toggleBtn,
                viewMode === "list" && styles.toggleBtnActive,
              ]}
              onPress={() => setViewMode("list")}
            >
              <Text
                style={[
                  styles.toggleBtnText,
                  viewMode === "list" && styles.toggleBtnTextActive,
                ]}
              >
                List
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      {loading ? (
        <ActivityIndicator color="#60a5fa" style={{ flex: 1 }} />
      ) : viewMode === "list" ? (
        /* ── List ── */
        <FlatList
          data={packets}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => {
                setViewMode("map");
                selectPacket(item);
              }}
              activeOpacity={0.8}
            >
              <View style={styles.cardTop}>
                <Text style={styles.cardName} numberOfLines={1}>
                  {item.display_name ?? item.user_id.slice(0, 8)}
                </Text>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: statusColor(item.status) },
                  ]}
                >
                  <Text style={styles.badgeText}>{item.status}</Text>
                </View>
              </View>
              <View style={styles.cardMeta}>
                <Text style={styles.meta}>{item.connectivity_tier ?? "—"}</Text>
                <Text style={styles.meta}>×{item.delivery_attempts}</Text>
                <Text style={styles.meta}>{timeSince(item.delivered_at)}</Text>
                {item.lat != null && <Text style={styles.meta}>📍</Text>}
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>No emergency reports yet</Text>
          }
        />
      ) : (
        /* ── Map ── */
        <View style={styles.mapContainer}>
          <MapboxGL.MapView
            style={styles.map}
            styleURL={MapboxGL.StyleURL.Dark}
            onPress={() => {
              if (trayOpen) closeTray();
              if (selected) deselectPacket();
              if (eqSelected) deselectEarthquake();
            }}
          >
            <MapboxGL.Camera
              ref={cameraRef}
              defaultSettings={{ centerCoordinate: [0, 20], zoomLevel: 1 }}
            />

            {/* User location dot */}
            <MapboxGL.UserLocation visible />

            {/* ── Earthquake radius fills ──────────────────────────── */}
            {eqRadiusData && eqVisible && (
              <MapboxGL.ShapeSource id="earthquakes-radii" shape={eqRadiusData}>
                <MapboxGL.FillLayer
                  id="earthquakes-radii-fill"
                  style={{
                    fillColor: [
                      "step",
                      ["get", "mag"],
                      "#22c55e",
                      4,
                      "#eab308",
                      6,
                      "#ef4444",
                    ] as any,
                    fillOpacity: [
                      "step",
                      ["get", "depth"],
                      0.12,
                      70,
                      0.08,
                      300,
                      0.05,
                    ] as any,
                  }}
                />
                <MapboxGL.LineLayer
                  id="earthquakes-radii-outline"
                  style={{
                    lineColor: [
                      "step",
                      ["get", "mag"],
                      "#22c55e",
                      4,
                      "#eab308",
                      6,
                      "#ef4444",
                    ] as any,
                    lineOpacity: [
                      "step",
                      ["get", "depth"],
                      0.5,
                      70,
                      0.35,
                      300,
                      0.2,
                    ] as any,
                    lineWidth: 1,
                  }}
                />
              </MapboxGL.ShapeSource>
            )}

            {/* ── Earthquake epicenter dots ────────────────────────── */}
            {eqData && eqVisible && (
              <MapboxGL.ShapeSource
                id="earthquakes"
                shape={eqData}
                hitbox={{ width: 20, height: 20 }}
                onPress={(e) => {
                  const feature = e.features[0];
                  if (feature)
                    selectEarthquake(feature.properties as EqProperties);
                }}
              >
                <MapboxGL.CircleLayer
                  id="earthquakes-circles"
                  style={{
                    circleRadius: [
                      "max",
                      3,
                      ["*", 0.7, ["^", 10, ["*", 0.25, ["get", "mag"]]]],
                    ] as any,
                    circleColor: [
                      "step",
                      ["get", "mag"],
                      "#22c55e",
                      4,
                      "#eab308",
                      6,
                      "#ef4444",
                    ] as any,
                    circleOpacity: [
                      "step",
                      ["get", "depth"],
                      0.9,
                      70,
                      0.7,
                      300,
                      0.5,
                    ] as any,
                    circleStrokeWidth: 1.5,
                    circleStrokeColor: "rgba(0,0,0,0.5)",
                  }}
                />
              </MapboxGL.ShapeSource>
            )}

            {/* ── Emergency packet markers (unchanged) ────────────── */}
            {packetsWithCoords.map((packet) => (
              <MapboxGL.MarkerView
                key={`${packet.id}-${packet.status}`}
                coordinate={[packet.lng!, packet.lat!]}
              >
                <TouchableOpacity
                  style={[
                    styles.pin,
                    { backgroundColor: statusColor(packet.status) },
                    selected?.id === packet.id && styles.pinSelected,
                  ]}
                  onPress={() => selectPacket(packet)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.pinIcon}>
                    {packet.status === "DANGER"
                      ? "!"
                      : packet.status === "SAFE"
                        ? "✓"
                        : "?"}
                  </Text>
                </TouchableOpacity>
              </MapboxGL.MarkerView>
            ))}
          </MapboxGL.MapView>

          {/* ── No-GPS badge (top-left) ──────────────────────────────── */}
          {noGpsCount > 0 && (
            <View style={styles.noGpsBadge}>
              <Text style={styles.noGpsText}>+{noGpsCount} no GPS</Text>
            </View>
          )}

          {/* ── Layer tray button (top-right) ────────────────────────── */}
          <TouchableOpacity
            style={[styles.trayBtn, trayOpen && styles.trayBtnOpen]}
            onPress={trayOpen ? closeTray : openTray}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.trayBtnIcon, trayOpen && styles.trayBtnIconOpen]}
            >
              {trayOpen ? "✕" : "⊞"}
            </Text>
            <Text
              style={[styles.trayBtnLabel, trayOpen && styles.trayBtnLabelOpen]}
            >
              Layers
            </Text>
          </TouchableOpacity>

          {/* ── Layer tray panel ─────────────────────────────────────── */}
          {trayOpen && (
            <Animated.View
              style={[
                styles.trayPanel,
                {
                  opacity: trayOpacity,
                  transform: [{ translateY: trayTranslateY }],
                },
              ]}
            >
              <Text style={styles.trayPanelTitle}>MAP LAYERS</Text>
              {LAYER_CONFIGS.map((layer) => {
                const on = layerVisibility[layer.id] ?? true;
                return (
                  <TouchableOpacity
                    key={layer.id}
                    style={styles.trayRow}
                    onPress={() => toggleLayer(layer.id)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.trayRowDot,
                        { backgroundColor: on ? layer.color : "#334155" },
                      ]}
                    />
                    <Text
                      style={[
                        styles.trayRowLabel,
                        !on && styles.trayRowLabelOff,
                      ]}
                    >
                      {layer.label}
                    </Text>
                    {/* Toggle pill */}
                    <View
                      style={[
                        styles.trayPill,
                        on && {
                          backgroundColor: layer.color + "33",
                          borderColor: layer.color,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.trayPillKnob,
                          on && {
                            backgroundColor: layer.color,
                            marginLeft: "auto",
                          },
                        ]}
                      />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </Animated.View>
          )}

          {/* ── Locate button (bottom-right) ─────────────────────────── */}
          <TouchableOpacity
            style={styles.locateBtn}
            onPress={locateUser}
            activeOpacity={0.8}
            disabled={locating}
          >
            {locating ? (
              <ActivityIndicator size="small" color="#60a5fa" />
            ) : (
              <Ionicons name="location-sharp" size={22} color="#60a5fa" />
            )}
          </TouchableOpacity>

          {/* ── Earthquake detail card ──────────────────────────────── */}
          {eqSelected && (
            <Animated.View
              style={[
                styles.cardWrapper,
                { transform: [{ translateY: eqCardTranslateY }] },
              ]}
            >
              <EqCard eq={eqSelected} onClose={deselectEarthquake} />
            </Animated.View>
          )}

          {/* ── Packet detail card ──────────────────────────────────── */}
          {selected && (
            <Animated.View
              style={[
                styles.cardWrapper,
                { transform: [{ translateY: cardTranslateY }] },
              ]}
            >
              <PacketCard packet={selected} onClose={deselectPacket} />
            </Animated.View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },

  headerSafe: { backgroundColor: "#0f172a", zIndex: 10 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  title: { color: "#f8fafc", fontSize: 20, fontWeight: "700" },
  liveRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#22c55e" },
  liveText: { color: "#22c55e", fontSize: 12, fontWeight: "600" },
  toggleGroup: {
    flexDirection: "row",
    backgroundColor: "#1e293b",
    borderRadius: 10,
    padding: 3,
  },
  toggleBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  toggleBtnActive: { backgroundColor: "#334155" },
  toggleBtnText: { color: "#64748b", fontSize: 14, fontWeight: "600" },
  toggleBtnTextActive: { color: "#f1f5f9" },

  mapContainer: { flex: 1 },
  map: { flex: 1 },

  // ── No-GPS badge ────────────────────────────────────────────────────────
  noGpsBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  noGpsText: { color: "#94a3b8", fontSize: 12 },

  // ── Layer tray ──────────────────────────────────────────────────────────
  trayBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#334155",
    backgroundColor: "rgba(15,23,42,0.9)",
  },
  trayBtnOpen: {
    borderColor: "#60a5fa",
    backgroundColor: "rgba(96,165,250,0.12)",
  },
  trayBtnIcon: { fontSize: 16, color: "#64748b" },
  trayBtnIconOpen: { color: "#60a5fa" },
  trayBtnLabel: { fontSize: 13, fontWeight: "600", color: "#64748b" },
  trayBtnLabelOpen: { color: "#93c5fd" },

  trayPanel: {
    position: "absolute",
    top: 56,
    right: 12,
    width: 210,
    backgroundColor: "rgba(15,23,42,0.96)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1e293b",
    paddingVertical: 8,
    paddingHorizontal: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 12,
  },
  trayPanelTitle: {
    color: "#475569",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    paddingHorizontal: 12,
    paddingBottom: 6,
  },
  trayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  trayRowDot: { width: 9, height: 9, borderRadius: 5 },
  trayRowLabel: { flex: 1, color: "#e2e8f0", fontSize: 14, fontWeight: "500" },
  trayRowLabelOff: { color: "#475569" },

  // Simple two-state pill toggle
  trayPill: {
    width: 36,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#334155",
    backgroundColor: "rgba(51,65,85,0.4)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 3,
  },
  trayPillKnob: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#334155",
  },

  // ── Locate button ────────────────────────────────────────────────────────
  locateBtn: {
    position: "absolute",
    bottom: 32,
    left: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderWidth: 1,
    borderColor: "#334155",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
  },

  // ── Packet / EQ pins ────────────────────────────────────────────────────
  pin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2.5,
    borderColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.45,
    shadowRadius: 4,
    elevation: 5,
  },
  pinSelected: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 3,
    borderColor: "#f8fafc",
  },
  pinIcon: { color: "#fff", fontSize: 16, fontWeight: "800" },

  // ── Detail cards ─────────────────────────────────────────────────────────
  cardWrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  detailCard: {
    backgroundColor: "#1e293b",
    borderRadius: 20,
    padding: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  detailTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  detailName: {
    color: "#f1f5f9",
    fontSize: 17,
    fontWeight: "700",
    flexShrink: 1,
  },
  closeBtn: { color: "#475569", fontSize: 18, paddingLeft: 12 },
  badge: { borderRadius: 6, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  detailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 8,
  },
  detailItem: { minWidth: "45%", gap: 2 },
  detailLabel: {
    color: "#475569",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  detailValue: { color: "#cbd5e1", fontSize: 14 },
  detailNote: {
    color: "#64748b",
    fontSize: 13,
    fontStyle: "italic",
    marginTop: 6,
  },
  detailRelayed: { color: "#475569", fontSize: 12, marginTop: 4 },

  // ── List view ─────────────────────────────────────────────────────────────
  list: { paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8 },
  card: {
    backgroundColor: "#1e293b",
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  cardName: { color: "#f1f5f9", fontSize: 15, fontWeight: "600", flex: 1 },
  cardMeta: { flexDirection: "row", gap: 12 },
  meta: { color: "#64748b", fontSize: 13 },
  empty: { color: "#475569", fontSize: 15, textAlign: "center", marginTop: 60 },
});
