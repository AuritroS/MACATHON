import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getLocalProfile, saveProfile } from '@/lib/profile-store';
import { useTheme } from '@/lib/tokens';
import { chrome, radius, spacing } from '@/lib/design-system';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] as const;
type BloodType = typeof BLOOD_TYPES[number];

export default function ProfileScreen() {
  const theme = useTheme();
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [fullName, setFullName]       = useState('');
  const [phone, setPhone]             = useState('');
  const [bloodType, setBloodType]     = useState<BloodType | ''>('');
  const [medicalNotes, setMedicalNotes] = useState('');

  useEffect(() => {
    getLocalProfile().then(profile => {
      if (profile) {
        setDisplayName(profile.display_name ?? '');
        setFullName(profile.full_name ?? '');
        setPhone(profile.phone ?? '');
        setBloodType((profile.blood_type as BloodType) ?? '');
        setMedicalNotes(profile.medical_notes ?? '');
      }
      setLoading(false);
    });
  }, []);

  async function handleSave() {
    if (!displayName.trim()) {
      Alert.alert('Required', 'Display name is required.');
      return;
    }
    setSaving(true);
    try {
      await saveProfile({
        display_name: displayName.trim(),
        full_name: fullName.trim() || null,
        phone: phone.trim() || null,
        blood_type: (bloodType || null) as BloodType | null,
        medical_notes: medicalNotes.trim() || null,
      });
      router.back();
    } catch {
      Alert.alert('Error', 'Failed to save profile. Check connection.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <ActivityIndicator color={theme.primary} style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.container} bounces={false} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>Profile</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              Emergency identity and response details.
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.closeBtn,
              { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
            ]}
            onPress={() => router.back()}
          >
            <Ionicons name="close" size={16} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        <Field label="Display Name *" theme={theme}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.surface,
                color: theme.textSecondary,
                borderColor: theme.borderSubtle,
              },
            ]}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="e.g. Alex Chen"
            placeholderTextColor={theme.textDisabled}
          />
        </Field>

        <Field label="Full Name" theme={theme}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.surface,
                color: theme.textSecondary,
                borderColor: theme.borderSubtle,
              },
            ]}
            value={fullName}
            onChangeText={setFullName}
            placeholder="For official records"
            placeholderTextColor={theme.textDisabled}
          />
        </Field>

        <Field label="Phone" theme={theme}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.surface,
                color: theme.textSecondary,
                borderColor: theme.borderSubtle,
              },
            ]}
            value={phone}
            onChangeText={setPhone}
            placeholder="+1 555 000 0000"
            placeholderTextColor={theme.textDisabled}
            keyboardType="phone-pad"
          />
        </Field>

        <Field label="Blood Type" theme={theme}>
          <View style={styles.bloodTypeGrid}>
            {BLOOD_TYPES.map(bt => (
              <TouchableOpacity
                key={bt}
                style={[
                  styles.btBtn,
                  {
                    borderColor: theme.borderSubtle,
                    backgroundColor: theme.surface,
                  },
                  bloodType === bt && {
                    backgroundColor: theme.primary,
                    borderColor: theme.primary,
                  },
                ]}
                onPress={() => setBloodType(prev => (prev === bt ? '' : bt))}
              >
                <Text style={[
                  styles.btBtnText,
                  { color: theme.textMuted },
                  bloodType === bt && { color: '#fff' }
                ]}>
                  {bt === 'unknown' ? 'Unknown' : bt}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Field>

        <Field label="Medical Notes" theme={theme}>
          <TextInput
            style={[
              styles.input,
              styles.inputMultiline,
              {
                backgroundColor: theme.surface,
                color: theme.textSecondary,
                borderColor: theme.borderSubtle,
              },
            ]}
            value={medicalNotes}
            onChangeText={setMedicalNotes}
            placeholder="Allergies, conditions, medications…"
            placeholderTextColor={theme.textDisabled}
            multiline
            numberOfLines={3}
          />
        </Field>

        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: theme.primary }, saving && styles.dimmed]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.8}
        >
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.saveBtnText}>SAVE PROFILE</Text>
          }
        </TouchableOpacity>

        <TouchableOpacity style={styles.skipBtn} onPress={() => router.back()}>
          <Text style={[styles.skipBtnText, { color: theme.textMuted }]}>Skip for now</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, theme, children }: { label: string; theme: any; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.textFaint }]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  headerText: { flex: 1, gap: 2 },
  title: {
    fontSize: 13,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  subtitle: { fontSize: 12, lineHeight: 16 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: { marginBottom: spacing.lg },
  fieldLabel: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  input: {
    ...chrome.ambientShadow,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    fontSize: 13,
    lineHeight: 18,
  },
  inputMultiline: { minHeight: 72, textAlignVertical: 'top' },
  bloodTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  btBtn: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  btBtnText: { fontSize: 11, fontWeight: '700' },
  saveBtn: {
    borderRadius: radius.lg,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    marginTop: 4,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  skipBtn: { alignItems: 'center', paddingVertical: 12 },
  skipBtnText: { fontSize: 12 },
  dimmed: { opacity: 0.4 },
});
