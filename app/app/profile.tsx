import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getLocalProfile, saveProfile } from '@/lib/profile-store';
import { useTheme } from '@/lib/tokens';
import { chrome, radius, scaleFont, scaleSize, screenGutter, spacing } from '@/lib/design-system';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] as const;
type BloodType = typeof BLOOD_TYPES[number];

export default function ProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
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
      <SafeAreaView style={styles.overlay} edges={['top']}>
        <View style={[styles.loadingSheet, { backgroundColor: theme.surface }]}>
          <ActivityIndicator color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.overlay} edges={['top']}>
      <Pressable style={styles.scrim} onPress={() => router.back()} />
      <View
        style={[
          styles.sheet,
          { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
        ]}
      >
        <View
          style={[
            styles.sheetHandle,
            { backgroundColor: theme.textDisabled },
          ]}
        />
        <View style={[styles.container, { paddingBottom: spacing.xl + insets.bottom }]}>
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
              <Ionicons name="close" size={scaleSize(16)} color={theme.textSecondary} />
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
        </View>
      </View>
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
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(7,9,13,0.42)',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
  },
  loadingSheet: {
    alignSelf: 'stretch',
    minHeight: '66%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    height: '66%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: chrome.cardBorderWidth,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: scaleSize(44),
    height: scaleSize(4),
    borderRadius: radius.pill,
    marginTop: spacing.sm,
    opacity: 0.6,
  },
  container: {
    flex: 1,
    paddingHorizontal: screenGutter,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  headerText: { flex: 1, gap: scaleSize(2) },
  title: {
    fontSize: scaleFont(13),
    lineHeight: scaleFont(15),
    fontWeight: '800',
    letterSpacing: scaleSize(0.8),
    textTransform: 'uppercase',
  },
  subtitle: { fontSize: scaleFont(12), lineHeight: scaleFont(16) },
  closeBtn: {
    width: scaleSize(32),
    height: scaleSize(32),
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: { marginBottom: spacing.md },
  fieldLabel: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(12),
    fontWeight: '800',
    letterSpacing: scaleSize(0.7),
    textTransform: 'uppercase',
    marginBottom: scaleSize(6),
  },
  input: {
    ...chrome.ambientShadow,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: spacing.sm,
    paddingVertical: scaleSize(10),
    fontSize: scaleFont(13),
    lineHeight: scaleFont(18),
  },
  inputMultiline: { minHeight: scaleSize(60), textAlignVertical: 'top' },
  bloodTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  btBtn: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: scaleSize(10),
    paddingVertical: scaleSize(6),
  },
  btBtnText: { fontSize: scaleFont(11), fontWeight: '700' },
  saveBtn: {
    borderRadius: radius.lg,
    height: scaleSize(44),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scaleSize(6),
    marginTop: scaleSize(2),
  },
  saveBtnText: {
    color: '#fff',
    fontSize: scaleFont(12),
    fontWeight: '800',
    letterSpacing: scaleSize(0.6),
    textTransform: 'uppercase',
  },
  dimmed: { opacity: 0.4 },
});
