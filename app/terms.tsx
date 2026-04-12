import { useRouter } from "expo-router";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function TermsScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.topEmergencyButton}
        onPress={() => Alert.alert("Emergency", "Emergency alert triggered.")}
      >
        <Text style={styles.topEmergencyText}>HELP</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.title}>Terms and Conditions</Text>

        <ScrollView style={styles.termsBox}>
          <Text style={styles.termText}>
            By using this app, you agree to allow disaster-related alerts, location-based warnings,
            and emergency status updates to be provided to improve your safety during crisis events.
          </Text>

          <Text style={styles.termText}>
            Your information is handled with privacy controls. Users can choose which contacts are
            allowed to view their location, status updates, and last check-in information.
          </Text>

          <Text style={styles.termText}>
            Privacy settings can be toggled on or off for features such as:
            {"\n"}• live location sharing
            {"\n"}• family visibility
            {"\n"}• nearby affected-user visibility
            {"\n"}• emergency contact access
          </Text>

          <Text style={styles.termText}>
            Users are responsible for ensuring their emergency contact details are accurate and up to date.
            This app aims to support crisis communication, but it does not replace emergency services,
            government instructions, or official rescue operations.
          </Text>

          <Text style={styles.termText}>
            In low-connectivity situations, some services may rely on cached information, satellite support,
            or delayed updates. Features may vary depending on device capability and network conditions.
          </Text>

          <Text style={styles.termText}>
            By pressing “Accept & Continue”, you confirm that you understand these terms and consent
            to the safety and privacy settings described above.
          </Text>
        </ScrollView>

        <TouchableOpacity style={styles.acceptButton} onPress={() => router.push("/emergency")}>
          <Text style={styles.acceptButtonText}>Accept & Continue</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.declineButton} onPress={() => router.push("/")}>
          <Text style={styles.declineButtonText}>Decline</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bottomNav}>
        <TouchableOpacity onPress={() => router.push("/")}>
          <Text style={styles.navItem}>Login</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/signup")}>
          <Text style={styles.navItem}>Sign Up</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/terms")}>
          <Text style={styles.navActive}>Terms</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/emergency")}>
          <Text style={styles.navItem}>Emergency</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f4f4",
    justifyContent: "space-between",
    paddingTop: 55,
    paddingBottom: 25,
    paddingHorizontal: 20,
  },
  topEmergencyButton: {
    alignSelf: "center",
    backgroundColor: "#f7bcbc",
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 18,
    marginBottom: 10,
  },
  topEmergencyText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#7a1111",
  },
  card: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 20,
    borderWidth: 1.5,
    borderColor: "#d9d9d9",
    marginBottom: 14,
  },
  title: {
    fontSize: 28,
    textAlign: "center",
    marginBottom: 16,
    fontWeight: "600",
  },
  termsBox: {
    flex: 1,
    borderWidth: 1.2,
    borderColor: "#d4d4d4",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    backgroundColor: "#fafafa",
  },
  termText: {
    fontSize: 15,
    lineHeight: 23,
    marginBottom: 14,
    color: "#333",
  },
  acceptButton: {
    backgroundColor: "#8ec5ff",
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 10,
  },
  acceptButtonText: {
    textAlign: "center",
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  declineButton: {
    backgroundColor: "#f8cccc",
    borderRadius: 12,
    paddingVertical: 14,
  },
  declineButtonText: {
    textAlign: "center",
    color: "#c0392b",
    fontSize: 16,
    fontWeight: "600",
  },
  bottomNav: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "#fff",
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  navItem: {
    color: "#666",
    fontSize: 14,
  },
  navActive: {
    color: "#2a6fdb",
    fontSize: 14,
    fontWeight: "700",
  },
});