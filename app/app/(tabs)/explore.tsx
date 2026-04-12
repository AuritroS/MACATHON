import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Animated,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MapboxGL from "@rnmapbox/maps";
import { Ionicons } from "@expo/vector-icons";
import type * as GeoJSON from "geojson";
import { supabase } from "@/lib/supabase";
import { darkTheme, useTheme } from "@/lib/tokens";
import { chrome, radius, scaleFont, scaleSize, screenGutter, spacing, typography } from "@/lib/design-system";
import { getContacts } from "@/lib/contacts-store";
import { getLocalProfile } from "@/lib/profile-store";
import {
  buildEarthquakeDetailModel,
  buildEonetDetailModel,
  buildFireDetailModel,
  buildGdacsDetailModel,
  getHazardColor,
  getHazardKindFromEonetCategory,
  getHazardKindFromGdacsEventType,
  statusColor,
  timeSince,
  type HazardKind,
  type SelectionDetailModel,
} from "@/lib/hazardPresentation";

MapboxGL.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? "");

const USGS_URL =
  "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=now-24hours&minmagnitude=2.5";
const GDACS_URL =
  "https://www.gdacs.org/gdacsapi/api/Events/geteventlist/EVENTS4APP";
const FIRMS_SOURCE = "MODIS_NRT";
const EONET_URL =
  "https://eonet.gsfc.nasa.gov/api/v3/events/geojson?status=open&limit=200";
const MIN_ZOOM_EQ_RADII = 1.5;
const MIN_ZOOM_GDACS = 1.5;
const MIN_ZOOM_EONET_AREAS = 1.5;
const MIN_ZOOM_EONET_POINTS = 1.5;
const MIN_ZOOM_FIRMS = 1.5;
const MAX_GDACS_EVENTS = 80;
const MAX_EONET_EVENTS = 120;
const BUSHEHR_COORDS: [number, number] = [50.8385, 28.9184];
const BEHBAHAN_COORDS: [number, number] = [50.2417, 30.5959];
const DEFAULT_WEB_CENTER: [number, number] = [
  (BUSHEHR_COORDS[0] + BEHBAHAN_COORDS[0]) / 2,
  (BUSHEHR_COORDS[1] + BEHBAHAN_COORDS[1]) / 2,
];
const DEFAULT_WEB_ZOOM = 7.1;

// ── Layer registry ────────────────────────────────────────────────────────
// Add future layers here; the tray renders rows automatically.
interface LayerConfig {
  id: string;
  label: string;
  color: string;
}
const LAYER_CONFIGS: LayerConfig[] = [
  { id: "earthquakes", label: "Earthquakes", color: "#f59e0b" },
  { id: "gdacs", label: "Global Disasters", color: "#ef4444" },
  { id: "wildfires", label: "Wildfires", color: "#ef4444" },
  { id: "eonet", label: "Natural Events", color: "#0ea5e9" },
];

const HAZARD_ICON_MAP: Record<string, keyof typeof Ionicons.glyphMap> = {
  earthquake: "pulse",
  tsunami: "water",
  flood: "water",
  storm: "thunderstorm",
  wildfire: "flame",
  volcano: "radio-button-on",
  drought: "sunny",
  unknown: "alert-circle",
};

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

interface GdacsProperties {
  eventtype?: string;
  eventid?: number;
  episodeid?: number;
  name?: string;
  country?: string;
  source?: string;
  alertlevel?: string;
  fromdate?: string;
  todate?: string;
  hazardKind?: HazardKind;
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

function filterPacketsForFriends(
  packets: EmergencyPacket[],
  allowedUserIds: Set<string>,
): EmergencyPacket[] {
  return packets.filter((packet) => allowedUserIds.has(packet.user_id));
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

function normalizeGdacsGeometry(
  input: GeoJSON.FeatureCollection | GeoJSON.Feature,
): GeoJSON.FeatureCollection | null {
  const features =
    input.type === "FeatureCollection" ? input.features : [input];

  const areaFeatures = features.filter((feature) => {
    const geometryType = feature.geometry?.type;
    return geometryType === "Polygon" || geometryType === "MultiPolygon";
  });

  if (areaFeatures.length === 0) return null;
  return { type: "FeatureCollection", features: areaFeatures };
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

function formatFriendLocation(packet: EmergencyPacket): string {
  if (packet.lat == null || packet.lng == null) return "No GPS";
  return `${packet.lat.toFixed(3)}, ${packet.lng.toFixed(3)}`;
}

function FriendTooltip({ packet }: { packet: EmergencyPacket }) {
  const accent = statusColor(packet.status);

  return (
    <View style={styles.friendTooltipWrap} pointerEvents="none">
      <View style={styles.friendTooltip}>
        <View style={styles.friendTooltipHeader}>
          <View style={styles.friendTooltipIdentity}>
            <View
              style={[
                styles.friendTooltipAvatar,
                { backgroundColor: `${accent}22` },
              ]}
            >
              <Ionicons name="person" size={scaleSize(16)} color={accent} />
            </View>
            <View style={styles.friendTooltipTitleBlock}>
              <Text style={styles.friendTooltipName} numberOfLines={1}>
                {packet.display_name ?? packet.user_id.slice(0, 8)}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.friendTooltipStatus,
              { backgroundColor: `${accent}20`, borderColor: `${accent}44` },
            ]}
          >
            <View
              style={[
                styles.friendTooltipStatusDot,
                { backgroundColor: accent },
              ]}
            />
            <Text style={[styles.friendTooltipStatusText, { color: accent }]}>
              {packet.status}
            </Text>
          </View>
        </View>

        {packet.note ? (
          <Text style={styles.friendTooltipNote} numberOfLines={3}>
            {packet.note}
          </Text>
        ) : null}

        <View style={styles.friendTooltipGrid}>
          <View style={styles.friendTooltipCard}>
            <Text style={styles.friendTooltipLabel}>Location</Text>
            <Text style={styles.friendTooltipValue}>
              {formatFriendLocation(packet)}
            </Text>
          </View>
          <View style={styles.friendTooltipCard}>
            <Text style={styles.friendTooltipLabel}>Updated</Text>
            <Text style={styles.friendTooltipValue}>
              {timeSince(packet.created_at)}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.friendTooltipArrow} />
    </View>
  );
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

function DetailSheet({
  model,
  onClose,
}: {
  model: SelectionDetailModel;
  onClose: () => void;
}) {
  return (
    <View
      style={[
        styles.detailCard,
        { borderTopWidth: 3, borderTopColor: model.hazardAccent },
      ]}
    >
      <View style={styles.detailHeader}>
        <View style={styles.detailTitleBlock}>
          <Text style={[styles.detailEyebrow, { color: model.hazardAccent }]}>
            {model.sourceLabel}
          </Text>
          <Text
            style={[
              styles.detailName,
              model.titleAccent ? { color: model.titleAccent } : null,
            ]}
            numberOfLines={2}
          >
            {model.title}
          </Text>
          {model.sourceDetail ? (
            <Text style={styles.detailSourceDetail}>{model.sourceDetail}</Text>
          ) : null}
        </View>
        <TouchableOpacity
          onPress={onClose}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.closeBtn}>✕</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.detailBadgeRow}>
        <View
          style={[
            styles.softBadge,
            {
              backgroundColor: `${model.hazardAccent}22`,
              borderColor: `${model.hazardAccent}44`,
            },
          ]}
        >
          <View
            style={[
              styles.softBadgeDot,
              { backgroundColor: model.hazardAccent },
            ]}
          />
          <Text style={[styles.softBadgeText, { color: model.hazardAccent }]}>
            {model.hazardLabel}
          </Text>
        </View>
      </View>

      {model.summary ? (
        <Text style={styles.detailSummary}>{model.summary}</Text>
      ) : null}

      <View style={styles.detailGrid}>
        {model.fields.map((field) => (
          <View
            key={field.label}
            style={[
              styles.detailFieldCard,
              field.accent ? { borderColor: `${field.accent}44` } : null,
            ]}
          >
            <Text style={styles.detailLabel}>{field.label}</Text>
            <Text
              style={[
                field.emphasis ? styles.detailValueHero : styles.detailValue,
                field.accent ? { color: field.accent } : null,
              ]}
            >
              {field.value}
            </Text>
          </View>
        ))}
      </View>

      {model.link ? (
        <TouchableOpacity
          onPress={() => void Linking.openURL(model.link!.href)}
        >
          <Text style={styles.detailLink}>{model.link.label}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export default function DashboardScreen() {
  const theme = useTheme();
  const [packets, setPackets] = useState<EmergencyPacket[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [selected, setSelected] = useState<EmergencyPacket | null>(null);
  const cameraRef = useRef<MapboxGL.Camera>(null);
  const detailAnim = useRef(new Animated.Value(0)).current;
  const closingRef = useRef(false);
  const allowedUserIdsRef = useRef<Set<string>>(new Set());

  // ── Earthquake data ───────────────────────────────────────────────────
  const [eqData, setEqData] = useState<GeoJSON.FeatureCollection | null>(null);
  const [eqRadiusData, setEqRadiusData] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [eqSelected, setEqSelected] = useState<EqProperties | null>(null);
  const gdacsGeometryCacheRef = useRef<
    Record<string, GeoJSON.FeatureCollection | null>
  >({});
  const [gdacsData, setGdacsData] = useState<GeoJSON.FeatureCollection | null>(
    null,
  );
  const [gdacsSelected, setGdacsSelected] = useState<GdacsProperties | null>(
    null,
  );
  const [gdacsGeometryData, setGdacsGeometryData] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [gdacsGeometryKey, setGdacsGeometryKey] = useState<string | null>(null);
  const [gdacsGeometryColor, setGdacsGeometryColor] = useState<string | null>(
    null,
  );
  const [fireData, setFireData] = useState<GeoJSON.FeatureCollection | null>(
    null,
  );
  const [fireSelected, setFireSelected] = useState<FireProperties | null>(null);
  const [eonetPointData, setEonetPointData] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [eonetAreaData, setEonetAreaData] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [eonetSelected, setEonetSelected] = useState<EonetProperties | null>(
    null,
  );
  const [mapZoom, setMapZoom] = useState(1.5);

  // ── Layer tray ────────────────────────────────────────────────────────
  // Keyed by LayerConfig.id — extend LAYER_CONFIGS above to add more layers.
  const [layerVisibility, setLayerVisibility] = useState<
    Record<string, boolean>
  >(() => Object.fromEntries(LAYER_CONFIGS.map((l) => [l.id, true])));
  const [trayOpen, setTrayOpen] = useState(false);
  const trayAnim = useRef(new Animated.Value(0)).current;

  const openTray = useCallback(() => {
    clearDetailSelection();
    setTrayOpen(true);
    Animated.timing(trayAnim, {
      toValue: 1,
      duration: 160,
      useNativeDriver: true,
    }).start();
  }, [clearDetailSelection, trayAnim]);

  const closeTray = useCallback(() => {
    Animated.timing(trayAnim, {
      toValue: 0,
      duration: 120,
      useNativeDriver: true,
    }).start(() => setTrayOpen(false));
  }, [trayAnim]);

  function toggleLayer(id: string) {
    setLayerVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
    if (id === "earthquakes" && eqSelected) clearDetailSelection();
    if (id === "gdacs") {
      if (gdacsSelected) clearDetailSelection();
      setGdacsGeometryData(null);
      setGdacsGeometryKey(null);
      setGdacsGeometryColor(null);
    }
    if (id === "wildfires" && fireSelected) clearDetailSelection();
    if (id === "eonet" && eonetSelected) clearDetailSelection();
  }

  // ── Locate ────────────────────────────────────────────────────────────
  const [locating, setLocating] = useState(false);

  async function locateUser() {
    setLocating(true);
    try {
      cameraRef.current?.setCamera({
        centerCoordinate: DEFAULT_WEB_CENTER,
        zoomLevel: DEFAULT_WEB_ZOOM,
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

  useEffect(() => {
    async function fetchFires() {
      const mapKey = process.env.EXPO_PUBLIC_FIRMS_MAP_KEY;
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

  const showDetail = useCallback(() => {
    closingRef.current = false;
    detailAnim.stopAnimation();
    Animated.spring(detailAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 80,
      friction: 10,
    }).start();
  }, [detailAnim]);

  const clearDetailSelection = useCallback(() => {
    closingRef.current = true;
    Animated.timing(detailAnim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(() => {
      if (!closingRef.current) return;
      setSelected(null);
      setEqSelected(null);
      setGdacsSelected(null);
      setFireSelected(null);
      setEonetSelected(null);
    });
  }, [detailAnim]);

  const selectEarthquake = useCallback(
    (props: EqProperties) => {
      closeTray();
      setSelected(null);
      setGdacsSelected(null);
      setFireSelected(null);
      setEonetSelected(null);
      setEqSelected(props);
      showDetail();
    },
    [closeTray, showDetail],
  );

  const selectGdacsEvent = useCallback(
    (event: GdacsProperties) => {
      closeTray();
      setSelected(null);
      setEqSelected(null);
      setFireSelected(null);
      setEonetSelected(null);
      setGdacsSelected(event);
      showDetail();
    },
    [closeTray, showDetail],
  );

  const selectFire = useCallback(
    (fire: FireProperties) => {
      closeTray();
      setSelected(null);
      setEqSelected(null);
      setGdacsSelected(null);
      setEonetSelected(null);
      setFireSelected(fire);
      showDetail();
    },
    [closeTray, showDetail],
  );

  const selectEonetEvent = useCallback(
    (event: EonetProperties) => {
      closeTray();
      setSelected(null);
      setEqSelected(null);
      setGdacsSelected(null);
      setFireSelected(null);
      setEonetSelected(event);
      showDetail();
    },
    [closeTray, showDetail],
  );

  // ── Supabase realtime ─────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    const profile = await getLocalProfile();
    if (!profile) {
      allowedUserIdsRef.current = new Set();
      setPackets([]);
      setSelected(null);
      setLoading(false);
      return;
    }

    const contacts = await getContacts(profile.id);
    const allowedUserIds = new Set(
      contacts
        .map((contact) => contact.profile.device_id)
        .filter((deviceId): deviceId is string => Boolean(deviceId)),
    );

    allowedUserIdsRef.current = allowedUserIds;

    if (allowedUserIds.size === 0) {
      setPackets([]);
      setSelected(null);
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from("emergency_packets")
      .select("*")
      .in("user_id", Array.from(allowedUserIds))
      .order("created_at", { ascending: false });

    if (data) {
      const filteredData = filterPacketsForFriends(data, allowedUserIds);
      setPackets(filteredData);
      setSelected((prev) =>
        prev && filteredData.some((packet) => packet.id === prev.id)
          ? prev
          : null,
      );
      setTimeout(() => fitToPackets(filteredData), 300);
    }
    setLoading(false);
  }, []);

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
            if (!allowedUserIdsRef.current.has(incoming.user_id)) return;
            setPackets((prev) => {
              const updated = [incoming, ...prev];
              if (incoming.lat != null && incoming.lng != null) {
                setTimeout(() => fitToPackets(updated), 150);
              }
              return updated;
            });
          } else if (payload.eventType === "UPDATE") {
            const incoming = payload.new as EmergencyPacket;
            if (!allowedUserIdsRef.current.has(incoming.user_id)) {
              setPackets((prev) => prev.filter((p) => p.id !== incoming.id));
              setSelected((prev) => (prev?.id === incoming.id ? null : prev));
              return;
            }
            setPackets((prev) =>
              prev.map((p) => (p.id === incoming.id ? incoming : p)),
            );
            setSelected((prev) => (prev?.id === incoming.id ? incoming : prev));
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
  }, [fetchAll]);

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
      closeTray();
      setEqSelected(null);
      setGdacsSelected(null);
      setFireSelected(null);
      setEonetSelected(null);
      setSelected((prev) => {
        if (prev?.id === packet.id) return null;
        if (packet.lat != null && packet.lng != null) {
          cameraRef.current?.flyTo([packet.lng, packet.lat], 600);
        }
        return packet;
      });
    },
    [closeTray],
  );
  const detailTranslateY = detailAnim.interpolate({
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
  const gdacsVisible = layerVisibility["gdacs"] ?? true;
  const fireVisible = layerVisibility["wildfires"] ?? true;
  const eonetVisible = layerVisibility["eonet"] ?? true;
  const activeDetailModel = eqSelected
    ? buildEarthquakeDetailModel(eqSelected)
    : gdacsSelected
      ? buildGdacsDetailModel(gdacsSelected)
      : fireSelected
        ? buildFireDetailModel(fireSelected)
        : eonetSelected
          ? buildEonetDetailModel(eonetSelected)
          : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <View style={styles.container}>
        {loading ? (
          <ActivityIndicator color={theme.primary} style={{ flex: 1 }} />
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
                  <View style={styles.cardIdentity}>
                    <View
                      style={[
                        styles.friendAvatar,
                        { backgroundColor: `${statusColor(item.status)}22` },
                      ]}
                    >
                      <Ionicons
                        name="person"
                        size={scaleSize(16)}
                        color={statusColor(item.status)}
                      />
                    </View>
                    <Text style={styles.cardName} numberOfLines={1}>
                      {item.display_name ?? item.user_id.slice(0, 8)}
                    </Text>
                  </View>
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
                  <Text style={styles.meta}>{formatFriendLocation(item)}</Text>
                  <Text style={styles.meta}>{timeSince(item.created_at)}</Text>
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <Text style={[styles.empty, { color: theme.textFaint }]}>
                No reports from your network
              </Text>
            }
          />
        ) : (
          /* ── Map ── */
          <View style={styles.mapContainer}>
            <MapboxGL.MapView
              style={styles.map}
              styleURL={MapboxGL.StyleURL.Dark}
              onCameraChanged={(state) => {
                const nextZoom = state.properties.zoom;
                if (typeof nextZoom === "number") {
                  setMapZoom(nextZoom);
                }
              }}
              onPress={() => {
                if (trayOpen) closeTray();
                if (activeDetailModel) clearDetailSelection();
              }}
            >
              <MapboxGL.Camera
                ref={cameraRef}
                defaultSettings={{
                  centerCoordinate: DEFAULT_WEB_CENTER,
                  zoomLevel: DEFAULT_WEB_ZOOM,
                }}
              />

              {/* User location dot */}
              <MapboxGL.UserLocation visible />

              {/* ── Earthquake radius fills ──────────────────────────── */}
              {eqRadiusData && eqVisible && mapZoom >= MIN_ZOOM_EQ_RADII && (
                <MapboxGL.ShapeSource
                  id="earthquakes-radii"
                  shape={eqRadiusData}
                >
                  <MapboxGL.FillLayer
                    id="earthquakes-radii-fill"
                    style={{
                      fillColor: [
                        "step",
                        ["get", "mag"],
                        "#facc15",
                        4,
                        "#f59e0b",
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
                        "#facc15",
                        4,
                        "#f59e0b",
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

              {gdacsGeometryData && gdacsVisible && (
                <MapboxGL.ShapeSource
                  id="gdacs-geometry"
                  shape={gdacsGeometryData}
                >
                  <MapboxGL.FillLayer
                    id="gdacs-geometry-fill"
                    style={{
                      fillColor:
                        gdacsGeometryColor ?? getHazardColor("unknown"),
                      fillOpacity: 0.18,
                    }}
                  />
                  <MapboxGL.LineLayer
                    id="gdacs-geometry-outline"
                    style={{
                      lineColor:
                        gdacsGeometryColor ?? getHazardColor("unknown"),
                      lineWidth: 2,
                      lineOpacity: 0.85,
                    }}
                  />
                </MapboxGL.ShapeSource>
              )}

              {gdacsData && gdacsVisible && mapZoom >= MIN_ZOOM_GDACS && (
                <MapboxGL.ShapeSource
                  id="gdacs-events"
                  shape={gdacsData}
                  hitbox={{ width: scaleSize(24), height: scaleSize(24) }}
                  onPress={(e) => {
                    const feature = e.features[0];
                    if (!feature) return;

                    const clickedProperties =
                      feature.properties as GdacsProperties;
                    const matchingFeature = gdacsData.features.find(
                      (candidate) => {
                        const candidateProps = candidate.properties as
                          | GdacsProperties
                          | undefined;
                        return (
                          candidateProps?.eventid ===
                            clickedProperties.eventid &&
                          candidateProps?.episodeid ===
                            clickedProperties.episodeid
                        );
                      },
                    );
                    const properties =
                      (matchingFeature?.properties as
                        | GdacsProperties
                        | undefined) ?? clickedProperties;
                    const hazardColor = getHazardColor(
                      getHazardKindFromGdacsEventType(properties.eventtype),
                    );

                    selectGdacsEvent(properties);
                    setGdacsGeometryColor(hazardColor);

                    const geometryKey = `${properties.eventtype ?? "unknown"}:${properties.eventid ?? "unknown"}:${properties.episodeid ?? "unknown"}`;
                    const geometryUrl = properties.url?.geometry;

                    if (gdacsGeometryKey === geometryKey && gdacsGeometryData) {
                      return;
                    }

                    const cachedGeometry =
                      gdacsGeometryCacheRef.current[geometryKey];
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

                          const normalized = normalizeGdacsGeometry(
                            json as GeoJSON.FeatureCollection | GeoJSON.Feature,
                          );
                          if (!normalized) return;

                          gdacsGeometryCacheRef.current[geometryKey] =
                            normalized;
                          setGdacsGeometryKey(geometryKey);
                          setGdacsGeometryData(normalized);
                        })
                        .catch(() => {
                          // Geometry is optional per event — ignore failures.
                        });
                    }
                  }}
                >
                  <MapboxGL.CircleLayer
                    id="gdacs-events-circles"
                    style={{
                      circleRadius: [
                        "match",
                        ["get", "alertlevel"],
                        "Red",
                        10,
                        "Orange",
                        8,
                        "Green",
                        6,
                        5,
                      ] as any,
                      circleColor: [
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
                      ] as any,
                      circleOpacity: 0.76,
                      circleStrokeWidth: 1.5,
                      circleStrokeColor: "rgba(15,23,42,0.9)",
                    }}
                  />
                </MapboxGL.ShapeSource>
              )}

              {fireData && fireVisible && mapZoom >= MIN_ZOOM_FIRMS && (
                <MapboxGL.ShapeSource
                  id="wildfire-firms"
                  shape={fireData}
                  hitbox={{ width: scaleSize(24), height: scaleSize(24) }}
                  onPress={(e) => {
                    const feature = e.features[0];
                    if (!feature) return;
                    selectFire(feature.properties as FireProperties);
                  }}
                >
                  <MapboxGL.CircleLayer
                    id="wildfire-hotspots"
                    style={{
                      circleRadius: [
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
                      ] as any,
                      circleColor: getHazardColor("wildfire"),
                      circleOpacity: [
                        "interpolate",
                        ["linear"],
                        ["get", "confidence"],
                        0,
                        0.32,
                        50,
                        0.5,
                        100,
                        0.72,
                      ] as any,
                      circleStrokeWidth: 1,
                      circleStrokeColor: "rgba(255,255,255,0.35)",
                    }}
                  />
                </MapboxGL.ShapeSource>
              )}

              {eonetAreaData &&
                eonetVisible &&
                mapZoom >= MIN_ZOOM_EONET_AREAS && (
                  <MapboxGL.ShapeSource id="eonet-areas" shape={eonetAreaData}>
                    <MapboxGL.FillLayer
                      id="eonet-events-areas"
                      style={{
                        fillColor: [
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
                        ] as any,
                        fillOpacity: 0.11,
                        fillOutlineColor: [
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
                        ] as any,
                      }}
                    />
                  </MapboxGL.ShapeSource>
                )}

              {eonetPointData &&
                eonetVisible &&
                mapZoom >= MIN_ZOOM_EONET_POINTS && (
                  <MapboxGL.ShapeSource
                    id="eonet-points"
                    shape={eonetPointData}
                    hitbox={{ width: scaleSize(22), height: scaleSize(22) }}
                    onPress={(e) => {
                      const feature = e.features[0];
                      if (!feature) return;
                      selectEonetEvent(feature.properties as EonetProperties);
                    }}
                  >
                    <MapboxGL.CircleLayer
                      id="eonet-events-points"
                      style={{
                        circleRadius: 5,
                        circleColor: [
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
                        ] as any,
                        circleOpacity: 0.68,
                        circleStrokeWidth: 1.2,
                        circleStrokeColor: "rgba(15,23,42,0.7)",
                      }}
                    />
                  </MapboxGL.ShapeSource>
                )}

              {/* ── Earthquake epicenter dots ────────────────────────── */}
              {eqData && eqVisible && (
                <MapboxGL.ShapeSource
                  id="earthquakes"
                  shape={eqData}
                  hitbox={{ width: scaleSize(20), height: scaleSize(20) }}
                  onPress={(e) => {
                    const feature = e.features[0];
                    if (feature) {
                      selectEarthquake(feature.properties as EqProperties);
                    }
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
                        "#facc15",
                        4,
                        "#f59e0b",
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

              {/* ── Hazard icon overlays ─────────────────────────────── */}
              {eqData && eqVisible && eqData.features.map((feature, i) => {
                const coords = (feature.geometry as GeoJSON.Point).coordinates;
                return (
                  <MapboxGL.MarkerView
                    key={`eq-icon-${i}`}
                    coordinate={[coords[0], coords[1]]}
                  >
                    <View pointerEvents="none" style={styles.hazardIconWrap}>
                      <Ionicons name="pulse" size={scaleSize(10)} color="#fff" />
                    </View>
                  </MapboxGL.MarkerView>
                );
              })}

              {gdacsData && gdacsVisible && mapZoom >= MIN_ZOOM_GDACS && gdacsData.features.map((feature, i) => {
                const coords = (feature.geometry as GeoJSON.Point).coordinates;
                const kind = (feature.properties as GdacsProperties)?.hazardKind ?? "unknown";
                return (
                  <MapboxGL.MarkerView
                    key={`gdacs-icon-${i}`}
                    coordinate={[coords[0], coords[1]]}
                  >
                    <View pointerEvents="none" style={styles.hazardIconWrap}>
                      <Ionicons
                        name={HAZARD_ICON_MAP[kind] ?? "alert-circle"}
                        size={scaleSize(9)}
                        color="#fff"
                      />
                    </View>
                  </MapboxGL.MarkerView>
                );
              })}

              {eonetPointData && eonetVisible && mapZoom >= MIN_ZOOM_EONET_POINTS && eonetPointData.features.map((feature, i) => {
                const coords = (feature.geometry as GeoJSON.Point).coordinates;
                const kind = (feature.properties as EonetProperties)?.hazardKind ?? "unknown";
                return (
                  <MapboxGL.MarkerView
                    key={`eonet-icon-${i}`}
                    coordinate={[coords[0], coords[1]]}
                  >
                    <View pointerEvents="none" style={styles.hazardIconWrap}>
                      <Ionicons
                        name={HAZARD_ICON_MAP[kind] ?? "alert-circle"}
                        size={scaleSize(9)}
                        color="#fff"
                      />
                    </View>
                  </MapboxGL.MarkerView>
                );
              })}

              {/* ── Emergency packet markers (unchanged) ────────────── */}
              {packetsWithCoords.map((packet) => (
                <MapboxGL.MarkerView
                  key={`${packet.id}-${packet.status}`}
                  coordinate={[packet.lng!, packet.lat!]}
                >
                  <View style={styles.friendMarkerWrap}>
                    {selected?.id === packet.id ? (
                      <FriendTooltip packet={packet} />
                    ) : null}
                    <TouchableOpacity
                      style={[
                        styles.pin,
                        { backgroundColor: statusColor(packet.status) },
                        selected?.id === packet.id && styles.pinSelected,
                      ]}
                      onPress={() => selectPacket(packet)}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="person" size={scaleSize(16)} color="#fff" />
                    </TouchableOpacity>
                  </View>
                </MapboxGL.MarkerView>
              ))}
            </MapboxGL.MapView>

            {/* ── No-GPS badge (top-left) ──────────────────────────────── */}
            {noGpsCount > 0 && (
              <View style={styles.noGpsBadge}>
                <Text style={styles.noGpsText}>+{noGpsCount} No GPS</Text>
              </View>
            )}

            {/* ── Layer tray button (right stack) ──────────────────────── */}
            <TouchableOpacity
              style={[styles.trayBtn, trayOpen && styles.trayBtnOpen]}
              onPress={trayOpen ? closeTray : openTray}
              activeOpacity={0.8}
            >
              <Ionicons
                name={trayOpen ? "close" : "layers-outline"}
                size={scaleSize(20)}
                color={trayOpen ? "#60a5fa" : "#cbd5e1"}
              />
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
                          { backgroundColor: on ? "#94a3b8" : "#334155" },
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
                            backgroundColor: "rgba(100,116,139,0.20)",
                            borderColor: "#64748b",
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.trayPillKnob,
                            on && {
                              backgroundColor: "#94a3b8",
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
                <Ionicons name="locate" size={scaleSize(20)} color="#cbd5e1" />
              )}
            </TouchableOpacity>

            {activeDetailModel && (
              <Animated.View
                style={[
                  styles.cardWrapper,
                  { transform: [{ translateY: detailTranslateY }] },
                ]}
              >
                <DetailSheet
                  model={activeDetailModel}
                  onClose={clearDetailSelection}
                />
              </Animated.View>
            )}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, backgroundColor: "#0c0e12" },

  mapContainer: { flex: 1 },
  map: { flex: 1 },
  mapTopSafe: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: scaleSize(12),
    paddingTop: scaleSize(4),
  },
  mapStatusPill: {
    alignSelf: "flex-start",
    minHeight: scaleSize(32),
    borderRadius: radius.md,
    backgroundColor: "rgba(7,9,13,0.84)",
    borderWidth: chrome.cardBorderWidth,
    borderColor: darkTheme.borderSubtle,
    paddingHorizontal: scaleSize(10),
    paddingVertical: scaleSize(7),
  },
  mapStatusLabel: {
    color: darkTheme.textFaint,
    ...typography.label,
    fontSize: scaleFont(7),
    marginBottom: scaleSize(2),
  },
  mapStatusValue: {
    color: darkTheme.textPrimary,
    ...typography.bodyStrong,
    fontSize: scaleFont(9),
    lineHeight: scaleFont(11),
  },

  // ── No-GPS badge ────────────────────────────────────────────────────────
  noGpsBadge: {
    position: "absolute",
    top: scaleSize(62),
    left: scaleSize(12),
    backgroundColor: "rgba(7,9,13,0.82)",
    borderRadius: radius.sm,
    paddingHorizontal: scaleSize(8),
    paddingVertical: scaleSize(4),
  },
  noGpsText: { color: darkTheme.textMuted, fontSize: scaleFont(10), fontWeight: "700" },

  // ── Layer tray ──────────────────────────────────────────────────────────
  trayBtn: {
    position: "absolute",
    right: scaleSize(14),
    bottom: scaleSize(108),
    width: scaleSize(36),
    height: scaleSize(36),
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(7,9,13,0.9)",
    borderWidth: chrome.cardBorderWidth,
    borderColor: darkTheme.borderSubtle,
  },
  trayBtnOpen: {
    borderColor: "rgba(106,178,255,0.45)",
    backgroundColor: "rgba(68,165,255,0.14)",
  },
  trayBtnIcon: { fontSize: scaleFont(16), color: "#64748b" },
  trayBtnIconOpen: { color: "#60a5fa" },
  trayBtnLabel: { fontSize: scaleFont(8), fontWeight: "600", color: darkTheme.textFaint },
  trayBtnLabelOpen: { color: "#93c5fd" },

  trayPanel: {
    position: "absolute",
    right: scaleSize(14),
    bottom: scaleSize(156),
    width: scaleSize(164),
    backgroundColor: "rgba(17,19,24,0.96)",
    borderRadius: radius.lg,
    borderWidth: chrome.cardBorderWidth,
    borderColor: darkTheme.borderSubtle,
    paddingVertical: scaleSize(6),
    paddingHorizontal: scaleSize(6),
    ...chrome.ambientShadow,
  },
  trayPanelTitle: {
    color: darkTheme.textFaint,
    ...typography.label,
    fontSize: scaleFont(10),
    paddingHorizontal: scaleSize(8),
    paddingVertical: scaleSize(4),
  },
  trayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(8),
    paddingHorizontal: scaleSize(8),
    paddingVertical: scaleSize(6),
  },
  trayRowDot: { width: scaleSize(5), height: scaleSize(5), borderRadius: scaleSize(5) },
  trayRowLabel: {
    flex: 1,
    color: darkTheme.textSecondary,
    fontSize: scaleFont(10),
    fontWeight: "500",
  },
  trayRowLabelOff: { color: darkTheme.textDisabled },

  trayPill: {
    width: scaleSize(30),
    height: scaleSize(15),
    borderRadius: scaleSize(10),
    borderWidth: 1,
    borderColor: darkTheme.border,
    backgroundColor: "rgba(51,65,85,0.4)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: scaleSize(2),
  },
  trayPillKnob: {
    width: scaleSize(10),
    height: scaleSize(10),
    borderRadius: scaleSize(5),
    backgroundColor: darkTheme.border,
  },

  // ── Locate button ────────────────────────────────────────────────────────
  locateBtn: {
    position: "absolute",
    right: scaleSize(14),
    bottom: scaleSize(64),
    width: scaleSize(36),
    height: scaleSize(36),
    borderRadius: radius.md,
    backgroundColor: "rgba(7,9,13,0.9)",
    borderWidth: chrome.cardBorderWidth,
    borderColor: darkTheme.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
  },

  // ── Packet / EQ pins ────────────────────────────────────────────────────
  pin: {
    width: scaleSize(34),
    height: scaleSize(34),
    borderRadius: scaleSize(17),
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2.5,
    borderColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: scaleSize(2) },
    shadowOpacity: 0.45,
    shadowRadius: scaleSize(4),
    elevation: scaleSize(5),
  },
  hazardIconWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  friendMarkerWrap: {
    position: "relative",
    width: scaleSize(42),
    height: scaleSize(42),
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  pinSelected: {
    width: scaleSize(42),
    height: scaleSize(42),
    borderRadius: scaleSize(21),
    borderWidth: 3,
    borderColor: "#f8fafc",
  },
  pinIcon: { color: "#fff", fontSize: scaleFont(13), fontWeight: "800" },
  friendTooltipWrap: {
    position: "absolute",
    bottom: scaleSize(52),
    alignItems: "center",
    zIndex: 1,
  },
  friendTooltip: {
    width: scaleSize(220),
    borderRadius: scaleSize(14),
    padding: scaleSize(10),
    backgroundColor: "rgba(15,23,42,0.96)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.18)",
    shadowColor: "#020617",
    shadowOffset: { width: 0, height: scaleSize(12) },
    shadowOpacity: 0.26,
    shadowRadius: scaleSize(18),
    elevation: scaleSize(8),
    gap: scaleSize(8),
  },
  friendTooltipArrow: {
    width: scaleSize(14),
    height: scaleSize(14),
    marginTop: scaleSize(-7),
    backgroundColor: "rgba(15,23,42,0.96)",
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(148,163,184,0.18)",
    transform: [{ rotate: "45deg" }],
  },
  friendTooltipHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: scaleSize(8),
  },
  friendTooltipIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(8),
    flex: 1,
  },
  friendTooltipAvatar: {
    width: scaleSize(28),
    height: scaleSize(28),
    borderRadius: scaleSize(14),
    alignItems: "center",
    justifyContent: "center",
  },
  friendTooltipTitleBlock: {
    flex: 1,
    gap: scaleSize(1),
  },
  friendTooltipEyebrow: {
    color: darkTheme.textDisabled,
    fontSize: scaleFont(7),
    fontWeight: "700",
    letterSpacing: scaleSize(0.6),
    textTransform: "uppercase",
  },
  friendTooltipName: {
    color: darkTheme.textPrimary,
    fontSize: scaleFont(12),
    fontWeight: "700",
  },
  friendTooltipStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(4),
    paddingHorizontal: scaleSize(6),
    paddingVertical: scaleSize(4),
    borderRadius: 999,
    borderWidth: 1,
  },
  friendTooltipStatusDot: {
    width: scaleSize(6),
    height: scaleSize(6),
    borderRadius: scaleSize(3),
  },
  friendTooltipStatusText: {
    fontSize: scaleFont(8),
    fontWeight: "800",
    letterSpacing: scaleSize(0.5),
  },
  friendTooltipNote: {
    color: darkTheme.textFaint,
    fontSize: scaleFont(10),
    lineHeight: scaleFont(13),
  },
  friendTooltipGrid: {
    flexDirection: "row",
    gap: scaleSize(6),
  },
  friendTooltipCard: {
    flex: 1,
    borderRadius: scaleSize(10),
    paddingHorizontal: scaleSize(8),
    paddingVertical: scaleSize(7),
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.12)",
    gap: scaleSize(2),
  },
  friendTooltipLabel: {
    color: darkTheme.textDisabled,
    fontSize: scaleFont(9),
    fontWeight: "700",
    letterSpacing: scaleSize(0.4),
    textTransform: "uppercase",
  },
  friendTooltipValue: {
    color: darkTheme.textSecondary,
    fontSize: scaleFont(10),
    fontWeight: "600",
  },

  // ── Detail cards ─────────────────────────────────────────────────────────
  cardWrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.sm,
    paddingBottom: scaleSize(50),
  },
  detailCard: {
    backgroundColor: "rgba(17,19,24,0.96)",
    borderRadius: radius.lg,
    paddingVertical: scaleSize(10),
    paddingHorizontal: scaleSize(18),
    ...chrome.ambientShadow,
  },
  detailHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: scaleSize(6),
  },
  detailTitleBlock: { flex: 1, gap: scaleSize(2) },
  // tier-3 metadata — barely visible
  detailEyebrow: {
    ...typography.label,
    fontSize: scaleFont(9),
  },
  detailSourceDetail: {
    color: darkTheme.textDisabled,
    fontSize: scaleFont(9),
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: scaleSize(0.4),
  },
  detailTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(8),
    flex: 1,
  },
  // tier-1 — primary info, clear and bold
  detailName: {
    color: darkTheme.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: "700",
    flexShrink: 1,
    lineHeight: scaleFont(16),
  },
  closeBtn: { color: darkTheme.textDisabled, fontSize: scaleFont(11), paddingLeft: scaleSize(8) },
  badge: { borderRadius: radius.sm, paddingHorizontal: scaleSize(6), paddingVertical: scaleSize(2) },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: scaleFont(10) },
  detailBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(4),
    marginBottom: scaleSize(4),
  },
  softBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(4),
    paddingHorizontal: scaleSize(6),
    paddingVertical: scaleSize(3),
    borderRadius: radius.pill,
    borderWidth: chrome.cardBorderWidth,
  },
  softBadgeDot: { width: scaleSize(6), height: scaleSize(6), borderRadius: scaleSize(3) },
  // tier-2 — hazard label pill
  softBadgeText: { fontSize: scaleFont(9), fontWeight: "600" },
  // tier-2 — body summary, readable but subordinate
  detailSummary: {
    color: darkTheme.textFaint,
    fontSize: scaleFont(10),
    lineHeight: scaleFont(14),
    marginBottom: scaleSize(4),
  },
  severityBadge: {
    marginLeft: "auto",
    paddingHorizontal: scaleSize(6),
    paddingVertical: scaleSize(4),
    borderRadius: 999,
    backgroundColor: "rgba(148,163,184,0.10)",
    borderWidth: 1,
    borderColor: "rgba(148,163,184,0.18)",
  },
  severityLabel: {
    color: "#475569",
    fontSize: scaleFont(7),
    fontWeight: "700",
    letterSpacing: scaleSize(0.5),
    textTransform: "uppercase",
  },
  severityValue: { color: "#e2e8f0", fontSize: scaleFont(8), fontWeight: "800" },
  detailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: scaleSize(4),
    marginTop: scaleSize(6),
    marginBottom: scaleSize(2),
    alignSelf: "stretch",
    justifyContent: "center",
    marginHorizontal: scaleSize(-8),
  },
  detailFieldCard: {
    width: "47%",
    borderRadius: radius.sm,
    paddingHorizontal: scaleSize(6),
    paddingVertical: scaleSize(5),
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: chrome.cardBorderWidth,
    borderColor: darkTheme.borderSubtle,
  },
  detailItem: { minWidth: "45%", gap: scaleSize(1) },
  detailItemWide: { width: "100%", gap: scaleSize(1) },
  // tier-3 — field labels, very muted
  detailLabel: {
    color: darkTheme.border,
    ...typography.label,
    fontSize: scaleFont(9),
    lineHeight: scaleFont(11),
    marginBottom: scaleSize(2),
  },
  // tier-2 — regular field values
  detailValue: { color: darkTheme.textMuted, fontSize: scaleFont(10), lineHeight: scaleFont(13) },
  // tier-1 — emphasized field values (magnitude, status)
  detailValueHero: {
    color: darkTheme.textPrimary,
    fontSize: scaleFont(11),
    fontWeight: "600",
  },
  detailValueStrong: {
    color: darkTheme.textSecondary,
    fontSize: scaleFont(8),
    fontWeight: "600",
  },
  detailNote: {
    color: darkTheme.textDisabled,
    fontSize: scaleFont(8),
    fontStyle: "italic",
    marginTop: scaleSize(4),
  },
  detailRelayed: { color: darkTheme.border, fontSize: scaleFont(7), marginTop: scaleSize(2) },
  detailLink: {
    marginTop: scaleSize(6),
    color: darkTheme.primary,
    fontSize: scaleFont(10),
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: scaleSize(0.5),
  },

  // ── List view ─────────────────────────────────────────────────────────────
  list: {
    paddingHorizontal: screenGutter,
    paddingBottom: spacing.xxl,
    paddingTop: spacing.xs,
  },
  card: {
    backgroundColor: darkTheme.surface,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    borderColor: darkTheme.borderSubtle,
    padding: spacing.md,
    marginBottom: scaleSize(8),
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: scaleSize(6),
  },
  cardIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(8),
    flex: 1,
    marginRight: scaleSize(10),
  },
  friendAvatar: {
    width: scaleSize(28),
    height: scaleSize(28),
    borderRadius: scaleSize(14),
    alignItems: "center",
    justifyContent: "center",
  },
  cardName: {
    color: darkTheme.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: "600",
    flex: 1,
  },
  cardMeta: { flexDirection: "row", gap: scaleSize(8) },
  meta: { color: darkTheme.textFaint, fontSize: scaleFont(11) },
  empty: { fontSize: scaleFont(13), textAlign: "center", marginTop: scaleSize(44) },
});
