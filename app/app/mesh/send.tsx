import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { getOldestUnsynced } from '@/lib/outbox';

export default function MeshSendScreen() {
  const [qrData, setQrData] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>('');

  useEffect(() => {
    loadPacket();
  }, []);

  async function loadPacket() {
    const row = await getOldestUnsynced();
    if (!row) {
      setError('No unsynced packets in outbox.\nPress SAFE or DANGER first.');
      return;
    }
    try {
      const parsed = JSON.parse(row.payload);
      setDisplayName(parsed.display_name ?? parsed.user_id?.slice(0, 8) ?? '');
      const encoded = btoa(unescape(encodeURIComponent(row.payload)));
      setQrData(encoded);
    } catch {
      setError('Failed to encode packet.');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>QR Mesh Send</Text>
        <Text style={styles.subtitle}>
          Show this code to a device with connectivity to relay your status.
        </Text>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : qrData ? (
          <>
            <View style={styles.qrWrapper}>
              <QRCode value={qrData} size={260} backgroundColor="#fff" color="#0f172a" />
            </View>
            {displayName ? (
              <Text style={styles.packetInfo}>Packet for: {displayName}</Text>
            ) : null}
            <Text style={styles.hint}>Oldest unsynced packet • base64-encoded</Text>
          </>
        ) : (
          <ActivityIndicator color="#60a5fa" style={{ marginTop: 60 }} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f172a' },
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 16, alignItems: 'center' },
  backBtn: { alignSelf: 'flex-start', marginBottom: 20 },
  backText: { color: '#60a5fa', fontSize: 16 },
  title: { color: '#f8fafc', fontSize: 24, fontWeight: '700', marginBottom: 8 },
  subtitle: {
    color: '#94a3b8',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 36,
    lineHeight: 20,
  },
  qrWrapper: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  packetInfo: { color: '#60a5fa', fontSize: 14, marginTop: 20 },
  hint: { color: '#334155', fontSize: 12, marginTop: 8 },
  errorBox: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    marginTop: 40,
  },
  errorText: { color: '#94a3b8', fontSize: 15, textAlign: 'center', lineHeight: 22 },
});
