import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function requiredFirebaseEnv(value: string | undefined, name: string) {
  if (!value) {
    throw new Error(`Missing required Firebase environment variable: ${name}`);
  }
  return value;
}

const firebaseConfig = {
  apiKey: requiredFirebaseEnv(
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    "EXPO_PUBLIC_FIREBASE_API_KEY",
  ),
  authDomain: requiredFirebaseEnv(
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    "EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN",
  ),
  projectId: requiredFirebaseEnv(
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    "EXPO_PUBLIC_FIREBASE_PROJECT_ID",
  ),
  storageBucket: requiredFirebaseEnv(
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    "EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET",
  ),
  messagingSenderId: requiredFirebaseEnv(
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    "EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  ),
  appId: requiredFirebaseEnv(
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    "EXPO_PUBLIC_FIREBASE_APP_ID",
  ),
  measurementId: requiredFirebaseEnv(
    process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID,
    "EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID",
  ),
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export default function HomeScreen() {

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.keyboardAvoidingView}
    >
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <ThemedView style={styles.heroSection}>
            <ThemedText type="title" style={styles.title}>
              Bird Alert 🦜
            </ThemedText>
          </ThemedView>
          <View style={styles.loginContainer}>
            <TextInput
              placeholder="Enter your email"
              placeholderTextColor="#667365"
              style={styles.loginInput}
            />
            <TextInput
              placeholder="Enter your password"
              placeholderTextColor="#667365"
              secureTextEntry
              style={styles.loginInput}
            />
            <Pressable style={styles.loginButton}>
              <Text style={styles.loginButtonText}>Login</Text>
            </Pressable>
            <Pressable style={styles.signupButton}>
              <Text style={styles.signupButtonText}>Sign Up</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    flex: 1,
  },
  container: {
    backgroundColor: '#DCDDD2',
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeArea: {
    backgroundColor: '#DCDDD2',
    flex: 1,
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
    maxWidth: MaxContentWidth,
  },
  content: {
    flexGrow: 1,
    gap: Spacing.three,
  },
  heroSection: {
    flexDirection: 'row',
    paddingTop: 30,
    paddingLeft: Spacing.four,
    flex: 0,
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
    backgroundColor: '#DCDDD2',
  },
  title: {
    color: '#203E32',
    fontSize: 32,
    fontWeight: 'bold',
    fontStyle: 'italic',
    textDecorationLine: 'underline',
    textDecorationColor: '#3b2603',
  },
  loginContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginInput: {
    width: '90%',
    padding: Spacing.three,
    color: '#203E32',
    borderWidth: 1,
    borderColor: '#667365',
    borderRadius: 15,
    marginBottom: Spacing.three,
  },
  loginButton: {
    width: '90%',
    padding: Spacing.three,
    backgroundColor: '#203E32',
    color: '#FFFFFF',
    borderRadius: 15,
    marginBottom: Spacing.two,
  },
  loginButtonText: {
    color: '#FFFFFF',
    textAlign: 'center',
  },
  signupButton: {
    width: '90%',
    padding: Spacing.three,
    backgroundColor: '#DCDDD2',
    borderColor: '#203E32',
    borderWidth: 1,
    borderRadius: 15,
    marginBottom: Spacing.two,
  },
  signupButtonText: {
    color: '#203E32',
    textAlign: 'center',
  },

});
