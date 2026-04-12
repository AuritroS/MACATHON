import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

export default function LoginScreen() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const correctPin = "1234";

  const handleLogin = () => {
    if (pin === "") {
      setError("Please enter your PIN.");
    } else if (pin === correctPin) {
      setError("");
      router.push("/emergency");
    } else {
      setError("Incorrect PIN. Please try again.");
    }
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
        <Text style={styles.title}>Log In</Text>

        <Text style={styles.label}>Enter PIN</Text>
        <TextInput
          style={styles.input}
          placeholder="4-digit PIN"
          keyboardType="numeric"
          secureTextEntry
          maxLength={4}
          value={pin}
          onChangeText={setPin}
        />

        {error !== "" && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity style={styles.primaryButton} onPress={handleLogin}>
          <Text style={styles.primaryButtonText}>Login</Text>
        </TouchableOpacity>

        <Text style={styles.smallText}>Forgot PIN?</Text>

        <Text style={styles.orText}>------------------- or -------------------</Text>

        <TouchableOpacity style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Continue with Google</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Continue with Facebook</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push("/signup")}>
          <Text style={styles.bottomLink}>Need an account? Sign Up</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bottomNav}>
        <TouchableOpacity onPress={() => router.push("/")}>
          <Text style={styles.navActive}>Login</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/signup")}>
          <Text style={styles.navItem}>Sign Up</Text>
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
  label: {
    fontSize: 16,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1.5,
    borderColor: "#cfcfcf",
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    marginBottom: 10,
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
  smallText: {
    textAlign: "center",
    marginTop: 10,
    marginBottom: 12,
    color: "#666",
  },
  orText: {
    textAlign: "center",
    color: "#777",
    marginBottom: 12,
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