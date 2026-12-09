import { Spacing } from '@/constants/theme';
import {
  firebaseErrorDetails,
  observeAuth,
  subscribeToBird,
  updateBirdFavorite,
  type Bird,
  type FirebaseUser,
} from '@/lib/firebase';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type AuthState = {
  isReady: boolean;
  user: FirebaseUser | null;
};

type BirdSnapshot = {
  userId: string;
  id: string;
  bird: Bird | null;
};

export default function BirdDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [auth, setAuth] = useState<AuthState>({ isReady: false, user: null });
  const [birdSnapshot, setBirdSnapshot] = useState<BirdSnapshot | null>(null);

  useEffect(() => {
    return observeAuth((user) => {
      setAuth({ isReady: true, user });
    });
  }, []);

  useEffect(() => {
    if (!auth.user || typeof id !== 'string') {
      return;
    }

    const userId = auth.user.uid;
    return subscribeToBird(
      userId,
      id,
      (bird) => setBirdSnapshot({ userId, id, bird }),
      (error) => {
        console.error('Error loading bird details:', error);
        Alert.alert('Could not load bird', firebaseErrorDetails(error));
        setBirdSnapshot({ userId, id, bird: null });
      },
    );
  }, [auth.user, id]);

  const isLoading =
    !auth.isReady ||
    (auth.user !== null &&
      typeof id === 'string' &&
      (!birdSnapshot ||
        birdSnapshot.userId !== auth.user.uid ||
        birdSnapshot.id !== id));
  const bird =
    auth.user && birdSnapshot?.userId === auth.user.uid && birdSnapshot.id === id
      ? birdSnapshot.bird
      : null;

  const toggleFavorite = async () => {
    if (!auth.user || !bird) {
      return;
    }

    try {
      await updateBirdFavorite(auth.user.uid, bird.id, !bird.isFavorite);
    } catch (error) {
      console.error('Error updating bird favorite:', error);
      Alert.alert('Could not update favorite', firebaseErrorDetails(error));
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Text style={styles.statusText}>Loading bird details…</Text>
      </SafeAreaView>
    );
  }

  if (!auth.user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>‹  Back</Text>
        </Pressable>
        <View style={styles.statusState}>
          <Text style={styles.statusTitle}>Sign in to see this bird</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!bird) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>‹  Back</Text>
        </Pressable>
        <View style={styles.statusState}>
          <Text style={styles.statusTitle}>Bird not found</Text>
          <Text style={styles.statusDescription}>
            This sighting may have been removed.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>‹  Back</Text>
        </Pressable>
        <Image source={{ uri: bird.photoUri }} style={styles.photo} />
        <View style={styles.detailsCard}>
          <View style={styles.titleRow}>
            <View style={styles.titleContent}>
              <Text style={styles.eyebrow}>BIRD SIGHTING</Text>
              <Text style={styles.title}>{bird.title}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                bird.isFavorite
                  ? `Remove ${bird.title} from favorites`
                  : `Add ${bird.title} to favorites`
              }
              accessibilityState={{ selected: bird.isFavorite }}
              onPress={toggleFavorite}
              style={styles.favoriteButton}
            >
              <Text style={styles.favoriteButtonText}>
                {bird.isFavorite ? '★ Saved' : '☆ Favorite'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>LOCATION</Text>
            <Text style={styles.fieldValue}>
              {bird.location ?? 'Location unavailable'}
            </Text>
          </View>

          {bird.description ? (
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>NOTES</Text>
              <Text style={styles.fieldValue}>{bird.description}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const colors = {
  background: '#DCDDD2',
  forest: '#203E32',
  ink: '#24352C',
  muted: '#778276',
  paper: '#F6F5EE',
  white: '#FFFFFF',
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 36,
    justifyContent: 'center',
  },
  backButtonText: {
    color: colors.forest,
    fontSize: 15,
    fontWeight: '700',
  },
  photo: {
    width: '100%',
    height: 320,
    borderRadius: 24,
    backgroundColor: colors.forest,
  },
  detailsCard: {
    gap: Spacing.four,
    padding: Spacing.four,
    borderRadius: 24,
    backgroundColor: colors.paper,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  titleContent: {
    flex: 1,
  },
  eyebrow: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  title: {
    color: colors.forest,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  favoriteButton: {
    minHeight: 42,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.white,
  },
  favoriteButtonText: {
    color: colors.forest,
    fontSize: 13,
    fontWeight: '700',
  },
  field: {
    gap: Spacing.one,
  },
  fieldLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  fieldValue: {
    color: colors.ink,
    fontSize: 15,
    lineHeight: 22,
  },
  statusText: {
    marginTop: Spacing.four,
    color: colors.ink,
    fontSize: 15,
    textAlign: 'center',
  },
  statusState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  statusTitle: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  statusDescription: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
});
