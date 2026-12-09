import { Directory, File, Paths } from 'expo-file-system';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';

export type Bird = {
  id: string;
  title: string;
  photoUri: string;
  location: string | null;
  description: string;
  isFavorite: boolean;
};

export type BirdEdits = Pick<Bird, 'title' | 'location' | 'description'>;

export type FirebaseUser = User;

type NewBird = Omit<Bird, 'id' | 'photoUri' | 'isFavorite'> & {
  photoUri: string;
};

function requiredEnv(value: string | undefined, name: string) {
  if (!value) {
    throw new Error(`Missing required Firebase environment variable: ${name}`);
  }
  return value.trim().replace(/^['"]|['"]$/g, '');
}

const firebaseConfig = {
  apiKey: requiredEnv(process.env.EXPO_PUBLIC_FIREBASE_API_KEY, 'EXPO_PUBLIC_FIREBASE_API_KEY'),
  authDomain: requiredEnv(
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  ),
  projectId: requiredEnv(
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  ),
  messagingSenderId: requiredEnv(
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  ),
  appId: requiredEnv(process.env.EXPO_PUBLIC_FIREBASE_APP_ID, 'EXPO_PUBLIC_FIREBASE_APP_ID'),
  measurementId: requiredEnv(
    process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID,
    'EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID',
  ),
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

function parseBirdData(id: string, data: DocumentData): Bird {
  const photoUri = typeof data.photoUri === 'string' ? data.photoUri : data.photoUrl;
  const isFavorite = data.isFavorite === undefined ? false : data.isFavorite;
  if (
    typeof data.title !== 'string' ||
    typeof photoUri !== 'string' ||
    (data.location !== null && typeof data.location !== 'string') ||
    typeof data.description !== 'string' ||
    typeof isFavorite !== 'boolean'
  ) {
    throw new Error(`Invalid bird document: ${id}`);
  }

  return {
    id,
    title: data.title,
    photoUri,
    location: data.location,
    description: data.description,
    isFavorite,
  };
}

function parseBird(snapshot: QueryDocumentSnapshot<DocumentData>): Bird {
  return parseBirdData(snapshot.id, snapshot.data());
}

export function observeAuth(callback: (user: FirebaseUser | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export function signIn(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export function signUp(email: string, password: string) {
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export function signOutUser() {
  return signOut(auth);
}

export function subscribeToBirds(
  userId: string,
  onBirds: (birds: Bird[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const birdsQuery = query(
    collection(db, 'users', userId, 'birds'),
    orderBy('createdAt', 'desc'),
  );

  return onSnapshot(
    birdsQuery,
    (snapshot) => {
      try {
        onBirds(snapshot.docs.map(parseBird));
      } catch (error) {
        onError(error);
      }
    },
    onError,
  );
}

export function subscribeToBird(
  userId: string,
  birdId: string,
  onBird: (bird: Bird | null) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', userId, 'birds', birdId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onBird(null);
        return;
      }

      try {
        onBird(parseBirdData(snapshot.id, snapshot.data()));
      } catch (error) {
        onError(error);
      }
    },
    onError,
  );
}

export async function persistPhoto(photoUri: string) {
  if (/^https?:\/\//.test(photoUri)) {
    return photoUri;
  }

  const directory = new Directory(Paths.document, 'bird-photos');
  directory.create({ idempotent: true, intermediates: true });

  const source = new File(photoUri);
  const destination = new File(directory, `bird-${Date.now()}.jpg`);
  await source.copy(destination);
  return destination.uri;
}

export async function createBird(user: FirebaseUser, input: NewBird) {
  if (!auth.currentUser || auth.currentUser.uid !== user.uid) {
    throw new Error(
      'Your Firebase session is no longer signed in. Sign out and sign in again before saving.',
    );
  }

  const title = input.title.trim();
  const description = input.description.trim();
  if (title.length === 0 || title.length > 60) {
    throw new Error('The bird name must be between 1 and 60 characters.');
  }
  if (description.length > 240) {
    throw new Error('The description must be 240 characters or fewer.');
  }

  const birdRef = doc(collection(db, 'users', user.uid, 'birds'));
  try {
    await setDoc(birdRef, {
      title,
      photoUri: input.photoUri,
      location: input.location,
      description,
      isFavorite: false,
      createdAt: Timestamp.now(),
    });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'permission-denied'
    ) {
      throw new Error(
        `Firestore denied this write for project ${firebaseConfig.projectId} at ${birdRef.path}. ` +
          'Verify the published rules match firestore.rules, use this path, and that the signed-in user UID matches the path.',
      );
    }
    throw error;
  }
}

export function updateBirdFavorite(userId: string, birdId: string, isFavorite: boolean) {
  return updateDoc(doc(db, 'users', userId, 'birds', birdId), { isFavorite });
}

export function updateBirdDetails(userId: string, birdId: string, edits: BirdEdits) {
  const title = edits.title.trim();
  const location = edits.location?.trim() || null;
  const description = edits.description.trim();

  if (title.length === 0 || title.length > 60) {
    throw new Error('The bird name must be between 1 and 60 characters.');
  }
  if (location && location.length > 120) {
    throw new Error('The location must be 120 characters or fewer.');
  }
  if (description.length > 240) {
    throw new Error('The notes must be 240 characters or fewer.');
  }

  return updateDoc(doc(db, 'users', userId, 'birds', birdId), {
    title,
    location,
    description,
  });
}

function deleteLocalBirdPhoto(photoUri: string) {
  const directoryUri = new Directory(Paths.document, 'bird-photos').uri.replace(/\/+$/, '');
  const photoPrefix = `${directoryUri}/`;
  if (!photoUri.startsWith(photoPrefix)) {
    return;
  }

  const fileName = photoUri.slice(photoPrefix.length);
  if (!fileName || fileName.includes('/')) {
    return;
  }

  const photoFile = new File(photoUri);
  if (photoFile.exists) {
    photoFile.delete();
  }
}

export async function deleteBird(userId: string, bird: Bird) {
  await deleteDoc(doc(db, 'users', userId, 'birds', bird.id));

  try {
    deleteLocalBirdPhoto(bird.photoUri);
  } catch (error) {
    console.warn('Bird sighting deleted, but its local photo could not be removed:', error);
  }
}

export function firebaseErrorDetails(error: unknown) {
  if (typeof error === 'object' && error !== null) {
    const code = 'code' in error && typeof error.code === 'string' ? error.code : null;
    const message = 'message' in error && typeof error.message === 'string'
      ? error.message
      : null;
    const serverResponse = 'serverResponse' in error && typeof error.serverResponse === 'string'
      ? error.serverResponse
      : 'serverResponse_' in error && typeof error.serverResponse_ === 'string'
        ? error.serverResponse_
        : null;
    if (code && message) {
      return serverResponse ? `${code}: ${message}\n${serverResponse}` : `${code}: ${message}`;
    }
    if (serverResponse) {
      return serverResponse;
    }
    if (message) {
      return message;
    }
  }
  return String(error);
}
