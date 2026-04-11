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
import { CameraView, useCameraPermissions } from 'expo-camera';
import { supabase } from '@/lib/supabase';
import { getDeviceId } from '@/lib/outbox';

export default function MeshReceiveScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [processing, setProcessing] = useState(false);

  if (!permission) {
    return <SafeAreaView style={styles.safe} />;
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.permContainer}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.permMessage}>
            Camera access is required to scan QR codes.
          </Text>
          <TouchableOpacity style={styles.permButton} onPress={requestPermission}>
            <Text style={styles.permButtonText}>Grant Camera Permission</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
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
        'Relayed',
        `Status packet from ${relayedPacket.display_name ?? relayedPacket.user_id?.slice(0, 8)} delivered.\nStatus: ${relayedPacket.status}`,
        [{ text: 'Done', onPress: () => router.back() }]
      );
    } catch {
      Alert.alert(
        'Failed',
        'Invalid QR code or network error.',
        [
          {
            text: 'Retry',
            onPress: () => {
              setScanned(false);
              setProcessing(false);
            },
          },
          { text: 'Back', onPress: () => router.back() },
        ]
      );
    } finally {
      setProcessing(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>QR Mesh Receive</Text>
        <Text style={styles.subtitle}>Scan a code from an offline device to relay it.</Text>
      </View>

      <View style={styles.cameraWrapper}>
        <CameraView
          style={styles.camera}
          facing="back"
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        />
        {scanned && (
          <View style={styles.overlay}>
            <Text style={styles.overlayText}>
              {processing ? 'Relaying…' : 'Relayed!'}
            </Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f172a' },
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  backBtn: { marginBottom: 20 },
  backText: { color: '#60a5fa', fontSize: 16, marginBottom: 12 },
  title: { color: '#f8fafc', fontSize: 22, fontWeight: '700', marginBottom: 6 },
  subtitle: { color: '#94a3b8', fontSize: 14 },
  cameraWrapper: {
    flex: 1,
    margin: 20,
    borderRadius: 20,
    overflow: 'hidden',
  },
  camera: { flex: 1 },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15,23,42,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayText: { color: '#f8fafc', fontSize: 26, fontWeight: '700' },
  permContainer: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center' },
  permMessage: {
    color: '#94a3b8',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 24,
  },
  permButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 28,
  },
  permButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
