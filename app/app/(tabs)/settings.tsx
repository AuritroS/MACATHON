import { View, Text, StyleSheet } from "react-native";

export default function SettingsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>Settings</Text>
      <Text style={styles.title}>Operator preferences.</Text>
      <Text style={styles.body}>
        This placeholder matches the supplied mobile shell and keeps the bottom navigation consistent across the app.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0c0e12",
    padding: 24,
    justifyContent: "center",
  },
  eyebrow: {
    color: "#6ab2ff",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: 12,
  },
  title: {
    color: "#f6f6fc",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 10,
  },
  body: {
    color: "#aaabb0",
    fontSize: 15,
    lineHeight: 22,
  },
});
