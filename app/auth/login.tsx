import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, ImageBackground } from 'react-native';
import { useRouter } from 'expo-router';

export default function LoginPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);

  const validateForm = () => {
    if (!formData.email.trim() ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email) ||
        !formData.password) {
      setErrors(['One of the inputs is incorrect']);
      return false;
    }
    setErrors([]);
    return true;
  };

  const handleSubmit = () => {
    if (validateForm()) {
      Alert.alert('Success', 'Login successful!');
      router.replace('/(tabs)/events');
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors.length > 0) {
      setErrors([]);
    }
  };

  return (
    <ImageBackground
      source={require('../../assets/background.jpg')}
      style={styles.container}
      resizeMode="cover"
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.title}>Log In</Text>

          <View style={styles.formContainer}>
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
          </View>

          {/* Forgot Password */}
          <Text style={styles.forgotPassword}>Forgot Password?</Text>

          {/* Login Button */}
          <TouchableOpacity style={styles.button} onPress={handleSubmit}>
            <Text style={styles.buttonText}>Login</Text>
          </TouchableOpacity>

          {/* Error Messages */}
          {errors.length > 0 && (
            <Text style={styles.errorText}>{errors[0]}</Text>
          )}

          {/* Don't have account */}
          <Text style={styles.linkText}>
            Don't have an account?{' '}
            <Text onPress={() => router.push('/auth/signup')} style={styles.linkBold}>
              Sign Up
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
    marginBottom: 20,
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
  forgotPassword: {
    fontSize: 16,
    color: '#E88F59',
    textAlign: 'center',
    textDecorationLine: 'underline',
    marginBottom: 20,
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
