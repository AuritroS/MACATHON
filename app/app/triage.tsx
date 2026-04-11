import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { buildPacket, type TriageData, type Severity } from '@/lib/packet-builder';
import { writeToOutbox } from '@/lib/outbox';
import { flushOutbox } from '@/lib/sync-worker';
import { getLocalProfile } from '@/lib/profile-store';

const SEVERITIES: { key: Severity; label: string; color: string }[] = [
  { key: 'low',      label: 'LOW',      color: '#22c55e' },
  { key: 'medium',   label: 'MED',      color: '#f59e0b' },
  { key: 'high',     label: 'HIGH',     color: '#dc2626' },
  { key: 'critical', label: 'CRITICAL', color: '#7c3aed' },
];

export default function TriageScreen() {
  const [isTrapped, setIsTrapped]       = useState(false);
  const [needsMedical, setNeedsMedical] = useState(false);
  const [canMove, setCanMove]           = useState(true);
  const [peopleCount, setPeopleCount]   = useState(1);
  const [severity, setSeverity]         = useState<Severity>('high');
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
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>DANGER REPORT</Text>
          <Text style={styles.headerSub}>Help rescuers prioritize your location</Text>
        </View>

        {/* Toggle questions */}
        <View style={styles.section}>
          <ToggleRow
            label="Are you trapped?"
            value={isTrapped}
            onToggle={() => setIsTrapped(v => !v)}
            activeColor="#dc2626"
          />
          <ToggleRow
            label="Do you need medical help?"
            value={needsMedical}
            onToggle={() => setNeedsMedical(v => !v)}
            activeColor="#f59e0b"
          />
          <ToggleRow
            label="Can you move on your own?"
            value={canMove}
            onToggle={() => setCanMove(v => !v)}
            activeColor="#22c55e"
          />
        </View>

        {/* People count */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>People at your location</Text>
          <View style={styles.counter}>
            <TouchableOpacity
              style={styles.counterBtn}
              onPress={() => setPeopleCount(v => Math.max(1, v - 1))}
            >
              <Text style={styles.counterBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.counterValue}>{peopleCount}</Text>
            <TouchableOpacity
              style={styles.counterBtn}
              onPress={() => setPeopleCount(v => Math.min(99, v + 1))}
            >
              <Text style={styles.counterBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Severity */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>How urgent is your situation?</Text>
          <View style={styles.severityRow}>
            {SEVERITIES.map(s => (
              <TouchableOpacity
                key={s.key}
                style={[
                  styles.severityBtn,
                  { borderColor: s.color },
                  severity === s.key && { backgroundColor: s.color },
                ]}
                onPress={() => setSeverity(s.key)}
              >
                <Text style={[styles.severityBtnText, severity === s.key && { color: '#fff' }]}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Actions */}
        <TouchableOpacity
          style={[styles.sendBtn, sending && styles.dimmed]}
          onPress={() => send(true)}
          disabled={sending}
          activeOpacity={0.8}
        >
          <Text style={styles.sendBtnText}>SEND REPORT</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.skipBtn}
          onPress={() => send(false)}
          disabled={sending}
          activeOpacity={0.7}
        >
          <Text style={styles.skipBtnText}>Skip — send without triage info</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function ToggleRow({
  label,
  value,
  onToggle,
  activeColor,
}: {
  label: string;
  value: boolean;
  onToggle: () => void;
  activeColor: string;
}) {
  return (
    <TouchableOpacity
      style={[styles.toggleCard, value && { borderColor: activeColor, borderWidth: 2 }]}
      onPress={onToggle}
      activeOpacity={0.8}
    >
      <Text style={styles.toggleLabel}>{label}</Text>
      <View style={[styles.togglePill, value && { backgroundColor: activeColor }]}>
        <Text style={styles.togglePillText}>{value ? 'YES' : 'NO'}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f172a' },
  container: { padding: 20, paddingTop: 24, paddingBottom: 40 },
  header: {
    backgroundColor: '#7f1d1d',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fca5a5',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 2,
  },
  headerSub: {
    color: '#fca5a580',
    fontSize: 13,
    marginTop: 4,
  },
  section: { gap: 10, marginBottom: 16 },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  cardLabel: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  toggleCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  toggleLabel: { color: '#f1f5f9', fontSize: 15 },
  togglePill: {
    backgroundColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
    minWidth: 48,
    alignItems: 'center',
  },
  togglePillText: { color: '#f1f5f9', fontWeight: '700', fontSize: 13 },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  counterBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterBtnText: { color: '#f1f5f9', fontSize: 22, fontWeight: '700' },
  counterValue: { color: '#f8fafc', fontSize: 32, fontWeight: '800', minWidth: 48, textAlign: 'center' },
  severityRow: { flexDirection: 'row', gap: 8 },
  severityBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 2,
    paddingVertical: 10,
    alignItems: 'center',
  },
  severityBtnText: { color: '#94a3b8', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  sendBtn: {
    backgroundColor: '#dc2626',
    borderRadius: 16,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  sendBtnText: { color: '#fff', fontSize: 18, fontWeight: '800', letterSpacing: 1.5 },
  skipBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  skipBtnText: { color: '#475569', fontSize: 13 },
  dimmed: { opacity: 0.4 },
});
