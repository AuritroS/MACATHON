import { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, ImageBackground } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';

export default function SignUpPage() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
  });
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);

  // Restore form data when returning from Terms
  useEffect(() => {
    if (params.fullName) {
      setFormData({
        fullName: params.fullName as string,
        email: params.email as string,
        phoneNumber: params.phoneNumber as string,
        password: params.password as string,
      });
      setTermsAccepted(params.termsAccepted === 'true');
    }
  }, [params.fullName, params.email, params.phoneNumber, params.password, params.termsAccepted]);

  const validateForm = () => {
    if (!formData.fullName.trim() ||
        !formData.email.trim() ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email) ||
        !formData.phoneNumber.trim() ||
        !/^\+?[\d\s-()]+$/.test(formData.phoneNumber) ||
        !formData.password ||
        formData.password.length < 8 ||
        !termsAccepted) {
      setErrors(['One of the inputs is incorrect']);
      return false;
    }
    setErrors([]);
    return true;
  };

  const handleSubmit = () => {
    if (validateForm()) {
      Alert.alert('Success', 'Sign up successful! Please log in.');
      router.replace('/auth/login');
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors.length > 0) {
      setErrors([]);
    }
  };

  const navigateToTerms = () => {
    router.push({
      pathname: '/auth/terms',
      params: {
        ...formData,
        termsAccepted: termsAccepted.toString(),
        fromSignup: 'true'
      }
    });
  };

  return (
    <ImageBackground
      source={require('../../assets/background.jpg')}
      style={styles.container}
      resizeMode="cover"
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.title}>Sign Up</Text>

          <View style={styles.formContainer}>
            {/* Full Name */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                value={formData.fullName}
                onChangeText={(value) => handleInputChange('fullName', value)}
                placeholder="Full Name"
                placeholderTextColor="#D9C9AC"
              />
            </View>

            {/* Email */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                value={formData.email}
                onChangeText={(value) => handleInputChange('email', value)}
                placeholder="Email"
                placeholderTextColor="#D9C9AC"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* Phone Number */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                value={formData.phoneNumber}
                onChangeText={(value) => handleInputChange('phoneNumber', value)}
                placeholder="Phone Number"
                placeholderTextColor="#D9C9AC"
                keyboardType="phone-pad"
              />
            </View>

            {/* Password */}
            <View style={styles.inputContainer}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={formData.password}
                onChangeText={(value) => handleInputChange('password', value)}
                placeholder="Password"
                placeholderTextColor="#D9C9AC"
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
              >
                <Text style={styles.eyeText}>{showPassword ? '👁️' : '👁️‍🗨️'}</Text>
              </TouchableOpacity>
            </View>

            {/* Terms Checkbox */}
            <View style={styles.termsContainer}>
              <TouchableOpacity
                onPress={() => setTermsAccepted(!termsAccepted)}
                style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}
              >
                {termsAccepted && <Text style={styles.checkmark}>✓</Text>}
              </TouchableOpacity>
              <Text style={styles.termsText}>
                I agree to the{' '}
                <Text onPress={navigateToTerms} style={styles.termsLink}>
                  Terms and Conditions.
                </Text>
              </Text>
            </View>
          </View>

          {/* Sign Up Button */}
          <TouchableOpacity style={styles.button} onPress={handleSubmit}>
            <Text style={styles.buttonText}>Sign Up</Text>
          </TouchableOpacity>

          {/* Error Messages */}
          {errors.length > 0 && (
            <Text style={styles.errorText}>{errors[0]}</Text>
          )}

          {/* Already have account */}
          <Text style={styles.linkText}>
            Already have an account?{' '}
            <Text onPress={() => router.push('/auth/login')} style={styles.linkBold}>
              Log In
            </Text>
          </Text>
        </View>
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 30,
    padding: 30,
    shadowColor: '#000',
    shadowOffset: { width: 6, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 10.3,
    elevation: 8,
  },
  title: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#E88F59',
    textAlign: 'center',
    marginBottom: 30,
  },
  formContainer: {
    gap: 20,
    marginBottom: 30,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(252, 204, 143, 0.07)',
    borderWidth: 2,
    borderColor: '#E0CEB3',
    borderRadius: 47,
    height: 67,
    paddingHorizontal: 20,
  },
  input: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: '#E88F59',
  },
  eyeButton: {
    padding: 5,
  },
  eyeText: {
    fontSize: 20,
  },
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 10,
  },
  checkbox: {
    width: 26,
    height: 27,
    borderWidth: 2,
    borderColor: '#D9C9AC',
    borderRadius: 5,
    backgroundColor: '#FFFBF7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#E88F59',
  },
  checkmark: {
    color: 'white',
    fontSize: 18,
  },
  termsText: {
    flex: 1,
    fontSize: 16,
    color: '#E88F59',
  },
  termsLink: {
    fontWeight: 'bold',
    textDecorationLine: 'underline',
  },
  button: {
    backgroundColor: '#E88F59',
    height: 67,
    borderRadius: 47,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  buttonText: {
    color: '#FFFAF0',
    fontSize: 24,
    fontWeight: 'bold',
  },
  errorText: {
    color: 'red',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 10,
  },
  linkText: {
    fontSize: 16,
    color: '#E88F59',
    textAlign: 'center',
  },
  linkBold: {
    fontWeight: 'bold',
  },
});
