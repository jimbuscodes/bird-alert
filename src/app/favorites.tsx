import { BirdCard } from '@/components/bird-card';
import { Spacing } from '@/constants/theme';
import {
  firebaseErrorDetails,
  observeAuth,
  subscribeToBirds,
  updateBirdFavorite,
  type Bird,
  type FirebaseUser,
} from '@/lib/firebase';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function FavoritesScreen() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [birds, setBirds] = useState<Bird[]>([]);

  useEffect(() => {
    return observeAuth((currentUser) => {
      setUser(currentUser);
      setBirds([]);
      setIsAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    return subscribeToBirds(
      user.uid,
      setBirds,
      (error) => {
        console.error('Error loading favorite sightings:', error);
        Alert.alert('Could not load favorites', firebaseErrorDetails(error));
      },
    );
  }, [user]);

  const toggleFavorite = async (bird: Bird) => {
    if (!user) {
      return;
    }

    try {
      await updateBirdFavorite(user.uid, bird.id, !bird.isFavorite);
    } catch (error) {
      console.error('Error updating bird favorite:', error);
      Alert.alert('Could not update favorite', firebaseErrorDetails(error));
    }
  };

  const favoriteBirds = birds.filter((bird) => bird.isFavorite);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Link href="/" asChild>
          <Pressable accessibilityRole="button" style={styles.backButton}>
            <Text style={styles.backButtonText}>‹  Journal</Text>
          </Pressable>
        </Link>
        <Text style={styles.eyebrow}>YOUR FIELD JOURNAL</Text>
        <Text style={styles.title}>Favorites</Text>
      </View>

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Favorite birds</Text>
        <Text style={styles.countText}>
          {favoriteBirds.length} {favoriteBirds.length === 1 ? 'bird' : 'birds'}
        </Text>
      </View>

      <FlatList
        data={favoriteBirds}
        numColumns={2}
        keyExtractor={(bird) => bird.id}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.gridContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIllustration}>☆</Text>
            <Text style={styles.emptyTitle}>
              {!isAuthReady
                ? 'Loading favorites…'
                : user
                  ? 'No favorites yet'
                  : 'Sign in to see your favorites'}
            </Text>
            {isAuthReady && user ? (
              <Text style={styles.emptyDescription}>
                Tap the star on a sighting to save it here.
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <BirdCard bird={item} onToggleFavorite={toggleFavorite} />
        )}
      />
    </SafeAreaView>
  );
}

const colors = {
  background: '#DCDDD2',
  forest: '#203E32',
  ink: '#24352C',
  muted: '#778276',
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
    backgroundColor: colors.background,
  },
  header: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: Spacing.three,
  },
  backButtonText: {
    color: colors.forest,
    fontSize: 15,
    fontWeight: '700',
  },
  eyebrow: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  title: {
    color: colors.forest,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1,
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
  emptyState: {
    flex: 1,
    minHeight: 360,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  emptyIllustration: {
    color: colors.forest,
    fontSize: 44,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyDescription: {
    maxWidth: 260,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
});
