import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

export default function SignUpScreen() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");

  const handleSignUp = () => {
    if (
      email.trim() === "" ||
      phoneNumber.trim() === "" ||
      newPin.trim() === "" ||
      confirmPin.trim() === ""
    ) {
      setError("Please fill in all fields.");
      return;
    }

    if (newPin !== confirmPin) {
      setError("PINs do not match.");
      return;
    }

    if (newPin.length < 4) {
      setError("PIN must be 4 digits.");
      return;
    }

    setError("");
    router.push("/terms");
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.topEmergencyButton}
        onPress={() => Alert.alert("Emergency", "Emergency alert triggered.")}
      >
        <Text style={styles.topEmergencyText}>HELP</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.title}>Sign Up</Text>

        <TextInput
          style={styles.input}
          placeholder="email"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          placeholder="phone number"
          keyboardType="phone-pad"
          value={phoneNumber}
          onChangeText={setPhoneNumber}
        />

        <TextInput
          style={styles.input}
          placeholder="create new PIN"
          keyboardType="numeric"
          secureTextEntry
          maxLength={4}
          value={newPin}
          onChangeText={setNewPin}
        />

        <TextInput
          style={styles.input}
          placeholder="confirm PIN"
          keyboardType="numeric"
          secureTextEntry
          maxLength={4}
          value={confirmPin}
          onChangeText={setConfirmPin}
        />

        {error !== "" && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity style={styles.primaryButton} onPress={handleSignUp}>
          <Text style={styles.primaryButtonText}>Sign Up</Text>
        </TouchableOpacity>

        <Text style={styles.orText}>------------------- or -------------------</Text>

        <TouchableOpacity style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Continue with Google</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Continue with Facebook</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push("/")}>
          <Text style={styles.bottomLink}>Already have an account? Log In</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bottomNav}>
        <TouchableOpacity onPress={() => router.push("/")}>
          <Text style={styles.navItem}>Login</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/signup")}>
          <Text style={styles.navActive}>Sign Up</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/terms")}>
          <Text style={styles.navItem}>Terms</Text>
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
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 24,
    borderWidth: 1.5,
    borderColor: "#d9d9d9",
  },
  title: {
    fontSize: 30,
    textAlign: "center",
    marginBottom: 24,
    fontWeight: "600",
  },
  input: {
    borderWidth: 1.5,
    borderColor: "#cfcfcf",
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    marginBottom: 12,
    backgroundColor: "#fff",
  },
  errorText: {
    color: "red",
    marginBottom: 10,
    textAlign: "center",
  },
  primaryButton: {
    backgroundColor: "#8ec5ff",
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 6,
  },
  primaryButtonText: {
    textAlign: "center",
    color: "#fff",
    fontSize: 17,
    fontWeight: "600",
  },
  orText: {
    textAlign: "center",
    color: "#777",
    marginVertical: 12,
  },
  secondaryButton: {
    borderWidth: 1.2,
    borderColor: "#cfcfcf",
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 10,
    backgroundColor: "#fff",
  },
  secondaryButtonText: {
    textAlign: "center",
    fontSize: 15,
    color: "#333",
  },
  bottomLink: {
    textAlign: "center",
    marginTop: 12,
    color: "#2a6fdb",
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