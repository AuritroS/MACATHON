import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { supabase } from '@/lib/supabase';
import { getDeviceId } from '@/lib/outbox';
import { chrome, radius, spacing } from '@/lib/design-system';
import { useTheme } from '@/lib/tokens';

export default function MeshReceiveScreen() {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [processing, setProcessing] = useState(false);

  if (!permission) {
    return <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} />;
  }

  async function handleBarCodeScanned({ data }: { data: string }) {
    if (scanned || processing) return;
    setScanned(true);
    setProcessing(true);

    try {
      const decoded = decodeURIComponent(escape(atob(data)));
      const packet = JSON.parse(decoded);

      const deviceId = await getDeviceId();
      const relayedPacket = {
        ...packet,
        relayed_by: deviceId,
        connectivity_tier: 'mesh',
        delivered_at: new Date().toISOString(),
        delivery_attempts: (packet.delivery_attempts ?? 0) + 1,
      };

      const { error } = await supabase
        .from('emergency_packets')
        .upsert(relayedPacket, { onConflict: 'id' });

      if (error) throw error;

      Alert.alert(
        'Saved',
        `Update from ${relayedPacket.display_name ?? relayedPacket.user_id?.slice(0, 8)} was received successfully.`,
        [{ text: 'Done', onPress: () => router.back() }],
      );
    } catch {
      Alert.alert(
        'Could Not Read Code',
        'Try scanning again or move to a brighter area.',
        [
          {
            text: 'Try Again',
            onPress: () => {
              setScanned(false);
              setProcessing(false);
            },
          },
          { text: 'Back', onPress: () => router.back() },
        ],
      );
    } finally {
      setProcessing(false);
    }
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={styles.screen}>
          <TouchableOpacity
            style={[
              styles.backButton,
              { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
            ]}
            onPress={() => router.back()}
            activeOpacity={0.82}
          >
            <Ionicons name="chevron-back" size={16} color={theme.textSecondary} />
            <Text style={[styles.backText, { color: theme.textSecondary }]}>Back</Text>
          </TouchableOpacity>

          <View
            style={[
              styles.permissionCard,
              { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
            ]}
          >
            <View
              style={[
                styles.permissionIcon,
                { backgroundColor: theme.primarySubtle, borderColor: theme.borderSubtle },
              ]}
            >
              <Ionicons name="scan-outline" size={22} color={theme.primary} />
            </View>
            <Text style={[styles.eyebrow, { color: theme.textDisabled }]}>
              Device Transfer
            </Text>
            <Text style={[styles.title, { color: theme.textPrimary }]}>Scan</Text>
            <Text style={[styles.permissionText, { color: theme.textMuted }]}>
              Camera access is needed to scan a transfer code from another phone.
            </Text>
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: theme.primary }]}
              onPress={requestPermission}
              activeOpacity={0.84}
            >
              <Text style={styles.primaryButtonText}>Allow Camera Access</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <View style={styles.screen}>
        <TouchableOpacity
          style={[
            styles.backButton,
            { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
          ]}
          onPress={() => router.back()}
          activeOpacity={0.82}
        >
          <Ionicons name="chevron-back" size={16} color={theme.textSecondary} />
          <Text style={[styles.backText, { color: theme.textSecondary }]}>Back</Text>
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={[styles.eyebrow, { color: theme.textDisabled }]}>
            Device Transfer
          </Text>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Scan</Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            Point your camera at the code shown on another phone.
          </Text>
        </View>

        <View
          style={[
            styles.cameraShell,
            { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
          ]}
        >
          <View style={styles.cameraFrame}>
            <CameraView
              style={styles.camera}
              facing="back"
              onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            />
            <View
              pointerEvents="none"
              style={[
                styles.scanGuide,
                { borderColor: 'rgba(255,255,255,0.82)' },
              ]}
            />
            {scanned ? (
              <View style={styles.overlay}>
                <View
                  style={[
                    styles.overlayCard,
                    { backgroundColor: 'rgba(7,9,13,0.88)', borderColor: theme.borderSubtle },
                  ]}
                >
                  <Ionicons
                    name={processing ? 'sync-outline' : 'checkmark-circle-outline'}
                    size={22}
                    color="#ffffff"
                  />
                  <Text style={styles.overlayTitle}>
                    {processing ? 'Saving update' : 'Saved'}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>

          <View
            style={[
              styles.tipCard,
              { backgroundColor: theme.surfaceHigh, borderColor: theme.borderSubtle },
            ]}
          >
            <Text style={[styles.tipTitle, { color: theme.textPrimary }]}>
              Best results
            </Text>
            <Text style={[styles.tipBody, { color: theme.textMuted }]}>
              Keep the code inside the frame and wait a moment after the scan begins.
            </Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  screen: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  backButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
  },
  backText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  header: {
    gap: 3,
  },
  eyebrow: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  cameraShell: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.md,
    gap: spacing.sm,
    ...chrome.ambientShadow,
  },
  cameraFrame: {
    flex: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    minHeight: 360,
  },
  camera: {
    flex: 1,
  },
  scanGuide: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 220,
    height: 220,
    marginLeft: -110,
    marginTop: -110,
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,9,13,0.45)',
  },
  overlayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  overlayTitle: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 17,
    fontWeight: '800',
  },
  tipCard: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: 4,
  },
  tipTitle: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '700',
  },
  tipBody: {
    fontSize: 11,
    lineHeight: 15,
  },
  permissionCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    gap: spacing.sm,
    ...chrome.ambientShadow,
  },
  permissionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  permissionText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  primaryButton: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 12,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
