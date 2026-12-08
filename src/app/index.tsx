import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import {
  createBird,
  firebaseErrorDetails,
  observeAuth,
  persistPhoto,
  signIn,
  signOutUser,
  signUp,
  subscribeToBirds,
  updateBirdReaction,
  type Bird,
  type FirebaseUser,
  type Reaction,
} from '@/lib/firebase';
import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function exifNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === 'string') {
    const [numeratorText, denominatorText] = value.split('/');
    const numerator = Number(numeratorText);
    const denominator = denominatorText === undefined ? 1 : Number(denominatorText);
    return Number.isFinite(numerator) && Number.isFinite(denominator) && denominator !== 0
      ? numerator / denominator
      : null;
  }

  if (typeof value === 'object' && value !== null && 'numerator' in value) {
    const rational = value as { numerator: unknown; denominator?: unknown };
    const numerator = Number(rational.numerator);
    const denominator = rational.denominator === undefined ? 1 : Number(rational.denominator);
    return Number.isFinite(numerator) && Number.isFinite(denominator) && denominator !== 0
      ? numerator / denominator
      : null;
  }

  return null;
}

function coordinateFromExif(value: unknown, reference: unknown): number | null {
  const parts = Array.isArray(value)
    ? value.map(exifNumber)
    : typeof value === 'string' && value.includes(',')
      ? value.split(',').map((part) => exifNumber(part.trim()))
      : [exifNumber(value)];

  if (parts.some((part) => part === null)) {
    return null;
  }

  const degrees = parts[0];
  const minutes = parts[1] ?? 0;
  const seconds = parts[2] ?? 0;
  if (degrees === null || minutes === null || seconds === null) {
    return null;
  }

  const decimal = Math.abs(degrees) + minutes / 60 + seconds / 3600;
  const direction = typeof reference === 'string' ? reference.toUpperCase() : '';
  return degrees < 0 || direction === 'S' || direction === 'W' ? -decimal : decimal;
}

function locationFromExif(exif: Record<string, unknown> | null | undefined) {
  if (!exif) {
    return null;
  }

  const latitude = coordinateFromExif(exif.GPSLatitude, exif.GPSLatitudeRef);
  const longitude = coordinateFromExif(exif.GPSLongitude, exif.GPSLongitudeRef);

  if (
    latitude === null ||
    longitude === null ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return null;
  }

  return `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`;
}

async function currentLocation() {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    return null;
  }

  const { coords } = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return `${coords.latitude.toFixed(4)}°, ${coords.longitude.toFixed(4)}°`;
}

export default function HomeScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [birds, setBirds] = useState<Bird[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoLocation, setPhotoLocation] = useState<string | null>(null);
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  useEffect(() => {
    const unsubscribe = observeAuth((currentUser) => {
      setUser(currentUser);
      setBirds([]);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    return subscribeToBirds(
      user.uid,
      (nextBirds) => setBirds(nextBirds),
      (error) => {
        console.error('Error loading bird sightings:', error);
        Alert.alert('Could not load sightings', firebaseErrorDetails(error));
      },
    );
  }, [user]);

  const resetDraft = () => {
    setTitle('');
    setDescription('');
    setPhotoUri(null);
    setPhotoLocation(null);
    setIsGettingLocation(false);
  };

  const closeAddModal = () => {
    setIsAddModalVisible(false);
    resetDraft();
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Camera access needed',
          'Allow camera access to photograph a bird for your sighting.',
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        cameraType: ImagePicker.CameraType.back,
        allowsEditing: false,
        exif: true,
        quality: 0.85,
      });

      if (!result.canceled) {
        const photo = result.assets[0];
        const persistentPhotoUri = await persistPhoto(photo.uri);
        const exifLocation = locationFromExif(photo.exif);
        setPhotoUri(persistentPhotoUri);
        setPhotoLocation(exifLocation);
        setIsGettingLocation(true);

        try {
          setPhotoLocation((await currentLocation()) ?? exifLocation);
        } catch (error) {
          console.warn('Could not get current bird location:', error);
          setPhotoLocation(exifLocation);
        } finally {
          setIsGettingLocation(false);
        }
      }
    } catch (error) {
      console.error('Error taking bird photo:', error);
      Alert.alert('Could not open camera', 'Please try taking the photo again.');
    }
  };

  const addBird = async () => {
    if (!user || !title.trim() || !photoUri) {
      return;
    }

    setIsSaving(true);
    try {
      await createBird(user, {
        title,
        location: photoLocation,
        description,
        photoUri,
      });
      closeAddModal();
    } catch (error) {
      console.error('Error saving bird sighting:', error);
      Alert.alert(
        'Could not save bird',
        firebaseErrorDetails(error),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const setReaction = async (bird: Bird, reaction: Exclude<Reaction, null>) => {
    if (!user) {
      return;
    }

    try {
      await updateBirdReaction(user.uid, bird.id, bird.reaction, reaction);
    } catch (error) {
      console.error('Error updating bird reaction:', error);
      Alert.alert('Could not update reaction', firebaseErrorDetails(error));
    }
  };

  const handleLogin = async () => {
    try {
      await signIn(email, password);
      setEmail('');
      setPassword('');
    } catch (error) {
      console.error('Error signing in:', error);
    }
  };

  const handleSignUp = async () => {
    try {
      await signUp(email, password);
    } catch (error) {
      console.error('Error signing up:', error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOutUser();
      setEmail('');
      setPassword('');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  if (!user) {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
      >
        <SafeAreaView style={styles.safeArea}>
          <ScrollView
            contentContainerStyle={styles.loginContent}
            keyboardShouldPersistTaps="handled"
          >
            <ThemedView style={styles.loginHero}>
              <ThemedText type="title" style={styles.title}>
                Bird Alert 🦜
              </ThemedText>
              <Text style={styles.eyebrow}>A field journal for every feathered friend</Text>
            </ThemedView>
            <View style={styles.loginContainer}>
              <TextInput
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                placeholder="Enter your email"
                placeholderTextColor={colors.muted}
                style={styles.loginInput}
                value={email}
                onChangeText={setEmail}
              />
              <TextInput
                autoComplete="password"
                placeholder="Enter your password"
                placeholderTextColor={colors.muted}
                secureTextEntry
                style={styles.loginInput}
                value={password}
                onChangeText={setPassword}
              />
              <Pressable style={styles.primaryButton} onPress={handleLogin}>
                <Text style={styles.primaryButtonText}>Log in</Text>
              </Pressable>
              <Pressable style={styles.signupButton} onPress={handleSignUp}>
                <Text style={styles.signupButtonText}>Create account</Text>
              </Pressable>
            </View>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>YOUR FIELD JOURNAL</Text>
          <Text style={styles.title}>Bird Alert 🦜</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a bird sighting"
          onPress={() => setIsAddModalVisible(true)}
          style={styles.addButton}
        >
          <Text style={styles.addButtonText}>＋  Add bird</Text>
        </Pressable>
      </View>

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Recent sightings</Text>
        <Text style={styles.countText}>{birds.length} {birds.length === 1 ? 'bird' : 'birds'}</Text>
      </View>
      <FlatList
        key="bird-grid"
        data={birds}
        numColumns={2}
        keyExtractor={(bird) => bird.id}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.gridContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIllustration}>🪶</Text>
            <Text style={styles.emptyTitle}>Your journal is waiting</Text>
            <Text style={styles.emptyDescription}>
              Spot a bird? Take a photo and add your first sighting.
            </Text>
            <Pressable
              style={styles.primaryButton}
              onPress={() => setIsAddModalVisible(true)}
            >
              <Text style={styles.primaryButtonText}>＋  Add your first bird</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.birdCard}>
            <Image source={{ uri: item.photoUri }} style={styles.birdPhoto} />
            <View style={styles.cardShade} />
            <View style={styles.birdInfo}>
              <Text numberOfLines={1} style={styles.birdName}>{item.title}</Text>
              <Text numberOfLines={1} style={styles.birdLocation}>
                {item.location ? `⌖  ${item.location}` : '⌖  Location not in photo'}
              </Text>
              {item.description ? (
                <Text numberOfLines={2} style={styles.birdDescription}>
                  {item.description}
                </Text>
              ) : null}
              <View style={styles.reactionRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Like ${item.title}`}
                  accessibilityState={{ selected: item.reaction === 'like' }}
                  onPress={() => setReaction(item, 'like')}
                  style={[
                    styles.reactionButton,
                    item.reaction === 'like' && styles.reactionSelected,
                  ]}
                >
                  <Text style={styles.reactionText}>👍</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Dislike ${item.title}`}
                  accessibilityState={{ selected: item.reaction === 'dislike' }}
                  onPress={() => setReaction(item, 'dislike')}
                  style={[
                    styles.reactionButton,
                    item.reaction === 'dislike' && styles.reactionSelected,
                  ]}
                >
                  <Text style={styles.reactionText}>👎</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      />
      <Pressable style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutButtonText}>Logout</Text>
      </Pressable>

      <Modal
        visible={isAddModalVisible}
        transparent
        animationType="slide"
        onRequestClose={closeAddModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <Pressable style={styles.backdropDismiss} onPress={closeAddModal} />
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalEyebrow}>NEW SIGHTING</Text>
                <Text style={styles.modalTitle}>Add a bird</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close add bird form"
                onPress={closeAddModal}
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.formContent}
            >
              <Text style={styles.fieldLabel}>PHOTO</Text>
              <Pressable
                accessibilityRole="button"
                onPress={takePhoto}
                style={[styles.photoPicker, photoUri && styles.photoPickerWithImage]}
              >
                {photoUri ? (
                  <>
                    <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                    <View style={styles.retakeLabel}>
                      <Text style={styles.retakeLabelText}>Retake photo</Text>
                    </View>
                  </>
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Text style={styles.cameraIcon}>📷</Text>
                    <Text style={styles.photoPickerTitle}>Take a photo</Text>
                    <Text style={styles.photoPickerHint}>Use your phone camera</Text>
                  </View>
                )}
              </Pressable>
              {photoUri ? (
                <View style={styles.locationNote}>
                  <Text style={styles.locationIcon}>⌖</Text>
                  <Text style={styles.locationText}>
                    {photoLocation
                      ? `Location · ${photoLocation}`
                      : isGettingLocation
                        ? 'Getting GPS location…'
                        : 'GPS location unavailable'}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.fieldLabel}>BIRD NAME</Text>
              <TextInput
                placeholder="e.g. American robin"
                placeholderTextColor={colors.muted}
                value={title}
                onChangeText={setTitle}
                maxLength={60}
                returnKeyType="next"
                style={styles.formInput}
              />

              <Text style={styles.fieldLabel}>NOTES</Text>
              <TextInput
                placeholder="What did you notice?"
                placeholderTextColor={colors.muted}
                value={description}
                onChangeText={setDescription}
                multiline
                maxLength={240}
                textAlignVertical="top"
                style={[styles.formInput, styles.descriptionInput]}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !title.trim() || !photoUri || isSaving }}
                disabled={!title.trim() || !photoUri || isSaving}
                onPress={addBird}
                style={[
                  styles.primaryButton,
                  styles.saveButton,
                  (!title.trim() || !photoUri || isSaving) && styles.disabledButton,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  {isSaving ? 'Saving sighting…' : 'Add to my journal'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const colors = {
  background: '#DCDDD2',
  forest: '#203E32',
  forestLight: '#355746',
  ink: '#24352C',
  muted: '#778276',
  paper: '#F6F5EE',
  white: '#FFFFFF',
  line: '#C4C8BB',
};

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    flex: 1,
  },
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset > 0 ? Spacing.two : Spacing.three,
  },
  loginContent: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.four,
  },
  loginHero: {
    backgroundColor: colors.background,
    gap: Spacing.one,
  },
  title: {
    color: colors.forest,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1,
  },
  eyebrow: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  loginContainer: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  loginInput: {
    width: '100%',
    padding: Spacing.three,
    color: colors.ink,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    marginBottom: Spacing.one,
    backgroundColor: colors.paper,
  },
  primaryButton: {
    width: '100%',
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.forest,
    borderRadius: 16,
  },
  primaryButtonText: {
    color: colors.white,
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 15,
  },
  signupButton: {
    width: '100%',
    padding: Spacing.three,
    backgroundColor: 'transparent',
    borderColor: colors.forest,
    borderWidth: 1,
    borderRadius: 16,
  },
  signupButtonText: {
    color: colors.forest,
    textAlign: 'center',
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
  },
  addButton: {
    minHeight: 46,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    backgroundColor: colors.forest,
    borderRadius: 15,
  },
  addButtonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  sectionTitle: {
    color: colors.ink,
    fontWeight: '800',
    fontSize: 20,
    letterSpacing: -0.5,
  },
  countText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  gridContent: {
    flexGrow: 1,
    gap: Spacing.three,
    paddingBottom: Spacing.four,
  },
  gridRow: {
    gap: Spacing.three,
  },
  birdCard: {
    flex: 1,
    aspectRatio: 1,
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: colors.forestLight,
  },
  birdPhoto: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  cardShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(17, 31, 24, 0.42)',
  },
  birdInfo: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 14,
  },
  birdName: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '800',
  },
  birdLocation: {
    color: '#E8E9DF',
    fontSize: 11,
    marginTop: 4,
  },
  birdDescription: {
    color: colors.white,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 5,
  },
  reactionRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: 10,
  },
  reactionButton: {
    width: 38,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 11,
  },
  reactionSelected: {
    backgroundColor: colors.white,
  },
  reactionText: {
    fontSize: 16,
  },
  emptyState: {
    flex: 1,
    minHeight: 360,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  emptyIllustration: {
    fontSize: 44,
    marginBottom: Spacing.two,
  },
  emptyTitle: {
    color: colors.forest,
    fontSize: 21,
    fontWeight: '800',
  },
  emptyDescription: {
    color: colors.muted,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: Spacing.two,
  },
  logoutButton: {
    alignSelf: 'flex-end',
    width: 65,
    height: 35,
    backgroundColor: 'darkred',
    borderRadius: 11,
    marginBottom: Spacing.two,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutButtonText: {
    color: '#DCDDD2',
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(16, 29, 22, 0.48)',
  },
  backdropDismiss: {
    ...StyleSheet.absoluteFill,
  },
  modalCard: {
    maxHeight: '92%',
    width: '100%',
    alignSelf: 'center',
    maxWidth: MaxContentWidth,
    paddingTop: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
    backgroundColor: colors.paper,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  modalHandle: {
    width: 38,
    height: 4,
    borderRadius: 3,
    backgroundColor: colors.line,
    alignSelf: 'center',
    marginBottom: Spacing.three,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.three,
  },
  modalEyebrow: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.7,
  },
  modalTitle: {
    color: colors.forest,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 3,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 14,
  },
  closeButtonText: {
    color: colors.forest,
    fontSize: 27,
    lineHeight: 30,
  },
  formContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.two,
  },
  fieldLabel: {
    color: colors.forest,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: Spacing.two,
  },
  photoPicker: {
    minHeight: 176,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderStyle: 'dashed',
  },
  photoPickerWithImage: {
    borderStyle: 'solid',
  },
  photoPlaceholder: {
    alignItems: 'center',
    gap: 5,
  },
  cameraIcon: {
    fontSize: 29,
    marginBottom: 3,
  },
  photoPickerTitle: {
    color: colors.forest,
    fontSize: 15,
    fontWeight: '800',
  },
  photoPickerHint: {
    color: colors.muted,
    fontSize: 12,
  },
  photoPreview: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  retakeLabel: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    paddingVertical: 7,
    paddingHorizontal: 11,
    backgroundColor: 'rgba(23, 42, 32, 0.82)',
    borderRadius: 12,
  },
  retakeLabelText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  locationNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: 5,
  },
  locationIcon: {
    color: colors.forest,
    fontSize: 17,
  },
  locationText: {
    flex: 1,
    color: colors.muted,
    fontSize: 12,
  },
  formInput: {
    minHeight: 50,
    paddingHorizontal: Spacing.three,
    color: colors.ink,
    fontSize: 15,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
  },
  descriptionInput: {
    minHeight: 96,
    paddingTop: Spacing.three,
  },
  saveButton: {
    marginTop: Spacing.three,
  },
  disabledButton: {
    opacity: 0.45,
  },
});
