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
import { statusColors, eqColors } from '@/lib/tokens';

const SEVERITIES: { key: Severity; label: string; accent: string }[] = [
  { key: 'low',      label: 'LOW',      accent: eqColors.low },
  { key: 'medium',   label: 'MED',      accent: eqColors.medium },
  { key: 'high',     label: 'HIGH',     accent: eqColors.high },
  { key: 'critical', label: 'CRIT',     accent: statusColors.DANGER },
];

export default function TriageScreen() {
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
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Situation Report</Text>
          <Text style={styles.headerSub}>Provide details to assist rescue coordination</Text>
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
            <View style={styles.detailFieldCard}>
              <Text style={styles.detailLabel}>Count</Text>
              <View style={styles.miniCounter}>
                <TouchableOpacity onPress={() => setPeopleCount(v => Math.max(1, v - 1))}>
                  <Text style={styles.miniCounterBtn}>−</Text>
                </TouchableOpacity>
                <Text style={styles.miniCounterValue}>{peopleCount}</Text>
                <TouchableOpacity onPress={() => setPeopleCount(v => Math.min(99, v + 1))}>
                  <Text style={styles.miniCounterBtn}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* Urgency Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Urgency Level</Text>
          <View style={styles.severityRow}>
            {SEVERITIES.map(s => (
              <TouchableOpacity
                key={s.key}
                style={[
                  styles.severityBtn,
                  severity === s.key && { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: s.accent },
                ]}
                onPress={() => setSeverity(s.key)}
              >
                <View style={[styles.severityDot, { backgroundColor: s.accent }, severity !== s.key && { opacity: 0.3 }]} />
                <Text style={[
                  styles.severityBtnText, 
                  { color: severity === s.key ? '#f1f5f9' : '#475569' }
                ]}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Large People Counter */}
        <View style={styles.mainCard}>
          <Text style={styles.detailLabel}>Personnel at Location</Text>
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

        <View style={styles.mainCard}>
          <Text style={styles.detailLabel}>Situation Notes</Text>
          <TextInput
            style={styles.notesInput}
            value={note}
            onChangeText={setNote}
            placeholder="Smoke, blocked exits, visible injuries, landmarks..."
            placeholderTextColor="#475569"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            maxLength={240}
          />
          <Text style={styles.notesHint}>{note.length}/240</Text>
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
            <Text style={styles.skipBtnText}>TRANSMIT SIGNAL ONLY</Text>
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
  safe: { flex: 1, backgroundColor: '#0c0e12' },
  container: { padding: 20, paddingTop: 32, paddingBottom: 60 },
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
  headerTitle: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: '#f1f5f9',
  },
  headerSub: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  section: { marginBottom: 28 },
  sectionLabel: {
    color: '#475569',
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  mainCard: {
    backgroundColor: 'rgba(17,19,24,0.96)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 24,
  },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  detailFieldCard: {
    width: '48.5%',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
  },
  detailLabel: {
    color: '#334155',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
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
    gap: 8,
  },
  severityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(255,255,255,0.02)',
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
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  counterBtnText: { color: '#f1f5f9', fontSize: 24, fontWeight: '600' },
  counterValue: { color: '#f1f5f9', fontSize: 48, fontWeight: '800', minWidth: 80, textAlign: 'center' },
  notesInput: {
    minHeight: 116,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.025)',
    color: '#e2e8f0',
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
    gap: 12,
  },
  sendBtn: {
    borderRadius: 18,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  sendBtnText: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1.5 },
  skipBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  skipBtnText: { color: '#475569', fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  dimmed: { opacity: 0.5 },
});
