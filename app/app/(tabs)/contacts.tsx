import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  SectionList,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Linking,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  getLocalProfile,
  searchProfiles,
  type Profile,
} from "@/lib/profile-store";
import {
  getContacts,
  addContact,
  removeContact,
  type ContactWithLatest,
} from "@/lib/contacts-store";
import { timeSince } from "@/lib/hazardPresentation";
import { useTheme, statusColors } from "@/lib/tokens";
import { chrome, radius, scaleFont, scaleSize, screenGutter, spacing } from "@/lib/design-system";

function errorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== "object") return fallback;

  const maybeError = error as {
    code?: string;
    message?: string;
    details?: string;
  };

  if (maybeError.code === "23505") {
    return "This account is already in your contacts.";
  }

  if (maybeError.code === "23503") {
    return "That account could not be found. Refresh and try again.";
  }

  if (
    typeof maybeError.message === "string" &&
    maybeError.message.toLowerCase().includes("own contacts")
  ) {
    return "You cannot add your own account as a contact.";
  }

  if (typeof maybeError.message === "string" && maybeError.message.trim()) {
    return maybeError.message;
  }

  if (typeof maybeError.details === "string" && maybeError.details.trim()) {
    return maybeError.details;
  }

  return fallback;
}

function redirectToProfileSetup() {
  Alert.alert(
    "Profile Required",
    "You need to create your account profile before adding contacts.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Set Up Profile",
        onPress: () => router.push("/profile"),
      },
    ],
  );
}

function getStatusColor(status: string | null | undefined): string {
  if (status === "DANGER") return statusColors.DANGER;
  if (status === "SAFE") return statusColors.SAFE;
  return statusColors.UNKNOWN;
}

function initials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatLocation(
  lat: number | null | undefined,
  lng: number | null | undefined,
): string {
  if (lat == null || lng == null) return "No GPS";
  return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
}

function ContactCard({
  contact,
  onRemove,
}: {
  contact: ContactWithLatest;
  onRemove: (contactProfileId: string) => void;
}) {
  const theme = useTheme();
  const packet = contact.latest_packet;
  const statusColor = getStatusColor(packet?.status);
  const displayName =
    contact.nickname ??
    contact.profile.display_name ??
    contact.profile.full_name ??
    contact.contact_id.slice(0, 8);

  return (
    <View
      style={[
        styles.contactCard,
        { backgroundColor: theme.surface, borderColor: theme.borderSubtle },
      ]}
    >
      <View style={styles.contactCardTop}>
        <View style={styles.contactIdentity}>
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: theme.surfaceHigh,
                borderColor: theme.borderSubtle,
              },
            ]}
          >
            <Text style={[styles.avatarText, { color: theme.textMuted }]}>
              {initials(
                contact.profile.display_name ?? contact.profile.full_name,
              )}
            </Text>
          </View>
          <View style={styles.identityText}>
            <Text style={[styles.contactName, { color: theme.textPrimary }]}>
              {displayName}
            </Text>
            <Text style={[styles.contactSub, { color: theme.textMuted }]}>
              {contact.profile.display_name &&
              contact.nickname &&
              contact.profile.display_name !== contact.nickname
                ? contact.profile.display_name
                : (contact.profile.full_name ?? "Emergency contact")}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => onRemove(contact.contact_id)}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="close" size={scaleSize(16)} color={theme.textDisabled} />
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.statusPill,
          {
            backgroundColor: `${statusColor}18`,
            borderColor: `${statusColor}44`,
          },
        ]}
      >
        <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
        <Text style={[styles.statusText, { color: statusColor }]}>
          {packet?.status ?? "UNKNOWN"}
        </Text>
        <Text style={[styles.statusTime, { color: theme.textMuted }]}>
          {timeSince(packet?.created_at ?? null)}
        </Text>
      </View>

      {packet?.note ? (
        <Text style={[styles.contactNote, { color: theme.textSecondary }]}>
          {packet.note}
        </Text>
      ) : null}

      <View style={styles.detailGrid}>
        <TouchableOpacity
          style={[
            styles.detailCard,
            {
              backgroundColor: theme.surfaceHigh,
              borderColor: theme.borderSubtle,
            },
          ]}
          disabled={packet?.lat == null || packet?.lng == null}
          activeOpacity={0.7}
          onPress={() => {
            if (packet?.lat == null || packet?.lng == null) return;
            const url = Platform.select({
              ios: `maps://app?ll=${packet.lat},${packet.lng}`,
              android: `geo:${packet.lat},${packet.lng}?q=${packet.lat},${packet.lng}`,
              default: `https://maps.google.com/?q=${packet.lat},${packet.lng}`,
            });
            void Linking.openURL(url);
          }}
        >
          <View style={styles.detailLabelRow}>
            <Ionicons name="map-outline" size={scaleSize(10)} color={theme.textDisabled} />
            <Text style={[styles.detailLabel, { color: theme.textDisabled }]}>
              Location
            </Text>
          </View>
          <Text
            style={[
              styles.detailValue,
              {
                color:
                  packet?.lat != null ? theme.primary : theme.textSecondary,
              },
            ]}
          >
            {formatLocation(packet?.lat, packet?.lng)}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.detailCard,
            {
              backgroundColor: theme.surfaceHigh,
              borderColor: theme.borderSubtle,
            },
          ]}
          disabled={!contact.profile.phone}
          activeOpacity={0.7}
          onPress={() => {
            if (!contact.profile.phone) return;
            void Linking.openURL(`tel:${contact.profile.phone}`);
          }}
        >
          <View style={styles.detailLabelRow}>
            <Ionicons
              name="call-outline"
              size={scaleSize(10)}
              color={theme.textDisabled}
            />
            <Text style={[styles.detailLabel, { color: theme.textDisabled }]}>
              Phone
            </Text>
          </View>
          <Text
            style={[
              styles.detailValue,
              {
                color: contact.profile.phone
                  ? theme.primary
                  : theme.textSecondary,
              },
            ]}
          >
            {contact.profile.phone ?? "Not provided"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.metaStack}>
        {contact.profile.blood_type ? (
          <Text style={[styles.metaLine, { color: theme.textFaint }]}>
            Blood type: {contact.profile.blood_type}
          </Text>
        ) : null}
        {contact.profile.medical_notes ? (
          <Text style={[styles.metaLine, { color: theme.textFaint }]}>
            Medical: {contact.profile.medical_notes}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

type ContactSection = {
  title: string;
  accent: string;
  data: ContactWithLatest[];
};

function groupContacts(contacts: ContactWithLatest[]): ContactSection[] {
  const buckets: Record<"DANGER" | "UNKNOWN" | "SAFE", ContactWithLatest[]> = {
    DANGER: [],
    UNKNOWN: [],
    SAFE: [],
  };
  for (const c of contacts) {
    const status = (c.latest_packet?.status ??
      "UNKNOWN") as keyof typeof buckets;
    (buckets[status] ?? buckets.UNKNOWN).push(c);
  }
  const sections: ContactSection[] = [];
  if (buckets.DANGER.length > 0)
    sections.push({
      title: "Danger",
      accent: statusColors.DANGER,
      data: buckets.DANGER,
    });
  if (buckets.UNKNOWN.length > 0)
    sections.push({
      title: "Unknown",
      accent: statusColors.UNKNOWN,
      data: buckets.UNKNOWN,
    });
  if (buckets.SAFE.length > 0)
    sections.push({
      title: "Safe",
      accent: statusColors.SAFE,
      data: buckets.SAFE,
    });
  return sections;
}

export default function ContactsTabScreen() {
  const theme = useTheme();
  const [myProfileId, setMyProfileId] = useState<string | null>(null);
  const [contacts, setContacts] = useState<ContactWithLatest[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [searching, setSearching] = useState(false);
  const [addingContactId, setAddingContactId] = useState<string | null>(null);

  useEffect(() => {
    async function bootstrap() {
      try {
        const profile = await getLocalProfile();
        if (!profile) {
          setLoadingContacts(false);
          return;
        }

        setMyProfileId(profile.id);
        const data = await getContacts(profile.id);
        setContacts(data);
      } catch (error) {
        Alert.alert(
          "Error",
          errorMessage(error, "Failed to load contacts. Check connection."),
        );
      } finally {
        setLoadingContacts(false);
      }
    }

    void bootstrap();
  }, []);

  const loadContacts = useCallback(async (profileId: string) => {
    const nextContacts = await getContacts(profileId);
    setContacts(nextContacts);
  }, []);

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    if (!myProfileId) {
      redirectToProfileSetup();
      return;
    }

    setSearching(true);
    try {
      const results = await searchProfiles(searchQuery.trim());
      const addedIds = new Set(contacts.map((c) => c.contact_id));
      setSearchResults(
        results.filter(
          (result) => result.id !== myProfileId && !addedIds.has(result.id),
        ),
      );
    } catch (error) {
      Alert.alert(
        "Error",
        errorMessage(error, "Search failed. Check connection."),
      );
    } finally {
      setSearching(false);
    }
  }

  async function handleAdd(contactProfileId: string) {
    if (!myProfileId) {
      redirectToProfileSetup();
      return;
    }

    setAddingContactId(contactProfileId);
    try {
      await addContact(myProfileId, contactProfileId);
      await loadContacts(myProfileId);
      setSearchResults((prev) =>
        prev.filter((result) => result.id !== contactProfileId),
      );
    } catch (error) {
      Alert.alert("Error", errorMessage(error, "Could not add contact."));
    } finally {
      setAddingContactId((current) =>
        current === contactProfileId ? null : current,
      );
    }
  }

  function handleRemove(contactProfileId: string) {
    if (!myProfileId) return;
    Alert.alert("Remove Contact", "Remove this person from your contacts?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeContact(myProfileId, contactProfileId);
          await loadContacts(myProfileId);
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <SectionList
        sections={groupContacts(contacts)}
        keyExtractor={(item) => item.contact_id}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeading}>
            <Text style={[styles.sectionLabel, { color: theme.textFaint }]}>
              {section.title}
            </Text>
            <Text style={[styles.sectionCount, { color: theme.textDisabled }]}>
              {section.data.length}
            </Text>
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Contacts
            </Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              Monitor your network&apos;s status and access emergency details at a
              glance.
            </Text>

            <View
              style={[
                styles.searchShell,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <View style={styles.searchInputRow}>
                <Ionicons name="search" size={scaleSize(16)} color={theme.textDisabled} />
                <TextInput
                  style={[styles.searchInput, { color: theme.textSecondary }]}
                  value={searchQuery}
                  onChangeText={(text) => {
                    setSearchQuery(text);
                    if (!text.trim()) setSearchResults([]);
                  }}
                  placeholder="Search by name or phone"
                  placeholderTextColor={theme.textDisabled}
                  onSubmitEditing={handleSearch}
                  returnKeyType="search"
                />
              </View>

              <TouchableOpacity
                style={[styles.searchBtn, { backgroundColor: theme.primary }]}
                onPress={handleSearch}
                disabled={searching}
              >
                {searching ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.searchBtnText}>Search</Text>
                )}
              </TouchableOpacity>
            </View>

            {searchResults.length > 0 ? (
              <View
                style={[
                  styles.resultsCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.borderSubtle,
                  },
                ]}
              >
                <Text style={[styles.sectionLabel, { color: theme.textFaint }]}>
                  Search Results
                </Text>
                {searchResults.map((result) => (
                  <View key={result.id} style={styles.resultRow}>
                    <View
                      style={[
                        styles.resultAvatar,
                        { backgroundColor: theme.surfaceHigh },
                      ]}
                    >
                      <Text
                        style={[
                          styles.resultAvatarText,
                          { color: theme.textMuted },
                        ]}
                      >
                        {initials(result.display_name ?? result.full_name)}
                      </Text>
                    </View>
                    <View style={styles.resultInfo}>
                      <Text
                        style={[
                          styles.resultName,
                          { color: theme.textPrimary },
                        ]}
                      >
                        {result.display_name ??
                          result.full_name ??
                          result.id.slice(0, 8)}
                      </Text>
                      <Text
                        style={[styles.resultSub, { color: theme.textFaint }]}
                      >
                        {result.phone ??
                          result.email ??
                          "No contact info on file"}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.addBtn, { backgroundColor: theme.safe }]}
                      onPress={() => handleAdd(result.id)}
                      disabled={addingContactId === result.id}
                    >
                      {addingContactId === result.id ? (
                        <ActivityIndicator color="#fff" size="small" />
                      ) : (
                        <Text style={styles.addBtnText}>Add</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <ContactCard contact={item} onRemove={handleRemove} />
        )}
        ListEmptyComponent={
          loadingContacts ? (
            <ActivityIndicator color={theme.primary} style={styles.loader} />
          ) : (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderSubtle,
                },
              ]}
            >
              <Ionicons
                name="people-outline"
                size={scaleSize(28)}
                color={theme.textDisabled}
              />
              <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
                No contacts yet
              </Text>
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                Search for people above to build your emergency contact list.
              </Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  listContent: {
    paddingHorizontal: screenGutter,
    paddingTop: spacing.md,
    paddingBottom: scaleSize(96),
    gap: spacing.sm,
  },
  headerWrap: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: scaleFont(15),
    lineHeight: scaleFont(15),
    fontWeight: "800",
    letterSpacing: scaleSize(0.8),
    textTransform: "uppercase",
  },
  subtitle: {
    fontSize: scaleFont(12),
    lineHeight: scaleFont(16),
    marginTop: scaleSize(-2),
  },
  searchShell: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.xs,
    gap: spacing.xs,
    ...chrome.ambientShadow,
  },
  searchInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: scaleSize(6),
  },
  searchInput: {
    flex: 1,
    fontSize: scaleFont(13),
    fontWeight: "500",
  },
  searchBtn: {
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: scaleSize(9),
  },
  searchBtnText: {
    color: "#fff",
    fontSize: scaleFont(11),
    fontWeight: "800",
    letterSpacing: scaleSize(0.5),
    textTransform: "uppercase",
  },
  resultsCard: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  sectionDot: {
    width: scaleSize(6),
    height: scaleSize(6),
    borderRadius: scaleSize(3),
  },
  sectionLabel: {
    flex: 1,
    fontSize: scaleFont(10),
    lineHeight: scaleFont(12),
    fontWeight: "800",
    letterSpacing: scaleSize(0.8),
    textTransform: "uppercase",
  },
  sectionCount: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(12),
    fontWeight: "800",
    letterSpacing: scaleSize(0.8),
    textTransform: "uppercase",
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: scaleSize(6),
  },
  resultAvatar: {
    width: scaleSize(32),
    height: scaleSize(32),
    borderRadius: scaleSize(16),
    alignItems: "center",
    justifyContent: "center",
  },
  resultAvatarText: {
    fontSize: scaleFont(12),
    fontWeight: "700",
  },
  resultInfo: {
    flex: 1,
  },
  resultName: {
    fontSize: scaleFont(13),
    fontWeight: "700",
  },
  resultSub: {
    fontSize: scaleFont(10),
    marginTop: scaleSize(2),
  },
  addBtn: {
    borderRadius: radius.md,
    paddingHorizontal: scaleSize(12),
    paddingVertical: scaleSize(8),
  },
  addBtnText: {
    color: "#fff",
    fontSize: scaleFont(11),
    fontWeight: "800",
    letterSpacing: scaleSize(0.5),
    textTransform: "uppercase",
  },
  loader: {
    marginTop: spacing.xxl,
  },
  emptyCard: {
    marginTop: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.xs,
  },
  emptyTitle: {
    fontSize: scaleFont(13),
    lineHeight: scaleFont(15),
    fontWeight: "700",
  },
  emptyText: {
    fontSize: scaleFont(11),
    lineHeight: scaleFont(15),
    textAlign: "center",
  },
  contactCard: {
    borderRadius: radius.md,
    borderWidth: chrome.cardBorderWidth,
    padding: spacing.md,
    gap: spacing.sm,
    ...chrome.ambientShadow,
  },
  contactCardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  contactIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
  },
  avatar: {
    width: scaleSize(34),
    height: scaleSize(34),
    borderRadius: scaleSize(17),
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: scaleFont(13),
    fontWeight: "800",
  },
  identityText: {
    flex: 1,
    gap: scaleSize(2),
  },
  contactName: {
    fontSize: scaleFont(13),
    fontWeight: "700",
  },
  contactSub: {
    fontSize: scaleFont(11),
    fontWeight: "500",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: scaleSize(4),
    paddingHorizontal: scaleSize(5),
    paddingVertical: scaleSize(3),
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  statusDot: {
    width: scaleSize(4),
    height: scaleSize(4),
    borderRadius: scaleSize(4),
  },
  detailLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: scaleSize(3),
    marginBottom: scaleSize(2),
  },
  statusText: {
    fontSize: scaleFont(10),
    fontWeight: "800",
    letterSpacing: scaleSize(0.5),
  },
  statusTime: {
    fontSize: scaleFont(10),
    fontWeight: "600",
  },
  contactNote: {
    fontSize: scaleFont(10),
    lineHeight: scaleFont(16),
  },
  detailGrid: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  detailCard: {
    flex: 1,
    borderRadius: radius.sm,
    borderWidth: chrome.cardBorderWidth,
    paddingHorizontal: spacing.sm,
    paddingVertical: scaleSize(5),
    gap: scaleSize(2),
  },
  detailLabel: {
    fontSize: scaleFont(9),
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: scaleSize(0.6),
  },
  detailValue: {
    fontSize: scaleFont(11),
    fontWeight: "600",
  },
  metaStack: {
    gap: scaleSize(3),
  },
  metaLine: {
    fontSize: scaleFont(9),
    lineHeight: scaleFont(12),
  },
});
