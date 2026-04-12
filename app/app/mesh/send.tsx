import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { getOldestUnsynced } from '@/lib/outbox';
import { chrome, radius, scaleFont, scaleSize, screenGutter, spacing } from '@/lib/design-system';
import { useTheme } from '@/lib/tokens';

export default function MeshSendScreen() {
  const theme = useTheme();
  const [qrData, setQrData] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>('');

  useEffect(() => {
    void loadPacket();
  }, []);

  async function loadPacket() {
    const row = await getOldestUnsynced();
    if (!row) {
      setError('There are no saved updates ready to share right now.');
      return;
    }

    try {
      const parsed = JSON.parse(row.payload);
      setDisplayName(parsed.display_name ?? parsed.user_id?.slice(0, 8) ?? '');
      const encoded = btoa(unescape(encodeURIComponent(row.payload)));
      setQrData(encoded);
    } catch {
      setError('This update could not be prepared for sharing.');
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.container} bounces={false}>
        <TouchableOpacity
          style={[
            styles.backButton,
            { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
          ]}
          onPress={() => router.back()}
          activeOpacity={0.82}
        >
          <Ionicons name="chevron-back" size={scaleSize(16)} color={theme.textSecondary} />
          <Text style={[styles.backText, { color: theme.textSecondary }]}>Back</Text>
        </TouchableOpacity>

        <View
          style={[
            styles.heroCard,
            { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
          ]}
        >
          <View style={styles.heroRow}>
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: theme.primarySubtle, borderColor: theme.borderSubtle },
              ]}
            >
              <Ionicons name="qr-code-outline" size={scaleSize(18)} color={theme.primary} />
            </View>
            <View style={styles.heroCopy}>
              <Text style={[styles.eyebrow, { color: theme.textDisabled }]}>
                Device Transfer
              </Text>
              <Text style={[styles.title, { color: theme.textPrimary }]}>Send</Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Show this code on your screen so another phone can collect the saved
                update.
              </Text>
            </View>
          </View>

          {error ? (
            <View
              style={[
                styles.messageCard,
                {
                  backgroundColor: theme.surfaceHigh,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <Ionicons name="alert-circle-outline" size={scaleSize(18)} color={theme.textMuted} />
              <Text style={[styles.messageText, { color: theme.textMuted }]}>
                {error}
              </Text>
            </View>
          ) : qrData ? (
            <>
              <View
                style={[
                  styles.qrCard,
                  { backgroundColor: '#ffffff', borderColor: theme.borderSubtle },
                ]}
              >
                <QRCode value={qrData} size={scaleSize(248)} backgroundColor="#ffffff" color="#0f172a" />
              </View>

              <View style={styles.infoGrid}>
                <View
                  style={[
                    styles.infoCard,
                    { backgroundColor: theme.surfaceHigh, borderColor: theme.borderSubtle },
                  ]}
                >
                  <Text style={[styles.infoLabel, { color: theme.textDisabled }]}>
                    Shared For
                  </Text>
                  <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                    {displayName || 'Saved contact'}
                  </Text>
                </View>
                <View
                  style={[
                    styles.infoCard,
                    { backgroundColor: theme.surfaceHigh, borderColor: theme.borderSubtle },
                  ]}
                >
                  <Text style={[styles.infoLabel, { color: theme.textDisabled }]}>
                    Transfer Type
                  </Text>
                  <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                    QR share
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.tipCard,
                  { backgroundColor: theme.surfaceHigh, borderColor: theme.borderSubtle },
                ]}
              >
                <Text style={[styles.tipTitle, { color: theme.textPrimary }]}>
                  Keep the code steady
                </Text>
                <Text style={[styles.tipBody, { color: theme.textMuted }]}>
                  Hold this screen in good light until the other phone finishes
                  scanning.
                </Text>
              </View>
            </>
          ) : (
            <View
              style={[
                styles.loaderCard,
                { backgroundColor: theme.surfaceHigh, borderColor: theme.borderSubtle },
              ]}
            >
              <ActivityIndicator color={theme.primary} />
              <Text style={[styles.loaderText, { color: theme.textMuted }]}>
                Preparing your transfer code.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  container: {
    paddingHorizontal: screenGutter,
    paddingTop: spacing.lg,
    paddingBottom: scaleSize(40),
    gap: spacing.lg,
  },
  backButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(4),
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: spacing.sm,
    paddingVertical: scaleSize(7),
  },
  backText: {
    fontSize: scaleFont(11),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: scaleSize(0.6),
  },
  heroCard: {
    borderRadius: radius.lg,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.md,
    gap: spacing.md,
    ...chrome.ambientShadow,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  iconBadge: {
    width: scaleSize(36),
    height: scaleSize(36),
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {
    flex: 1,
    gap: scaleSize(3),
  },
  eyebrow: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(12),
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: scaleSize(0.7),
  },
  title: {
    fontSize: scaleFont(24),
    lineHeight: scaleFont(28),
    fontWeight: '800',
    letterSpacing: scaleSize(-0.3),
  },
  subtitle: {
    fontSize: scaleFont(12),
    lineHeight: scaleFont(17),
  },
  qrCard: {
    alignSelf: 'center',
    borderRadius: radius.lg,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.md,
    ...chrome.ambientShadow,
  },
  infoGrid: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  infoCard: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: scaleSize(2),
  },
  infoLabel: {
    fontSize: scaleFont(9),
    lineHeight: scaleFont(11),
    fontWeight: '800',
    letterSpacing: scaleSize(0.6),
    textTransform: 'uppercase',
  },
  infoValue: {
    fontSize: scaleFont(13),
    lineHeight: scaleFont(16),
    fontWeight: '700',
  },
  tipCard: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: scaleSize(4),
  },
  tipTitle: {
    fontSize: scaleFont(12),
    lineHeight: scaleFont(15),
    fontWeight: '700',
  },
  tipBody: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(15),
  },
  messageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
  },
  messageText: {
    flex: 1,
    fontSize: scaleFont(12),
    lineHeight: scaleFont(17),
  },
  loaderCard: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
  },
  loaderText: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(15),
  },
});
