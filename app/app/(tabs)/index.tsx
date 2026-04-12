import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { initOutbox, writeToOutbox, getUnsyncedCount } from "@/lib/outbox";
import {
  start as startConnectivity,
  getCurrentTier,
  getSimulatedTier,
  setSimulatedTier,
  subscribe,
  ConnectivityTier,
} from "@/lib/connectivity-manager";
import {
  buildPacket,
  type Severity,
  type TriageData,
} from "@/lib/packet-builder";
import { getLocalProfile } from "@/lib/profile-store";
import {
  startSyncWorker,
  flushOutbox,
  setSatelliteMode,
  getLastDelivery,
  subscribeDelivery,
  subscribeSyncStatus,
  setDemoFailureMode,
  getDemoFailureMode,
  getLastSyncStatus,
  DeliveryInfo,
  DemoFailureMode,
  SyncStatus,
} from "@/lib/sync-worker";
import { useTheme, statusColors, hazardColors } from "@/lib/tokens";
import {
  chrome,
  radius,
  scaleFont,
  scaleSize,
  screenGutter,
  spacing,
} from "@/lib/design-system";

type TransportMode = "direct" | "queued" | "offline";
type ConfirmationState = {
  kind: "SAFE" | "DANGER";
  message: string;
} | null;

const DEMO_FORCE_NETWORK_UNAVAILABLE = true;
const DEMO_FORCE_SEND_FAILURE = true;

const SEVERITIES: { key: Severity; label: string }[] = [
  { key: "low", label: "Low" },
  { key: "medium", label: "Medium" },
  { key: "high", label: "High" },
  { key: "critical", label: "Critical" },
];

const NETWORK_PRESETS: {
  key: "auto" | ConnectivityTier;
  label: string;
  description: string;
}[] = [
  {
    key: "auto",
    label: "Automatic",
    description: "Follow this phone's current connection.",
  },
  {
    key: "direct",
    label: "Connected",
    description: "Treat the device as fully connected.",
  },
  {
    key: "degraded",
    label: "Unstable",
    description: "Hold sending while the connection is weak.",
  },
  {
    key: "offline",
    label: "Offline",
    description: "Keep updates saved on this device.",
  },
];

const FAILURE_PRESETS: {
  key: DemoFailureMode;
  label: string;
  description: string;
}[] = [
  {
    key: "none",
    label: "Normal",
    description: "Send updates as usual.",
  },
  {
    key: "server_error",
    label: "Save Only",
    description: "Keep updates on this device after each retry.",
  },
  {
    key: "timeout",
    label: "Slow Response",
    description: "Simulate a slow send that does not complete.",
  },
];

function getNetworkLabel(tier: ConnectivityTier): {
  label: string;
  detail: string;
  accent: string;
  icon: keyof typeof Ionicons.glyphMap;
} {
  if (tier === "direct") {
    return {
      label: "Online",
      detail: "Connected. Ready to transmit.",
      accent: statusColors.SAFE,
      icon: "wifi",
    };
  }

  if (tier === "degraded") {
    return {
      label: "Unstable",
      detail: "Connection unstable. Delivery may be delayed.",
      accent: hazardColors.storm,
      icon: "warning",
    };
  }

  return {
    label: "Offline",
    detail: "No connection available. Updates will queue until restored.",
    accent: statusColors.DANGER,
    icon: "cloud-offline",
  };
}

function getTransportMode(
  tier: ConnectivityTier,
  unsyncedCount: number,
): {
  mode: TransportMode;
  label: string;
  detail: string;
  accent: string;
} {
  if (tier === "direct" && unsyncedCount === 0) {
    return {
      mode: "direct",
      label: "Direct",
      detail: "Transmitting directly to network.",
      accent: statusColors.SAFE,
    };
  }

  if (unsyncedCount > 0) {
    return {
      mode: "queued",
      label: "Queued",
      detail: "Updates queued locally pending connection.",
      accent: hazardColors.flood,
    };
  }

  return {
    mode: "offline",
    label: "Waiting",
    detail: "Awaiting connection.",
    accent: statusColors.DANGER,
  };
}

function formatDeliveryTime(delivery: DeliveryInfo | null): string {
  if (!delivery) return "No delivery yet";
  return new Date(delivery.deliveredAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EmergencyScreen() {
  const theme = useTheme();
  const [connTier, setConnTier] = useState<ConnectivityTier>(getCurrentTier());
  const [unsyncedCount, setUnsyncedCount] = useState(0);
  const [lastDelivery, setLastDelivery] = useState<DeliveryInfo | null>(
    getLastDelivery(),
  );
  const [simulatedTier, setSimulatedTierState] =
    useState<ConnectivityTier | null>(getSimulatedTier());
  const [demoFailureMode, setDemoFailureModeState] =
    useState<DemoFailureMode>(getDemoFailureMode());
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(
    getLastSyncStatus(),
  );
  const [sendingKind, setSendingKind] = useState<"SAFE" | "DANGER" | null>(
    null,
  );
  const [confirmation, setConfirmation] = useState<ConfirmationState>(null);
  const [triageOpen, setTriageOpen] = useState(false);
  const [demoControlsOpen, setDemoControlsOpen] = useState(false);
  const [isTrapped, setIsTrapped] = useState(false);
  const [needsMedical, setNeedsMedical] = useState(false);
  const [canMove, setCanMove] = useState(true);
  const [peopleCount, setPeopleCount] = useState(1);
  const [severity, setSeverity] = useState<Severity>("high");
  const [note, setNote] = useState("");
  const initialized = useRef(false);
  const confirmationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const refreshCount = useCallback(async () => {
    const count = await getUnsyncedCount();
    setUnsyncedCount(count);
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    initOutbox().then(() => {
      startConnectivity();
      startSyncWorker();
      setSatelliteMode(false);
      if (DEMO_FORCE_NETWORK_UNAVAILABLE) {
        setSimulatedTierState("offline");
        setSimulatedTier("offline");
      }
      if (DEMO_FORCE_SEND_FAILURE) {
        setDemoFailureModeState("server_error");
        setDemoFailureMode("server_error");
      }
      refreshCount();
    });

    const unsubTier = subscribe((newTier) => {
      setConnTier(newTier);
      refreshCount();
    });

    const unsubDelivery = subscribeDelivery((info) => {
      setLastDelivery(info);
      refreshCount();
    });
    const unsubSyncStatus = subscribeSyncStatus((info) => {
      setSyncStatus(info);
    });

    const countInterval = setInterval(refreshCount, 2000);

    return () => {
      unsubTier();
      unsubDelivery();
      unsubSyncStatus();
      clearInterval(countInterval);
      if (confirmationTimerRef.current) {
        clearTimeout(confirmationTimerRef.current);
      }
    };
  }, [refreshCount]);

  const showConfirmation = useCallback(
    (kind: "SAFE" | "DANGER", message: string) => {
      setConfirmation({ kind, message });
      if (confirmationTimerRef.current) {
        clearTimeout(confirmationTimerRef.current);
      }
      confirmationTimerRef.current = setTimeout(() => {
        setConfirmation(null);
      }, 2800);
    },
    [],
  );

  const queueStatus = useCallback(
    async (status: "SAFE" | "DANGER") => {
      if (sendingKind) return;

      const profile = await getLocalProfile();
      setSendingKind(status);

      try {
        const triage: TriageData | undefined =
          status === "DANGER"
            ? {
                needs_medical: needsMedical,
                is_trapped: isTrapped,
                can_move: canMove,
                people_count: peopleCount,
                severity,
              }
            : undefined;

        const packet = await buildPacket({
          status,
          displayName: profile?.display_name ?? undefined,
          note: note.trim() || undefined,
          triage,
        });

        await writeToOutbox(packet as unknown as Record<string, unknown>);
        await refreshCount();
        void flushOutbox();

        showConfirmation(
          status,
          DEMO_FORCE_NETWORK_UNAVAILABLE || connTier !== "direct"
            ? status === "DANGER"
              ? "Network unavailable. SOS saved on this device for demo mode."
              : "Network unavailable. Safe update saved on this device for demo mode."
            : status === "DANGER"
              ? "SOS signal sent. Triage details attached."
              : "Safe status update sent.",
        );
      } catch (error) {
        console.error("Failed to queue status:", error);
        Alert.alert("Error", "Failed to queue status update");
      } finally {
        setSendingKind(null);
      }
    },
    [
      canMove,
      isTrapped,
      needsMedical,
      note,
      peopleCount,
      refreshCount,
      sendingKind,
      severity,
      showConfirmation,
      connTier,
    ],
  );

  const handleNetworkPreset = useCallback((value: ConnectivityTier | null) => {
    setSimulatedTierState(value);
    setSimulatedTier(value);
  }, []);

  const handleFailureMode = useCallback((value: DemoFailureMode) => {
    setDemoFailureModeState(value);
    setDemoFailureMode(value);
  }, []);

  const network = getNetworkLabel(connTier);
  const transport = getTransportMode(connTier, unsyncedCount);
  const transportStages = [
    { label: "Device", active: true, accent: theme.primary },
    {
      label: "Outbox",
      active: unsyncedCount > 0 || transport.mode === "queued",
      accent: hazardColors.flood,
    },
    {
      label: "Relay",
      active: unsyncedCount > 0 && connTier !== "direct",
      accent: hazardColors.storm,
    },
    {
      label: "Network",
      active: connTier === "direct",
      accent: statusColors.SAFE,
    },
  ];
  const confirmationAccent =
    confirmation?.kind === "DANGER" ? statusColors.DANGER : statusColors.SAFE;
  const syncStatusAccent =
    syncStatus?.state === "failed"
      ? statusColors.DANGER
      : syncStatus?.state === "delivered"
        ? statusColors.SAFE
        : syncStatus?.state === "blocked"
          ? hazardColors.storm
          : theme.primary;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              SOS Signal
            </Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              Broadcast your status to your network and emergency services.
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push("/profile")}
            style={[
              styles.profileBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <Ionicons
              name="person"
              size={scaleSize(16)}
              color={theme.textSecondary}
            />
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderSubtle,
            },
          ]}
        >
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusChip,
                {
                  backgroundColor: `${network.accent}18`,
                  borderColor: `${network.accent}44`,
                },
              ]}
            >
              <Ionicons
                name={network.icon}
                size={scaleSize(14)}
                color={network.accent}
              />
              <Text style={[styles.statusChipText, { color: network.accent }]}>
                {network.label}
              </Text>
            </View>
            <View
              style={[
                styles.statusChip,
                {
                  backgroundColor: `${transport.accent}18`,
                  borderColor: `${transport.accent}44`,
                },
              ]}
            >
              <Ionicons
                name="git-network"
                size={scaleSize(14)}
                color={transport.accent}
              />
              <Text
                style={[styles.statusChipText, { color: transport.accent }]}
              >
                {transport.label}
              </Text>
            </View>
          </View>

          <Text style={[styles.heroBody, { color: theme.textMuted }]}>
            {network.detail}
          </Text>

          <View style={styles.metricGrid}>
            <View
              style={[
                styles.metricCard,
                {
                  backgroundColor: theme.surfaceHigh,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <Text style={[styles.metricLabel, { color: theme.textDisabled }]}>
                Outbox
              </Text>
              <Text style={[styles.metricValue, { color: theme.textPrimary }]}>
                {unsyncedCount}
              </Text>
              <Text style={[styles.metricMeta, { color: theme.textFaint }]}>
                waiting locally
              </Text>
            </View>
            <View
              style={[
                styles.metricCard,
                {
                  backgroundColor: theme.surfaceHigh,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <Text style={[styles.metricLabel, { color: theme.textDisabled }]}>
                Last Delivery
              </Text>
              <Text style={[styles.metricValue, { color: theme.textPrimary }]}>
                {formatDeliveryTime(lastDelivery)}
              </Text>
              <Text style={[styles.metricMeta, { color: theme.textFaint }]}>
                {lastDelivery
                  ? `via ${lastDelivery.tier}`
                  : "No deliveries yet"}
              </Text>
            </View>
          </View>

          <View style={styles.transportStrip}>
            {transportStages.map((stage, index) => (
              <React.Fragment key={stage.label}>
                <View
                  style={[
                    styles.transportNode,
                    {
                      borderColor: stage.active
                        ? stage.accent
                        : theme.borderSubtle,
                      backgroundColor: stage.active
                        ? `${stage.accent}18`
                        : theme.surfaceLow,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.transportNodeText,
                      {
                        color: stage.active
                          ? theme.textPrimary
                          : theme.textDisabled,
                      },
                    ]}
                  >
                    {stage.label}
                  </Text>
                </View>
                {index < transportStages.length - 1 ? (
                  <View
                    style={[
                      styles.transportLink,
                      {
                        backgroundColor:
                          transportStages[index + 1].active || stage.active
                            ? theme.primary
                            : theme.border,
                      },
                    ]}
                  />
                ) : null}
              </React.Fragment>
            ))}
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.textDisabled }]}>
            Send Signal
          </Text>

          {confirmation ? (
            <View
              style={[
                styles.confirmationCard,
                {
                  backgroundColor: `${confirmationAccent}16`,
                  borderColor: `${confirmationAccent}44`,
                },
              ]}
            >
              <Ionicons
                name="checkmark-circle"
                size={scaleSize(16)}
                color={confirmationAccent}
              />
              <Text
                style={[styles.confirmationText, { color: confirmationAccent }]}
              >
                {confirmation.message}
              </Text>
            </View>
          ) : null}

          <View style={styles.signalRow}>
            <TouchableOpacity
              style={[
                styles.signalButton,
                styles.signalButtonDanger,
                sendingKind && styles.dimmed,
              ]}
              onPress={() => queueStatus("DANGER")}
              disabled={sendingKind !== null}
              activeOpacity={0.84}
            >
              {sendingKind === "DANGER" ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="radio" size={scaleSize(18)} color="#fff" />
                  <Text style={styles.signalButtonEyebrow}>Emergency</Text>
                  <Text style={styles.signalButtonTitle}>Send SOS</Text>
                  <Text style={styles.signalButtonBody}>
                    Immediate distress signal with any attached triage details.
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.signalButton,
                styles.signalButtonSafe,
                sendingKind && styles.dimmed,
              ]}
              onPress={() => queueStatus("SAFE")}
              disabled={sendingKind !== null}
              activeOpacity={0.84}
            >
              {sendingKind === "SAFE" ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons
                    name="checkmark-circle"
                    size={scaleSize(18)}
                    color="#fff"
                  />
                  <Text style={styles.signalButtonEyebrow}>Recovery</Text>
                  <Text style={styles.signalButtonTitle}>Safe Update</Text>
                  <Text style={styles.signalButtonBody}>
                    Quick all-clear update for your contacts and dashboard.
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.triageShell,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.triageHeader}
              onPress={() => setTriageOpen((value) => !value)}
              activeOpacity={0.82}
            >
              <View style={styles.triageHeaderText}>
                <Text
                  style={[styles.triageTitle, { color: theme.textPrimary }]}
                >
                  Optional Triage Details
                </Text>
                <Text style={[styles.triageSub, { color: theme.textMuted }]}>
                  Keep this lightweight. Add details only if you can do it
                  safely.
                </Text>
              </View>
              <Ionicons
                name={triageOpen ? "chevron-up" : "chevron-down"}
                size={scaleSize(16)}
                color={theme.textDisabled}
              />
            </TouchableOpacity>

            {triageOpen ? (
              <View style={styles.triageContent}>
                <View style={styles.triageRows}>
                  <TriageToggleRow
                    label="Are you trapped?"
                    description="Use this if you are pinned, blocked in, or cannot safely leave."
                    value={isTrapped}
                    onPress={() => setIsTrapped((value) => !value)}
                  />
                  <TriageToggleRow
                    label="Do you need medical help?"
                    description="Use this if there are injuries, breathing issues, bleeding, or urgent care needs."
                    value={needsMedical}
                    onPress={() => setNeedsMedical((value) => !value)}
                  />
                  <TriageToggleRow
                    label="Can you move safely?"
                    description="Set this to no if you cannot walk, must stay sheltered, or moving is unsafe."
                    value={canMove}
                    onPress={() => setCanMove((value) => !value)}
                    yesLabel="Yes"
                    noLabel="No"
                  />
                </View>

                <View
                  style={[
                    styles.peopleRow,
                    {
                      backgroundColor: theme.surfaceHigh,
                      borderColor: theme.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.peopleTextBlock}>
                    <Text
                      style={[styles.rowTitle, { color: theme.textPrimary }]}
                    >
                      How many people are with you?
                    </Text>
                    <Text
                      style={[
                        styles.rowDescription,
                        { color: theme.textMuted },
                      ]}
                    >
                      Include yourself and anyone nearby who needs to be counted
                      together.
                    </Text>
                  </View>
                  <View style={styles.peopleCounter}>
                    <TouchableOpacity
                      style={[
                        styles.peopleCounterButton,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.borderSubtle,
                        },
                      ]}
                      onPress={() =>
                        setPeopleCount((value) => Math.max(1, value - 1))
                      }
                    >
                      <Text
                        style={[
                          styles.peopleButton,
                          { color: theme.textSecondary },
                        ]}
                      >
                        -
                      </Text>
                    </TouchableOpacity>
                    <Text
                      style={[styles.peopleValue, { color: theme.textPrimary }]}
                    >
                      {peopleCount}
                    </Text>
                    <TouchableOpacity
                      style={[
                        styles.peopleCounterButton,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.borderSubtle,
                        },
                      ]}
                      onPress={() =>
                        setPeopleCount((value) => Math.min(99, value + 1))
                      }
                    >
                      <Text
                        style={[
                          styles.peopleButton,
                          { color: theme.textSecondary },
                        ]}
                      >
                        +
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.severityRow}>
                  {SEVERITIES.map((option) => (
                    <TouchableOpacity
                      key={option.key}
                      style={[
                        styles.severityPill,
                        {
                          backgroundColor: theme.surfaceHigh,
                          borderColor:
                            severity === option.key
                              ? "rgba(203,213,225,0.30)"
                              : theme.borderSubtle,
                        },
                      ]}
                      onPress={() => setSeverity(option.key)}
                      activeOpacity={0.82}
                    >
                      <View
                        style={[
                          styles.severityDot,
                          {
                            backgroundColor:
                              severity === option.key ? "#cbd5e1" : "#64748b",
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.severityText,
                          {
                            color:
                              severity === option.key
                                ? theme.textPrimary
                                : theme.textMuted,
                          },
                        ]}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TextInput
                  style={[
                    styles.notesInput,
                    {
                      backgroundColor: theme.surfaceHigh,
                      borderColor: theme.borderSubtle,
                      color: theme.textSecondary,
                    },
                  ]}
                  value={note}
                  onChangeText={setNote}
                  placeholder="Visible injuries, blocked exits, landmarks, or any critical note"
                  placeholderTextColor={theme.textDisabled}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  maxLength={240}
                />
                <Text style={[styles.notesHint, { color: theme.textDisabled }]}>
                  {note.length}/240
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.textDisabled }]}>
            Device Transfer
          </Text>

          <View
            style={[
              styles.sectionCard,
              {
                backgroundColor: "rgba(255,255,255,0.02)",
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <View style={styles.demoHeaderCopy}>
              <Text style={[styles.demoTitle, { color: theme.textPrimary }]}>
                Share updates nearby when service is limited.
              </Text>
              <Text style={[styles.demoBody, { color: theme.textMuted }]}>
                Use one phone to show a code and another to pick it up.
              </Text>
            </View>

            <View style={styles.demoButtons}>
              <TouchableOpacity
                style={[
                  styles.demoButton,
                  {
                    backgroundColor: "rgba(255,255,255,0.025)",
                    borderColor: theme.borderSubtle,
                  },
                ]}
                onPress={() => router.push("/mesh/send")}
              >
                <Ionicons
                  name="qr-code-outline"
                  size={scaleSize(18)}
                  color={theme.textPrimary}
                />
                <Text
                  style={[styles.demoButtonTitle, { color: theme.textPrimary }]}
                >
                  Send
                </Text>
                <Text
                  style={[styles.demoButtonBody, { color: theme.textFaint }]}
                >
                  Show a code so another phone can take your update.
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.demoButton,
                  {
                    backgroundColor: "rgba(255,255,255,0.025)",
                    borderColor: theme.borderSubtle,
                  },
                ]}
                onPress={() => router.push("/mesh/receive")}
              >
                <Ionicons
                  name="scan-outline"
                  size={scaleSize(18)}
                  color={theme.textPrimary}
                />
                <Text
                  style={[styles.demoButtonTitle, { color: theme.textPrimary }]}
                >
                  Scan
                </Text>
                <Text
                  style={[styles.demoButtonBody, { color: theme.textFaint }]}
                >
                  Scan a code from another phone and save the update.
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/*
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.textDisabled }]}>
            Demo Controls
          </Text>

          <View
            style={[
              styles.demoCard,
              {
                backgroundColor: "rgba(255,255,255,0.02)",
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.demoToggleHeader}
              onPress={() => setDemoControlsOpen((current) => !current)}
              activeOpacity={0.82}
            >
              <View style={styles.demoHeaderCopy}>
                <Text style={[styles.demoTitle, { color: theme.textPrimary }]}>
                  Demo Controls
                </Text>
                <Text style={[styles.demoBody, { color: theme.textMuted }]}>
                  Adjust connection and delivery behavior for testing.
                </Text>
              </View>
              <Ionicons
                name={demoControlsOpen ? "chevron-up" : "chevron-down"}
                size={scaleSize(18)}
                color={theme.textMuted}
              />
            </TouchableOpacity>

            {demoControlsOpen ? (
              <>
                <View style={styles.demoGroup}>
                  <Text
                    style={[styles.demoLabel, { color: theme.textDisabled }]}
                  >
                    Connection
                  </Text>
                  <View style={styles.presetGrid}>
                    {NETWORK_PRESETS.map((preset) => {
                      const active =
                        (preset.key === "auto" && simulatedTier === null) ||
                        preset.key === simulatedTier;
                      return (
                        <TouchableOpacity
                          key={preset.key}
                          style={[
                            styles.presetButton,
                            {
                              backgroundColor: active
                                ? theme.primarySubtle
                                : theme.surfaceHigh,
                              borderColor: active
                                ? theme.primary
                                : theme.borderSubtle,
                            },
                          ]}
                          onPress={() =>
                            handleNetworkPreset(
                              preset.key === "auto" ? null : preset.key,
                            )
                          }
                          activeOpacity={0.82}
                        >
                          <Text
                            style={[
                              styles.presetTitle,
                              {
                                color: active
                                  ? theme.textPrimary
                                  : theme.textSecondary,
                              },
                            ]}
                          >
                            {preset.label}
                          </Text>
                          <Text
                            style={[
                              styles.presetBody,
                              {
                                color: active
                                  ? theme.textMuted
                                  : theme.textFaint,
                              },
                            ]}
                          >
                            {preset.description}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.demoGroup}>
                  <Text
                    style={[styles.demoLabel, { color: theme.textDisabled }]}
                  >
                    Delivery
                  </Text>
                  <View style={styles.presetGrid}>
                    {FAILURE_PRESETS.map((preset) => {
                      const active = preset.key === demoFailureMode;
                      return (
                        <TouchableOpacity
                          key={preset.key}
                          style={[
                            styles.presetButton,
                            {
                              backgroundColor: active
                                ? "rgba(249,115,22,0.12)"
                                : theme.surfaceHigh,
                              borderColor: active
                                ? hazardColors.storm
                                : theme.borderSubtle,
                            },
                          ]}
                          onPress={() => handleFailureMode(preset.key)}
                          activeOpacity={0.82}
                        >
                          <Text
                            style={[
                              styles.presetTitle,
                              {
                                color: active
                                  ? theme.textPrimary
                                  : theme.textSecondary,
                              },
                            ]}
                          >
                            {preset.label}
                          </Text>
                          <Text
                            style={[
                              styles.presetBody,
                              {
                                color: active
                                  ? theme.textMuted
                                  : theme.textFaint,
                              },
                            ]}
                          >
                            {preset.description}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View
                  style={[
                    styles.syncStatusCard,
                    {
                      backgroundColor: `${syncStatusAccent}14`,
                      borderColor: `${syncStatusAccent}44`,
                    },
                  ]}
                >
                  <View style={styles.syncStatusHeader}>
                    <Text
                      style={[
                        styles.syncStatusTitle,
                        { color: syncStatusAccent },
                      ]}
                    >
                      {syncStatus?.title ?? "Ready"}
                    </Text>
                    <Text
                      style={[
                        styles.syncStatusMeta,
                        { color: theme.textDisabled },
                      ]}
                    >
                      {simulatedTier
                        ? `Set to ${simulatedTier}`
                        : "Live network"}
                    </Text>
                  </View>
                  <Text
                    style={[styles.syncStatusBody, { color: theme.textMuted }]}
                  >
                    {syncStatus?.detail ??
                      "Send an update or retry saved items to check behavior."}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.flushButton,
                    {
                      backgroundColor: "rgba(106,178,255,0.08)",
                      borderColor: theme.borderSubtle,
                    },
                  ]}
                  onPress={() => void flushOutbox()}
                >
                  <Ionicons
                    name="refresh"
                    size={scaleSize(15)}
                    color={theme.primary}
                  />
                  <Text
                    style={[styles.flushButtonText, { color: theme.primary }]}
                  >
                    Retry Saved Items
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </View>
        */}
      </ScrollView>
    </SafeAreaView>
  );
}

function TriageToggleRow({
  label,
  description,
  value,
  onPress,
  yesLabel = "Yes",
  noLabel = "No",
}: {
  label: string;
  description: string;
  value: boolean;
  onPress: () => void;
  yesLabel?: string;
  noLabel?: string;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.toggleRowCard,
        value && {
          borderColor: "rgba(203,213,225,0.28)",
          backgroundColor: "rgba(255,255,255,0.06)",
        },
      ]}
      onPress={onPress}
      activeOpacity={0.82}
    >
      <View style={styles.toggleRowText}>
        <Text style={styles.rowTitle}>{label}</Text>
        <Text style={styles.rowDescription}>{description}</Text>
      </View>
      <View style={styles.toggleRowState}>
        <Text
          style={[
            styles.toggleValue,
            value ? { color: "#e2e8f0" } : { color: "#94a3b8" },
          ]}
        >
          {value ? yesLabel : noLabel}
        </Text>
        <Ionicons
          name={value ? "checkmark-circle" : "ellipse-outline"}
          size={scaleSize(18)}
          color={value ? "#cbd5e1" : "#64748b"}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    paddingHorizontal: screenGutter,
    paddingTop: spacing.lg,
    paddingBottom: scaleSize(96),
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: scaleSize(3),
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
    paddingRight: spacing.md,
  },
  profileBtn: {
    width: scaleSize(35),
    height: scaleSize(35),
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCard: {
    borderRadius: radius.lg,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.md,
    gap: spacing.sm,
    ...chrome.ambientShadow,
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(6),
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: scaleSize(8),
    paddingVertical: scaleSize(5),
  },
  statusChipText: {
    fontSize: scaleFont(10),
    fontWeight: "800",
    letterSpacing: scaleSize(0.5),
    textTransform: "uppercase",
  },
  heroTitle: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(13),
    fontWeight: "700",
  },
  heroBody: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(15),
  },
  metricGrid: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  metricCard: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: scaleSize(2),
  },
  metricLabel: {
    fontSize: scaleFont(9),
    lineHeight: scaleFont(11),
    fontWeight: "800",
    letterSpacing: scaleSize(0.6),
    textTransform: "uppercase",
  },
  metricValue: {
    fontSize: scaleFont(14),
    lineHeight: scaleFont(16),
    fontWeight: "800",
  },
  metricMeta: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(13),
  },
  transportStrip: {
    flexDirection: "row",
    alignItems: "center",
  },
  transportNode: {
    minWidth: scaleSize(54),
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: scaleSize(8),
    paddingVertical: scaleSize(6),
    alignItems: "center",
  },
  transportNodeText: {
    fontSize: scaleFont(9),
    fontWeight: "700",
  },
  transportLink: {
    flex: 1,
    height: scaleSize(2),
    opacity: 0.65,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  sectionEyebrow: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(12),
    fontWeight: "800",
    letterSpacing: scaleSize(0.7),
    textTransform: "uppercase",
  },
  confirmationCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(8),
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: scaleSize(7),
  },
  confirmationText: {
    flex: 1,
    fontSize: scaleFont(11),
    fontWeight: "700",
    lineHeight: scaleFont(14),
  },
  signalRow: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  signalButton: {
    flex: 1,
    minHeight: scaleSize(124),
    borderRadius: radius.lg,
    padding: spacing.md,
    justifyContent: "center",
    gap: scaleSize(2),
    ...chrome.ambientShadow,
  },
  signalButtonDanger: {
    backgroundColor: statusColors.DANGER,
  },
  signalButtonSafe: {
    backgroundColor: statusColors.SAFE,
  },
  signalButtonEyebrow: {
    color: "rgba(255,255,255,0.78)",
    fontSize: scaleFont(9),
    fontWeight: "800",
    letterSpacing: scaleSize(0.8),
    textTransform: "uppercase",
  },
  signalButtonTitle: {
    color: "#fff",
    fontSize: scaleFont(17),
    lineHeight: scaleFont(20),
    fontWeight: "800",
    letterSpacing: scaleSize(-0.2),
  },
  signalButtonBody: {
    color: "rgba(255,255,255,0.86)",
    fontSize: scaleFont(11),
    lineHeight: scaleFont(14),
  },
  triageShell: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    ...chrome.ambientShadow,
  },
  triageHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  triageHeaderText: {
    flex: 1,
    gap: scaleSize(2),
  },
  triageTitle: {
    fontSize: scaleFont(12),
    fontWeight: "700",
  },
  triageSub: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(14),
  },
  triageContent: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  triageRows: {
    gap: spacing.xs,
  },
  toggleRowCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    borderColor: "rgba(255,255,255,0.06)",
    backgroundColor: "rgba(255,255,255,0.03)",
    padding: spacing.sm,
  },
  toggleRowText: {
    flex: 1,
    paddingRight: spacing.sm,
    gap: scaleSize(2),
  },
  rowTitle: {
    color: "#e2e8f0",
    fontSize: scaleFont(12),
    fontWeight: "700",
  },
  rowDescription: {
    color: "#94a3b8",
    fontSize: scaleFont(10),
    lineHeight: scaleFont(14),
  },
  toggleRowState: {
    minWidth: scaleSize(48),
    alignItems: "flex-end",
    gap: scaleSize(2),
  },
  toggleValue: {
    color: "#94a3b8",
    fontSize: scaleFont(11),
    fontWeight: "700",
  },
  peopleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
  },
  peopleTextBlock: {
    flex: 1,
    paddingRight: spacing.sm,
    gap: scaleSize(2),
  },
  peopleCounter: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  peopleCounterButton: {
    width: scaleSize(28),
    height: scaleSize(28),
    borderRadius: scaleSize(14),
    borderWidth: chrome.cardBorderWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  peopleButton: {
    fontSize: scaleFont(16),
    fontWeight: "500",
  },
  peopleValue: {
    minWidth: scaleSize(20),
    textAlign: "center",
    fontSize: scaleFont(11),
    fontWeight: "800",
  },
  severityRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  severityPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(6),
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: scaleSize(10),
    paddingVertical: scaleSize(6),
  },
  severityText: {
    fontSize: scaleFont(11),
    fontWeight: "700",
    marginRight: scaleSize(5),
  },
  notesInput: {
    minHeight: scaleSize(92),
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    fontSize: scaleFont(11),
    lineHeight: scaleFont(18),
  },
  notesHint: {
    fontSize: scaleFont(9),
    textAlign: "right",
    marginTop: scaleSize(-4),
  },
  sectionCard: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  demoCard: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: spacing.sm,
    opacity: 0.3,
  },
  demoHeaderCopy: {
    flex: 1,
    gap: scaleSize(4),
  },
  demoToggleHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  demoTitle: {
    fontSize: scaleFont(12),
    lineHeight: scaleFont(14),
    fontWeight: "700",
    marginBottom: scaleSize(2),
  },
  demoBody: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(14),
  },
  demoGroup: {
    gap: spacing.xs,
  },
  demoLabel: {
    fontSize: scaleFont(9),
    lineHeight: scaleFont(11),
    fontWeight: "800",
    letterSpacing: scaleSize(0.7),
    textTransform: "uppercase",
  },
  presetGrid: {
    gap: spacing.xs,
  },
  presetButton: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: scaleSize(3),
  },
  presetTitle: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(13),
    fontWeight: "700",
  },
  presetBody: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(14),
  },
  demoButtons: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  demoButton: {
    flex: 1,
    borderRadius: radius.sm,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: scaleSize(4),
  },
  demoButtonTitle: {
    fontSize: scaleFont(12),
    fontWeight: "700",
  },
  demoButtonBody: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(13),
  },
  syncStatusCard: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.sm,
    gap: scaleSize(4),
  },
  syncStatusHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  syncStatusTitle: {
    flex: 1,
    fontSize: scaleFont(11),
    lineHeight: scaleFont(14),
    fontWeight: "800",
  },
  syncStatusMeta: {
    fontSize: scaleFont(9),
    lineHeight: scaleFont(11),
    fontWeight: "700",
    textTransform: "uppercase",
  },
  syncStatusBody: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(14),
  },
  flushButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: scaleSize(8),
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingVertical: scaleSize(10),
  },
  flushButtonText: {
    fontSize: scaleFont(11),
    fontWeight: "800",
    letterSpacing: scaleSize(0.5),
    textTransform: "uppercase",
  },
  dimmed: {
    opacity: 0.45,
  },
});
