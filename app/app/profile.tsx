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
import { getLocalProfile, saveProfile } from '@/lib/profile-store';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] as const;
type BloodType = typeof BLOOD_TYPES[number];

export default function ProfileScreen() {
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
    } catch (e) {
      Alert.alert('Error', 'Failed to save profile. Check connection.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color="#6aa2ff" style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} bounces={false} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>My Profile</Text>
        <Text style={styles.subtitle}>
          This info helps emergency responders assist you faster.
        </Text>

        <Field label="Display Name *" placeholder="e.g. Alex Chen">
          <TextInput
            style={styles.input}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="e.g. Alex Chen"
            placeholderTextColor="#475569"
          />
        </Field>

        <Field label="Full Name" placeholder="For official records">
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="For official records"
            placeholderTextColor="#475569"
          />
        </Field>

        <Field label="Phone" placeholder="+1 555 000 0000">
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="+1 555 000 0000"
            placeholderTextColor="#475569"
            keyboardType="phone-pad"
          />
        </Field>

        <Field label="Blood Type">
          <View style={styles.bloodTypeGrid}>
            {BLOOD_TYPES.map(bt => (
              <TouchableOpacity
                key={bt}
                style={[styles.btBtn, bloodType === bt && styles.btBtnActive]}
                onPress={() => setBloodType(prev => (prev === bt ? '' : bt))}
              >
                <Text style={[styles.btBtnText, bloodType === bt && styles.btBtnTextActive]}>
                  {bt}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Field>

        <Field label="Medical Notes" placeholder="Allergies, conditions, medications…">
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={medicalNotes}
            onChangeText={setMedicalNotes}
            placeholder="Allergies, conditions, medications…"
            placeholderTextColor="#475569"
            multiline
            numberOfLines={3}
          />
        </Field>

        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.dimmed]}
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
          <Text style={styles.skipBtnText}>Skip for now</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, placeholder, children }: { label: string; placeholder?: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f172a' },
  container: { padding: 20, paddingTop: 24, paddingBottom: 40 },
  title: { color: '#f8fafc', fontSize: 26, fontWeight: '700', marginBottom: 6 },
  subtitle: { color: '#64748b', fontSize: 13, marginBottom: 28, lineHeight: 20 },
  field: { marginBottom: 18 },
  fieldLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    color: '#f1f5f9',
    fontSize: 15,
  },
  inputMultiline: { minHeight: 80, textAlignVertical: 'top' },
  bloodTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  btBtn: {
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#334155',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  btBtnActive: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
  btBtnText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
  btBtnTextActive: { color: '#fff' },
  saveBtn: {
    backgroundColor: '#16a34a',
    borderRadius: 16,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    marginTop: 8,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 1.5 },
  skipBtn: { alignItems: 'center', paddingVertical: 12 },
  skipBtnText: { color: '#475569', fontSize: 13 },
  dimmed: { opacity: 0.4 },
});
