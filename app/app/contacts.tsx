import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getLocalProfile, searchProfiles, type Profile } from '@/lib/profile-store';
import {
  getContacts,
  addContact,
  removeContact,
  type ContactWithLatest,
} from '@/lib/contacts-store';
import { timeSince } from '@/lib/hazardPresentation';

function statusColor(status: string | null | undefined): string {
  if (status === 'DANGER') return '#dc2626';
  if (status === 'SAFE')   return '#16a34a';
  return '#475569';
}

function initials(name: string | null | undefined): string {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

export default function ContactsScreen() {
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const [contacts, setContacts]       = useState<ContactWithLatest[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [searching, setSearching]     = useState(false);

  useEffect(() => {
    getLocalProfile().then(profile => {
      if (profile) {
        setMyProfileId(profile.id);
        getContacts(profile.id).then(c => {
          setContacts(c);
          setLoadingContacts(false);
        });
      } else {
        setLoadingContacts(false);
      }
    });
  }, []);

  const loadContacts = useCallback(async (profileId: string) => {
    const c = await getContacts(profileId);
    setContacts(c);
  }, []);

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const results = await searchProfiles(searchQuery.trim());
      setSearchResults(results.filter(r => r.id !== myProfileId));
    } catch {
      Alert.alert('Error', 'Search failed. Check connection.');
    } finally {
      setSearching(false);
    }
  }

  async function handleAdd(contactProfileId: string) {
    if (!myProfileId) return;
    try {
      await addContact(myProfileId, contactProfileId);
      await loadContacts(myProfileId);
      setSearchResults(prev => prev.filter(r => r.id !== contactProfileId));
    } catch {
      Alert.alert('Error', 'Could not add contact.');
    }
  }

  async function handleRemove(contactProfileId: string) {
    if (!myProfileId) return;
    Alert.alert('Remove Contact', 'Remove this person from your contacts?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          await removeContact(myProfileId, contactProfileId);
          await loadContacts(myProfileId);
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.title}>Contacts</Text>
        <Text style={styles.subtitle}>Track the status of friends and family</Text>

        {/* Search */}
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by name or phone…"
            placeholderTextColor="#475569"
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          <TouchableOpacity style={styles.searchBtn} onPress={handleSearch} disabled={searching}>
            {searching
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={styles.searchBtnText}>Find</Text>
            }
          </TouchableOpacity>
        </View>

        {/* Search results */}
        {searchResults.length > 0 && (
          <View style={styles.resultsCard}>
            <Text style={styles.sectionLabel}>Search Results</Text>
            {searchResults.map(r => (
              <View key={r.id} style={styles.resultRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials(r.display_name)}</Text>
                </View>
                <View style={styles.resultInfo}>
                  <Text style={styles.resultName}>{r.display_name ?? r.id.slice(0, 8)}</Text>
                  {r.phone ? <Text style={styles.resultSub}>{r.phone}</Text> : null}
                </View>
                <TouchableOpacity style={styles.addBtn} onPress={() => handleAdd(r.id)}>
                  <Text style={styles.addBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Contact list */}
        <Text style={styles.sectionLabel}>My Contacts</Text>
        {loadingContacts ? (
          <ActivityIndicator color="#6aa2ff" style={{ marginTop: 20 }} />
        ) : contacts.length === 0 ? (
          <Text style={styles.emptyText}>No contacts yet. Search for people above.</Text>
        ) : (
          <FlatList
            data={contacts}
            keyExtractor={item => item.contact_id}
            renderItem={({ item }) => {
              const pkt = item.latest_packet;
              const color = statusColor(pkt?.status);
              return (
                <View style={styles.contactCard}>
                  <View style={[styles.avatar, { borderColor: color, borderWidth: 2 }]}>
                    <Text style={styles.avatarText}>{initials(item.profile.display_name)}</Text>
                  </View>
                  <View style={styles.contactInfo}>
                    <Text style={styles.contactName}>
                      {item.nickname ?? item.profile.display_name ?? item.contact_id.slice(0, 8)}
                      {item.nickname ? (
                        <Text style={styles.contactNickSub}> ({item.profile.display_name})</Text>
                      ) : null}
                    </Text>
                    <View style={styles.statusRow}>
                      <View style={[styles.statusDot, { backgroundColor: color }]} />
                      <Text style={[styles.statusText, { color }]}>{pkt?.status ?? 'UNKNOWN'}</Text>
                      <Text style={styles.lastSeen}>{timeSince(pkt?.created_at ?? null)}</Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => handleRemove(item.contact_id)}>
                    <Text style={styles.removeText}>✕</Text>
                  </TouchableOpacity>
                </View>
              );
            }}
            contentContainerStyle={{ paddingBottom: 100 }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f172a' },
  container: { flex: 1, padding: 20, paddingTop: 24 },
  title: { color: '#f8fafc', fontSize: 26, fontWeight: '700', marginBottom: 4 },
  subtitle: { color: '#64748b', fontSize: 13, marginBottom: 20 },
  searchRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  searchInput: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 12,
    color: '#f1f5f9',
    fontSize: 14,
  },
  searchBtn: {
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnText: { color: '#fff', fontWeight: '700' },
  resultsCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  resultInfo: { flex: 1 },
  resultName: { color: '#f1f5f9', fontSize: 14, fontWeight: '600' },
  resultSub: { color: '#64748b', fontSize: 12, marginTop: 2 },
  addBtn: {
    backgroundColor: '#16a34a',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  addBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  sectionLabel: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  emptyText: { color: '#334155', fontSize: 14, textAlign: 'center', marginTop: 20 },
  contactCard: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#94a3b8', fontSize: 15, fontWeight: '700' },
  contactInfo: { flex: 1 },
  contactName: { color: '#f1f5f9', fontSize: 15, fontWeight: '600' },
  contactNickSub: { color: '#64748b', fontSize: 13, fontWeight: '400' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '700' },
  lastSeen: { color: '#475569', fontSize: 11, marginLeft: 4 },
  removeText: { color: '#334155', fontSize: 18, padding: 4 },
});
