import type { Bird } from '@/lib/firebase';
import { Link } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

type BirdCardProps = {
  bird: Bird;
  onToggleFavorite: (bird: Bird) => void;
};

export function BirdCard({ bird, onToggleFavorite }: BirdCardProps) {
  return (
    <View style={styles.card}>
      <Link
        href={{ pathname: '/birds/[id]', params: { id: bird.id } }}
        asChild
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View details for ${bird.title}`}
          style={styles.cardLink}
        >
          <Image source={{ uri: bird.photoUri }} style={styles.photo} />
          <View style={styles.shade} />
          <View style={styles.info}>
            <Text numberOfLines={1} style={styles.name}>{bird.title}</Text>
            <Text numberOfLines={1} style={styles.location}>
              {bird.location ? `⌖  ${bird.location}` : '⌖  Location unavailable'}
            </Text>
            {bird.description ? (
              <Text numberOfLines={2} style={styles.description}>
                {bird.description}
              </Text>
            ) : null}
          </View>
        </Pressable>
      </Link>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          bird.isFavorite
            ? `Remove ${bird.title} from favorites`
            : `Add ${bird.title} to favorites`
        }
        accessibilityState={{ selected: bird.isFavorite }}
        onPress={() => onToggleFavorite(bird)}
        style={styles.favoriteButton}
      >
        <Text style={styles.favoriteIcon}>{bird.isFavorite ? '★' : '☆'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    aspectRatio: 1,
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: '#355746',
  },
  cardLink: {
    flex: 1,
  },
  photo: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  shade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(17, 31, 24, 0.42)',
  },
  favoriteButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 1,
    elevation: 2,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: 'rgba(246, 245, 238, 0.94)',
  },
  favoriteIcon: {
    color: '#203E32',
    fontSize: 24,
    lineHeight: 28,
  },
  info: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 14,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  location: {
    color: '#E8E9DF',
    fontSize: 11,
    marginTop: 4,
  },
  description: {
    color: '#FFFFFF',
    fontSize: 11,
    lineHeight: 15,
    marginTop: 5,
  },
});
