import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';


export default function HomeScreen() {
  return (
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.heroSection}>
          <ThemedText type="title" style={styles.title}>
            Bird Alert
          </ThemedText>
        </ThemedView>
      </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#DCDDD2',
    flex: 1,
    flexDirection: 'row',
  },
  safeArea: {
    backgroundColor: '#DCDDD2',
    flex: 1,
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
    maxWidth: MaxContentWidth,
  },
  heroSection: {
    flexDirection: 'row',
    paddingTop: 30,
    justifyContent: 'flex-start',
    flex: 1,
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
    backgroundColor: '#DCDDD2',
  },
  title: {
    color: '#203E32',
    fontSize: 32,
    fontWeight: 'bold',
  },
});
