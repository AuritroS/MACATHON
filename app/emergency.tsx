import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

export default function EmergencyScreen() {
  const router = useRouter();
  const [status, setStatus] = useState("I'm Safe");
  const [notes, setNotes] = useState("");

  const handleHelp = () => {
    Alert.alert("Emergency Triggered", "Your emergency request has been sent.");
  };

  const handleUpdateStatus = () => {
    Alert.alert("Status Updated", `Status: ${status}\nNotes: ${notes || "None"}`);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.topEmergencyButton} onPress={handleHelp}>
        <Text style={styles.topEmergencyText}>HELP</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.title}>Emergency Actions</Text>

        <TouchableOpacity style={styles.bigHelpButton} onPress={handleHelp}>
          <Text style={styles.bigHelpText}>HELP!!!</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Update My Status</Text>

        <View style={styles.statusRow}>
          <TouchableOpacity
            style={[styles.statusButton, status === "I'm Safe" && styles.statusActiveSafe]}
            onPress={() => setStatus("I'm Safe")}
          >
            <Text style={styles.statusText}>I'm Safe</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statusButton, status === "I'm In Danger" && styles.statusActiveDanger]}
            onPress={() => setStatus("I'm In Danger")}
          >
            <Text style={styles.statusText}>I'm In Danger</Text>
          </TouchableOpacity>
        </View>

        <TextInput
          style={styles.notesBox}
          placeholder="Additional Notes"
          multiline
          value={notes}
          onChangeText={setNotes}
        />

        <TouchableOpacity style={styles.updateButton} onPress={handleUpdateStatus}>
          <Text style={styles.updateButtonText}>Update My Status</Text>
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
          <Text style={styles.navItem}>Terms</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/emergency")}>
          <Text style={styles.navActive}>Emergency</Text>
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
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 22,
    borderWidth: 1.5,
    borderColor: "#d9d9d9",
  },
  title: {
    fontSize: 28,
    textAlign: "center",
    marginBottom: 20,
    fontWeight: "600",
  },
  bigHelpButton: {
    backgroundColor: "#f7c9c9",
    borderRadius: 20,
    paddingVertical: 30,
    marginBottom: 22,
  },
  bigHelpText: {
    textAlign: "center",
    fontSize: 28,
    fontWeight: "700",
    color: "#7a1111",
  },
  sectionTitle: {
    fontSize: 18,
    textAlign: "center",
    marginBottom: 14,
    fontWeight: "600",
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
    gap: 10,
  },
  statusButton: {
    flex: 1,
    borderWidth: 1.2,
    borderColor: "#cfcfcf",
    borderRadius: 12,
    paddingVertical: 14,
    backgroundColor: "#fff",
  },
  statusActiveSafe: {
    backgroundColor: "#ccefd3",
    borderColor: "#6ab07a",
  },
  statusActiveDanger: {
    backgroundColor: "#ffd1d1",
    borderColor: "#d66",
  },
  statusText: {
    textAlign: "center",
    fontSize: 15,
    fontWeight: "600",
  },
  notesBox: {
    minHeight: 130,
    borderWidth: 1.4,
    borderColor: "#cfcfcf",
    borderRadius: 12,
    padding: 14,
    textAlignVertical: "top",
    marginBottom: 16,
    backgroundColor: "#fff",
  },
  updateButton: {
    backgroundColor: "#9fe3ac",
    borderRadius: 12,
    paddingVertical: 14,
  },
  updateButtonText: {
    textAlign: "center",
    color: "#1d5e2b",
    fontSize: 16,
    fontWeight: "700",
  },
  bottomNav: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "#fff",
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#ddd",
    marginTop: 15,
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