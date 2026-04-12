import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Linking,
} from "react-native";
import * as Location from "expo-location";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/lib/tokens";
import { chrome, radius, scaleFont, scaleSize, screenGutter, spacing } from "@/lib/design-system";
import {
  buildEarthquakeDetailModel,
  buildGdacsDetailModel,
  buildFireDetailModel,
  buildEonetDetailModel,
  getHazardColor,
  getHazardKindFromGdacsEventType,
  getHazardKindFromEonetCategory,
  timeSince,
  type HazardKind,
  type SelectionDetailModel,
} from "@/lib/hazardPresentation";

// ── Data sources (same as map) ─────────────────────────────────────────────
const USGS_URL =
  "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=now-24hours&minmagnitude=2.5";
const GDACS_URL =
  "https://www.gdacs.org/gdacsapi/api/Events/geteventlist/EVENTS4APP";
const EONET_URL =
  "https://eonet.gsfc.nasa.gov/api/v3/events/geojson?status=open&limit=200";
const FIRMS_SOURCE = "MODIS_NRT";

// ── Types ──────────────────────────────────────────────────────────────────
type FilterKey = "all" | "earthquake" | "disaster" | "wildfire" | "natural";

const NEARBY_RADIUS_KM = 500;

interface AlertItem {
  id: string;
  filterKey: FilterKey;
  hazardKind: HazardKind;
  title: string;
  subtitle: string;
  timeLabel: string;
  accent: string;
  sourceLabel: string;
  badge: string;
  model: SelectionDetailModel;
  lat: number | null;
  lng: number | null;
}

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "earthquake", label: "Earthquakes" },
  { key: "disaster", label: "Disasters" },
  { key: "wildfire", label: "Wildfires" },
  { key: "natural", label: "Natural" },
];

const HAZARD_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  earthquake: "pulse",
  tsunami: "water",
  flood: "water",
  storm: "thunderstorm",
  wildfire: "flame",
  volcano: "radio-button-on",
  drought: "sunny",
  unknown: "alert-circle",
};

function getHazardIcon(kind: HazardKind): keyof typeof Ionicons.glyphMap {
  return HAZARD_ICONS[kind] ?? "alert-circle";
}

// ── Data fetching ──────────────────────────────────────────────────────────
async function fetchEarthquakes(): Promise<AlertItem[]> {
  try {
    const res = await fetch(USGS_URL);
    if (!res.ok) return [];
    const json = await res.json();

    return (json.features as any[]).map((f: any, i: number) => {
      const props = f.properties;
      const coords = f.geometry?.coordinates ?? [];
      const depth = coords[2] ?? 0;
      const mag: number = props.mag ?? 0;
      const accent =
        mag >= 6
          ? "#ef4444"
          : mag >= 4
            ? "#f59e0b"
            : "#facc15";

      const eqLng: number | null =
        Array.isArray(coords) && coords[0] != null ? coords[0] : null;
      const eqLat: number | null =
        Array.isArray(coords) && coords[1] != null ? coords[1] : null;

      return {
        id: `eq-${f.id ?? i}`,
        filterKey: "earthquake" as FilterKey,
        hazardKind: "earthquake" as HazardKind,
        title: props.place ?? "Unknown location",
        subtitle: `Magnitude ${mag.toFixed(1)} · Depth ${depth.toFixed(0)} km`,
        timeLabel: timeSince(new Date(props.time).toISOString()),
        accent,
        sourceLabel: "USGS",
        badge: `M${mag.toFixed(1)}`,
        lat: eqLat,
        lng: eqLng,
        model: buildEarthquakeDetailModel({
          mag,
          place: props.place ?? "Unknown",
          depth,
          time: props.time,
        }),
      };
    });
  } catch {
    return [];
  }
}

async function fetchGdacs(): Promise<AlertItem[]> {
  try {
    const res = await fetch(GDACS_URL);
    if (!res.ok) return [];
    const json = await res.json();

    return (json.features as any[])
      .filter((f: any) => {
        const props = f.properties;
        const geomType = f.geometry?.type;
        return (
          geomType === "Point" &&
          props?.eventtype !== "EQ" &&
          props?.eventtype !== "WF"
        );
      })
      .slice(0, 80)
      .map((f: any, i: number) => {
        const props = f.properties ?? {};
        const hazardKind = getHazardKindFromGdacsEventType(props.eventtype);
        const accent = getHazardColor(hazardKind);
        const alertLevel = props.alertlevel ?? "";

        const gdacsCoords = f.geometry?.coordinates;
        const gdacsLng: number | null =
          Array.isArray(gdacsCoords) && gdacsCoords[0] != null
            ? gdacsCoords[0]
            : null;
        const gdacsLat: number | null =
          Array.isArray(gdacsCoords) && gdacsCoords[1] != null
            ? gdacsCoords[1]
            : null;

        return {
          id: `gdacs-${props.eventid ?? i}-${props.episodeid ?? i}`,
          filterKey: "disaster" as FilterKey,
          hazardKind,
          title: props.name ?? "Unnamed disaster",
          subtitle: props.country ?? props.eventtype ?? "Global",
          timeLabel: props.fromdate ? timeSince(props.fromdate) : "—",
          accent,
          sourceLabel: "GDACS",
          badge: alertLevel ? `Alert ${alertLevel}` : props.eventtype ?? "Event",
          lat: gdacsLat,
          lng: gdacsLng,
          model: buildGdacsDetailModel(props),
        };
      });
  } catch {
    return [];
  }
}

async function fetchWildfires(): Promise<AlertItem[]> {
  const mapKey = process.env.EXPO_PUBLIC_FIRMS_MAP_KEY;
  if (!mapKey) return [];

  try {
    const res = await fetch(
      `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${mapKey}/${FIRMS_SOURCE}/world/1`,
    );
    if (!res.ok) return [];
    const text = await res.text();
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return [];

    const headers = lines[0].split(",");

    return lines
      .slice(1)
      .map((line, i) => {
        const cols = line.split(",");
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = cols[idx] ?? "";
        });

        const confidence = parseFloat(row.confidence ?? "0");
        const frp = parseFloat(row.frp ?? "0");
        const brightness = parseFloat(row.brightness ?? row.bright_ti4 ?? "0");
        const accent = getHazardColor("wildfire");

        const fireLat = parseFloat(row.latitude ?? "");
        const fireLng = parseFloat(row.longitude ?? "");

        return {
          id: `fire-${i}`,
          filterKey: "wildfire" as FilterKey,
          hazardKind: "wildfire" as HazardKind,
          title: "Wildfire Hotspot",
          subtitle: `${row.satellite ?? "Satellite"} · ${row.acq_date ?? ""}`,
          timeLabel: row.acq_date ?? "—",
          accent,
          sourceLabel: "NASA FIRMS",
          badge: `${Math.round(confidence)}% conf`,
          lat: Number.isFinite(fireLat) ? fireLat : null,
          lng: Number.isFinite(fireLng) ? fireLng : null,
          model: buildFireDetailModel({
            acq_date: row.acq_date ?? "",
            acq_time: row.acq_time ?? "",
            brightness,
            confidence,
            frp,
            satellite: row.satellite,
            daynight: row.daynight,
          }),
        };
      })
      .sort((a, b) => 0) // already sorted by FIRMS
      .slice(0, 200);
  } catch {
    return [];
  }
}

async function fetchEonet(): Promise<AlertItem[]> {
  try {
    const res = await fetch(EONET_URL);
    if (!res.ok) return [];
    const json = await res.json();

    return (json.features as any[])
      .filter((f: any) => {
        const geomType = f.geometry?.type;
        const categories = f.properties?.categories ?? [];
        const catId = categories[0]?.id;
        return (
          (geomType === "Point" ||
            geomType === "Polygon" ||
            geomType === "MultiPolygon") &&
          catId !== "wildfires" &&
          catId !== "earthquakes"
        );
      })
      .slice(0, 120)
      .map((f: any, i: number) => {
        const props = f.properties ?? {};
        const categories = props.categories ?? [];
        const primaryCategory = categories[0] ?? {};
        const hazardKind = getHazardKindFromEonetCategory(primaryCategory.id);
        const accent = getHazardColor(hazardKind);
        const sources = props.sources ?? [];

        const eonetCoords = f.geometry?.coordinates;
        let eonetLat: number | null = null;
        let eonetLng: number | null = null;
        if (f.geometry?.type === "Point" && Array.isArray(eonetCoords)) {
          eonetLng = eonetCoords[0] ?? null;
          eonetLat = eonetCoords[1] ?? null;
        }

        return {
          id: `eonet-${props.id ?? i}`,
          filterKey: "natural" as FilterKey,
          hazardKind,
          title: props.title ?? "Natural Event",
          subtitle: primaryCategory.title ?? "Natural Event",
          timeLabel: props.geometryDate
            ? timeSince(props.geometryDate)
            : "Active",
          accent,
          sourceLabel: "NASA EONET",
          badge: primaryCategory.title ?? "Event",
          lat: eonetLat,
          lng: eonetLng,
          model: buildEonetDetailModel({
            categoryLabel: primaryCategory.title,
            description: props.description,
            geometryDate: props.geometryDate,
            hazardKind,
            sourceLabel: sources[0]?.id,
            title: props.title,
          }),
        };
      });
  } catch {
    return [];
  }
}

// ── Alert card ─────────────────────────────────────────────────────────────
function AlertCard({
  item,
  onPress,
  expanded,
}: {
  item: AlertItem;
  onPress: () => void;
  expanded: boolean;
}) {
  const theme = useTheme();
  const icon = getHazardIcon(item.hazardKind);

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: expanded ? `${item.accent}55` : theme.borderSubtle,
          borderLeftColor: item.accent,
          borderLeftWidth: 3,
        },
      ]}
    >
      <View style={styles.cardTop}>
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: `${item.accent}18` },
          ]}
        >
          <Ionicons name={icon} size={scaleSize(16)} color={item.accent} />
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardTitleRow}>
            <Text
              style={[styles.cardTitle, { color: theme.textPrimary }]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            <Text style={[styles.cardTime, { color: theme.textDisabled }]}>
              {item.timeLabel}
            </Text>
          </View>
          <Text
            style={[styles.cardSubtitle, { color: theme.textMuted }]}
            numberOfLines={1}
          >
            {item.subtitle}
          </Text>
        </View>
      </View>

      <View style={styles.cardMeta}>
        <View
          style={[
            styles.badge,
            {
              backgroundColor: `${item.accent}18`,
              borderColor: `${item.accent}40`,
            },
          ]}
        >
          <Text style={[styles.badgeText, { color: item.accent }]}>
            {item.badge}
          </Text>
        </View>
        <View
          style={[
            styles.badge,
            {
              backgroundColor: theme.surfaceHigh,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          <Text style={[styles.badgeText, { color: theme.textDisabled }]}>
            {item.sourceLabel}
          </Text>
        </View>

        <View style={styles.cardChevron}>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={scaleSize(12)}
            color={theme.textDisabled}
          />
        </View>
      </View>

      {expanded ? <AlertDetail model={item.model} /> : null}
    </TouchableOpacity>
  );
}

// ── Inline detail panel ────────────────────────────────────────────────────
function AlertDetail({ model }: { model: SelectionDetailModel }) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.detailPanel,
        {
          borderTopColor: theme.borderSubtle,
          backgroundColor: theme.surfaceLow,
        },
      ]}
    >
      {model.summary ? (
        <Text style={[styles.detailSummary, { color: theme.textMuted }]}>
          {model.summary}
        </Text>
      ) : null}

      <View style={styles.detailGrid}>
        {model.fields.map((field) => (
          <View
            key={field.label}
            style={[
              styles.detailField,
              {
                backgroundColor: theme.surfaceHigh,
                borderColor: field.accent
                  ? `${field.accent}40`
                  : theme.borderSubtle,
              },
            ]}
          >
            <Text style={[styles.detailLabel, { color: theme.textDisabled }]}>
              {field.label}
            </Text>
            <Text
              style={[
                field.emphasis ? styles.detailValueBold : styles.detailValue,
                {
                  color: field.accent
                    ? field.accent
                    : field.emphasis
                      ? theme.textPrimary
                      : theme.textSecondary,
                },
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
          style={[
            styles.detailLink,
            {
              backgroundColor: theme.primarySubtle,
              borderColor: "rgba(106,178,255,0.25)",
            },
          ]}
        >
          <Ionicons name="open-outline" size={scaleSize(13)} color={theme.primary} />
          <Text style={[styles.detailLinkText, { color: theme.primary }]}>
            {model.link.label}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// ── Main screen ────────────────────────────────────────────────────────────
export default function AlertsScreen() {
  const theme = useTheme();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [nearbyOnly, setNearbyOnly] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const [quakes, disasters, fires, natural] = await Promise.all([
        fetchEarthquakes(),
        fetchGdacs(),
        fetchWildfires(),
        fetchEonet(),
      ]);
      setAlerts([...quakes, ...disasters, ...fires, ...natural]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  const toggleNearby = useCallback(async () => {
    if (nearbyOnly) {
      setNearbyOnly(false);
      return;
    }

    if (userLocation) {
      setNearbyOnly(true);
      return;
    }

    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLocating(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setUserLocation({
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
      });
      setNearbyOnly(true);
    } finally {
      setLocating(false);
    }
  }, [nearbyOnly, userLocation]);

  const filtered = useMemo(() => {
    let items = alerts;

    if (filter !== "all") {
      items = items.filter((a) => a.filterKey === filter);
    }

    if (nearbyOnly && userLocation) {
      items = items.filter((a) => {
        if (a.lat == null || a.lng == null) return false;
        return (
          haversineKm(userLocation.lat, userLocation.lng, a.lat, a.lng) <=
          NEARBY_RADIUS_KM
        );
      });
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.subtitle.toLowerCase().includes(q) ||
          a.sourceLabel.toLowerCase().includes(q) ||
          a.badge.toLowerCase().includes(q),
      );
    }

    return items;
  }, [alerts, filter, nearbyOnly, userLocation, search]);

  const counts = useMemo(() => {
    const result: Record<FilterKey, number> = {
      all: alerts.length,
      earthquake: 0,
      disaster: 0,
      wildfire: 0,
      natural: 0,
    };
    for (const a of alerts) {
      result[a.filterKey] = (result[a.filterKey] ?? 0) + 1;
    }
    return result;
  }, [alerts]);

  function toggleExpand(id: string) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.borderSubtle }]}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Alerts
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            {loading
              ? "Fetching live data..."
              : nearbyOnly
                ? `${filtered.length} within ${NEARBY_RADIUS_KM} km`
                : `${filtered.length} active alert${filtered.length !== 1 ? "s" : ""}`}
          </Text>
        </View>

        <View style={styles.headerButtons}>
          <TouchableOpacity
            onPress={() => void toggleNearby()}
            style={[
              styles.refreshBtn,
              {
                backgroundColor: nearbyOnly
                  ? theme.primary
                  : theme.surface,
                borderColor: nearbyOnly ? theme.primary : theme.borderSubtle,
              },
            ]}
            disabled={locating}
          >
            {locating ? (
              <ActivityIndicator size="small" color={nearbyOnly ? "#fff" : theme.primary} />
            ) : (
              <Ionicons
                name="location"
                size={scaleSize(16)}
                color={nearbyOnly ? "#fff" : theme.primary}
              />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => void loadAlerts()}
            style={[
              styles.refreshBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSubtle,
              },
            ]}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <Ionicons name="refresh" size={scaleSize(16)} color={theme.primary} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Search bar */}
      <View style={[styles.searchWrap, { paddingHorizontal: screenGutter }]}>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          <Ionicons name="search" size={scaleSize(15)} color={theme.textDisabled} />
          <TextInput
            style={[styles.searchInput, { color: theme.textPrimary }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Search alerts…"
            placeholderTextColor={theme.textDisabled}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={scaleSize(15)} color={theme.textDisabled} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Filter chips */}
      <View style={styles.filterRow}>
        <FlatList
          horizontal
          data={FILTER_OPTIONS}
          keyExtractor={(item) => item.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContent}
          renderItem={({ item }) => {
            const active = filter === item.key;
            return (
              <TouchableOpacity
                onPress={() => setFilter(item.key)}
                activeOpacity={0.8}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active
                      ? theme.primary
                      : theme.surface,
                    borderColor: active
                      ? theme.primary
                      : theme.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? "#fff" : theme.textMuted },
                  ]}
                >
                  {item.label}
                </Text>
                <View
                  style={[
                    styles.filterCount,
                    {
                      backgroundColor: active
                        ? "rgba(255,255,255,0.22)"
                        : theme.surfaceHigh,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterCountText,
                      { color: active ? "#fff" : theme.textDisabled },
                    ]}
                  >
                    {counts[item.key] ?? 0}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* List */}
      {loading && alerts.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.textMuted }]}>
            Loading alerts from live feeds…
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons
                name="checkmark-circle-outline"
                size={scaleSize(32)}
                color={theme.textDisabled}
              />
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                No alerts match your filter
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <AlertCard
              item={item}
              onPress={() => toggleExpand(item.id)}
              expanded={expandedId === item.id}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: screenGutter,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
  },
  headerText: {
    flex: 1,
    gap: scaleSize(2),
  },
  title: {
    fontSize: scaleFont(15),
    lineHeight: scaleFont(15),
    fontWeight: "800",
    letterSpacing: scaleSize(0.8),
    textTransform: "uppercase",
  },
  subtitle: {
    fontSize: scaleFont(12),
    lineHeight: scaleFont(16),
  },
  headerButtons: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  refreshBtn: {
    width: scaleSize(35),
    height: scaleSize(35),
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  searchWrap: {
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: spacing.sm,
    paddingVertical: scaleSize(10),
  },
  searchInput: {
    flex: 1,
    fontSize: scaleFont(13),
    lineHeight: scaleFont(16),
  },
  filterRow: {
    marginBottom: spacing.sm,
  },
  filterContent: {
    paddingHorizontal: screenGutter,
    gap: spacing.xs,
    flexDirection: "row",
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(5),
    borderRadius: radius.pill,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: scaleSize(10),
    paddingVertical: scaleSize(6),
  },
  filterChipText: {
    fontSize: scaleFont(11),
    fontWeight: "700",
    letterSpacing: scaleSize(0.3),
  },
  filterCount: {
    borderRadius: radius.pill,
    paddingHorizontal: scaleSize(5),
    paddingVertical: scaleSize(1),
    minWidth: scaleSize(18),
    alignItems: "center",
  },
  filterCountText: {
    fontSize: scaleFont(9),
    fontWeight: "800",
  },
  listContent: {
    paddingHorizontal: screenGutter,
    paddingBottom: scaleSize(96),
    paddingTop: scaleSize(25),
    gap: spacing.md,
  },
  card: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: spacing.xs,
    ...chrome.ambientShadow,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  iconWrap: {
    width: scaleSize(34),
    height: scaleSize(34),
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    gap: scaleSize(3),
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.xs,
  },
  cardTitle: {
    flex: 1,
    fontSize: scaleFont(13),
    lineHeight: scaleFont(16),
    fontWeight: "700",
  },
  cardTime: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(12),
    fontWeight: "600",
    flexShrink: 0,
  },
  cardSubtitle: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(14),
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    flexWrap: "wrap",
  },
  badge: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: scaleSize(7),
    paddingVertical: scaleSize(3),
  },
  badgeText: {
    fontSize: scaleFont(9),
    fontWeight: "800",
    letterSpacing: scaleSize(0.4),
    textTransform: "uppercase",
  },
  cardChevron: {
    marginLeft: "auto",
  },
  detailPanel: {
    marginTop: spacing.xs,
    borderTopWidth: 1,
    paddingTop: spacing.sm,
    gap: spacing.sm,
    borderRadius: radius.sm,
  },
  detailSummary: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(15),
  },
  detailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  detailField: {
    borderRadius: radius.sm,
    borderWidth: 1,
    padding: spacing.xs,
    minWidth: "47%",
    flex: 1,
    gap: scaleSize(2),
  },
  detailLabel: {
    fontSize: scaleFont(9),
    fontWeight: "800",
    letterSpacing: scaleSize(0.5),
    textTransform: "uppercase",
  },
  detailValue: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(14),
    fontWeight: "500",
  },
  detailValueBold: {
    fontSize: scaleFont(12),
    lineHeight: scaleFont(15),
    fontWeight: "800",
  },
  detailLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(6),
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: scaleSize(8),
    alignSelf: "flex-start",
  },
  detailLinkText: {
    fontSize: scaleFont(11),
    fontWeight: "700",
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  loadingText: {
    fontSize: scaleFont(12),
    lineHeight: scaleFont(16),
  },
  emptyWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: scaleSize(64),
    gap: spacing.sm,
  },
  emptyText: {
    fontSize: scaleFont(13),
    lineHeight: scaleFont(18),
  },
});
