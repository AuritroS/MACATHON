import { View, Text, StyleSheet } from "react-native";

export default function AlertsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>Alerts</Text>
      <Text style={styles.title}>Alert routing will live here.</Text>
      <Text style={styles.body}>
        This placeholder keeps the mobile shell aligned with the supplied navigation design while the alert workflow is built.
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
    color: "#ff716c",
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
