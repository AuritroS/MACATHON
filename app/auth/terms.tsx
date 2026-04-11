import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ImageBackground } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';

export default function TermsAndConditionsPage() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const handleAgree = () => {
    if (params.fromSignup === 'true') {
      router.push({
        pathname: '/auth/signup',
        params: {
          fullName: params.fullName,
          email: params.email,
          phoneNumber: params.phoneNumber,
          password: params.password,
          termsAccepted: 'true'
        }
      });
    } else {
      router.push('/auth/signup');
    }
  };

  const handleDecline = () => {
    router.push('/auth/login');
  };

  return (
    <ImageBackground
      source={require('../../assets/background.jpg')}
      style={styles.container}
      resizeMode="cover"
    >
      <View style={styles.card}>
        <Text style={styles.title}>Terms and Conditions</Text>

        <ScrollView style={styles.termsContent}>
          <Text style={styles.sectionTitle}>1. Purpose</Text>
          <Text style={styles.paragraph}>
            This app provides safety alerts, location-based information, and emergency tools for guidance only and does not replace official emergency services.
          </Text>

          <Text style={styles.sectionTitle}>2. Accuracy</Text>
          <Text style={styles.paragraph}>
            Safety ratings and data may not always be accurate, complete, or up to date.
          </Text>

          <Text style={styles.sectionTitle}>3. Location & Data Use</Text>
          <Text style={styles.paragraph}>
            By using the app, you consent to the use of your location and status information, with control over who can access it.
          </Text>

          <Text style={styles.sectionTitle}>4. User Responsibility</Text>
          <Text style={styles.paragraph}>
            You are responsible for the accuracy of the information you share and for your own safety decisions.
          </Text>

          <Text style={styles.sectionTitle}>5. Liability</Text>
          <Text style={styles.paragraph}>
            The app is not liable for any loss, damage, or harm resulting from its use.
          </Text>
        </ScrollView>

        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.declineButton} onPress={handleDecline}>
            <Text style={styles.declineButtonText}>Decline</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.agreeButton} onPress={handleAgree}>
            <Text style={styles.agreeButtonText}>Agree</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  card: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 30,
    padding: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 10.3,
    elevation: 5,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#E88F59',
    textAlign: 'center',
    marginBottom: 20,
  },
  termsContent: {
    flex: 1,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#E88F59',
    marginTop: 15,
    marginBottom: 5,
  },
  paragraph: {
    fontSize: 16,
    color: '#E88F59',
    textAlign: 'justify',
    marginBottom: 10,
  },
  buttonContainer: {
    gap: 15,
  },
  declineButton: {
    backgroundColor: '#FFFBF7',
    borderWidth: 2,
    borderColor: '#EBE0CF',
    height: 67,
    borderRadius: 47,
    justifyContent: 'center',
    alignItems: 'center',
  },
  declineButtonText: {
    color: '#E88F59',
    fontSize: 24,
    fontWeight: 'bold',
  },
  agreeButton: {
    backgroundColor: '#E88F59',
    height: 67,
    borderRadius: 47,
    justifyContent: 'center',
    alignItems: 'center',
  },
  agreeButtonText: {
    color: '#FFFAF0',
    fontSize: 24,
    fontWeight: 'bold',
  },
});
