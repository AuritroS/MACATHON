import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { buildPacket, type TriageData, type Severity } from '@/lib/packet-builder';
import { writeToOutbox } from '@/lib/outbox';
import { flushOutbox } from '@/lib/sync-worker';
import { getLocalProfile } from '@/lib/profile-store';
import { statusColors, eqColors, useTheme } from '@/lib/tokens';
import { chrome, radius, spacing, typography } from '@/lib/design-system';

const SEVERITIES: { key: Severity; label: string; accent: string }[] = [
  { key: 'low',      label: 'LOW',      accent: eqColors.low },
  { key: 'medium',   label: 'MED',      accent: eqColors.medium },
  { key: 'high',     label: 'HIGH',     accent: eqColors.high },
  { key: 'critical', label: 'CRIT',     accent: statusColors.DANGER },
];

export default function TriageScreen() {
  const theme = useTheme();
  const [isTrapped, setIsTrapped]       = useState(false);
  const [needsMedical, setNeedsMedical] = useState(false);
  const [canMove, setCanMove]           = useState(true);
  const [peopleCount, setPeopleCount]   = useState(1);
  const [severity, setSeverity]         = useState<Severity>('high');
  const [note, setNote]                 = useState('');
  const [sending, setSending]           = useState(false);

  async function send(withTriage: boolean) {
    if (sending) return;
    setSending(true);
    try {
      const profile = await getLocalProfile();
      const triage: TriageData | undefined = withTriage
        ? { needs_medical: needsMedical, is_trapped: isTrapped, can_move: canMove, people_count: peopleCount, severity }
        : undefined;

      const packet = await buildPacket({
        status: 'DANGER',
        displayName: profile?.display_name ?? undefined,
        note: note.trim() || undefined,
        triage,
      });
      await writeToOutbox(packet as unknown as Record<string, unknown>);
      flushOutbox();
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to queue danger packet.');
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Situation Report</Text>
          <Text style={[styles.headerSub, { color: theme.textFaint }]}>
            Provide details to assist rescue coordination
          </Text>
        </View>

        {/* Tactical Badges / Toggles */}
        <View style={styles.section}>
          <View style={styles.detailGrid}>
            <TacticalToggle
              label="Are you Trapped?"
              value={isTrapped}
              onToggle={() => setIsTrapped(v => !v)}
              accent={statusColors.DANGER}
            />
            <TacticalToggle
              label="Do you Need Medical Assistance"
              value={needsMedical}
              onToggle={() => setNeedsMedical(v => !v)}
              accent={eqColors.medium}
            />
            <TacticalToggle
              label="Are you Mobile"
              value={canMove}
              onToggle={() => setCanMove(v => !v)}
              accent={statusColors.SAFE}
            />
            <View style={[styles.detailFieldCard, { backgroundColor: theme.surface, borderColor: theme.borderSubtle }]}>
              <Text style={[styles.detailLabel, { color: theme.border }]}>Count</Text>
              <View style={styles.miniCounter}>
                <TouchableOpacity onPress={() => setPeopleCount(v => Math.max(1, v - 1))}>
                  <Text style={[styles.miniCounterBtn, { color: theme.textFaint }]}>-</Text>
                </TouchableOpacity>
                <Text style={[styles.miniCounterValue, { color: theme.textPrimary }]}>{peopleCount}</Text>
                <TouchableOpacity onPress={() => setPeopleCount(v => Math.min(99, v + 1))}>
                  <Text style={[styles.miniCounterBtn, { color: theme.textFaint }]}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* Urgency Selection */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.textDisabled }]}>Urgency Level</Text>
          <View style={styles.severityRow}>
            {SEVERITIES.map(s => (
              <TouchableOpacity
                key={s.key}
                style={[
                  styles.severityBtn,
                  { borderColor: theme.borderSubtle, backgroundColor: theme.surfaceLow },
                  severity === s.key && { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: s.accent },
                ]}
                onPress={() => setSeverity(s.key)}
              >
                <View style={[styles.severityDot, { backgroundColor: s.accent }, severity !== s.key && { opacity: 0.3 }]} />
                <Text style={[
                  styles.severityBtnText, 
                  { color: severity === s.key ? theme.textPrimary : theme.textDisabled }
                ]}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Large People Counter */}
        <View style={[styles.mainCard, { backgroundColor: theme.surfaceLow, borderColor: theme.borderSubtle }]}>
          <Text style={[styles.detailLabel, { color: theme.border }]}>Personnel at Location</Text>
          <View style={styles.counter}>
            <TouchableOpacity
              style={[styles.counterBtn, { backgroundColor: theme.surface, borderColor: theme.borderSubtle }]}
              onPress={() => setPeopleCount(v => Math.max(1, v - 1))}
            >
              <Text style={[styles.counterBtnText, { color: theme.textPrimary }]}>-</Text>
            </TouchableOpacity>
            <Text style={[styles.counterValue, { color: theme.textPrimary }]}>{peopleCount}</Text>
            <TouchableOpacity
              style={[styles.counterBtn, { backgroundColor: theme.surface, borderColor: theme.borderSubtle }]}
              onPress={() => setPeopleCount(v => Math.min(99, v + 1))}
            >
              <Text style={[styles.counterBtnText, { color: theme.textPrimary }]}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.mainCard, { backgroundColor: theme.surfaceLow, borderColor: theme.borderSubtle }]}>
          <Text style={[styles.detailLabel, { color: theme.border }]}>Situation Notes</Text>
          <TextInput
            style={[
              styles.notesInput,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderSubtle,
                color: theme.textSecondary,
              },
            ]}
            value={note}
            onChangeText={setNote}
            placeholder="Smoke, blocked exits, visible injuries, landmarks..."
            placeholderTextColor={theme.textDisabled}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            maxLength={240}
          />
          <Text style={[styles.notesHint, { color: theme.textDisabled }]}>{note.length}/240</Text>
        </View>

        {/* Actions */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: statusColors.DANGER }, sending && styles.dimmed]}
            onPress={() => send(true)}
            disabled={sending}
            activeOpacity={0.8}
          >
            <Text style={styles.sendBtnText}>TRANSMIT REPORT</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => send(false)}
            disabled={sending}
            activeOpacity={0.7}
          >
            <Text style={[styles.skipBtnText, { color: theme.textDisabled }]}>TRANSMIT SIGNAL ONLY</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function TacticalToggle({
  label,
  value,
  onToggle,
  accent,
}: {
  label: string;
  value: boolean;
  onToggle: () => void;
  accent: string;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.detailFieldCard,
        value && { borderColor: `${accent}66`, backgroundColor: `${accent}11` }
      ]}
      onPress={onToggle}
      activeOpacity={0.8}
    >
      <Text style={[styles.detailLabel, value && { color: accent }]}>{label}</Text>
      <Text style={[styles.detailValueHero, { color: value ? '#f1f5f9' : '#475569' }]}>
        {value ? 'TRUE' : 'FALSE'}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: spacing.xl, paddingTop: spacing.xxxl, paddingBottom: 60 },
  header: {
    marginBottom: 32,
    gap: 2,
  },
  headerEyebrow: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  headerTitle: typography.screenTitle,
  headerSub: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  section: { marginBottom: 28 },
  sectionLabel: {
    ...typography.label,
    fontSize: 9,
    marginBottom: 12,
  },
  mainCard: {
    ...chrome.ambientShadow,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: chrome.cardBorderWidth,
    marginBottom: 24,
  },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  detailFieldCard: {
    width: '48.5%',
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: chrome.cardBorderWidth,
    borderColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
  },
  detailLabel: {
    ...typography.label,
    fontSize: 8,
    lineHeight: 10,
    marginBottom: 4,
  },
  detailValueHero: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  miniCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  miniCounterBtn: {
    color: '#64748b',
    fontSize: 18,
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  miniCounterValue: {
    color: '#f1f5f9',
    fontSize: 14,
    fontWeight: '800',
    minWidth: 20,
    textAlign: 'center',
  },
  severityRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  severityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingVertical: 12,
  },
  severityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  severityBtnText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 40,
    marginTop: 8,
  },
  counterBtn: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: chrome.cardBorderWidth,
  },
  counterBtnText: { color: '#f1f5f9', fontSize: 24, fontWeight: '600' },
  counterValue: { color: '#f1f5f9', fontSize: 48, fontWeight: '800', minWidth: 80, textAlign: 'center' },
  notesInput: {
    minHeight: 116,
    borderRadius: radius.lg,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 14,
    lineHeight: 20,
  },
  notesHint: {
    marginTop: 10,
    color: '#475569',
    fontSize: 11,
    textAlign: 'right',
  },
  footer: {
    gap: spacing.md,
  },
  sendBtn: {
    ...chrome.ambientShadow,
    borderRadius: radius.lg,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnText: { color: '#fff', ...typography.buttonLabel },
  skipBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  skipBtnText: { ...typography.label, fontSize: 10, letterSpacing: 1.5 },
  dimmed: { opacity: 0.5 },
});
