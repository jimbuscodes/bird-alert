# Bird Alert

Bird Alert is a mobile-first bird sighting journal built with Expo, React Native, and Firebase. Sign in to record sightings, browse your journal, and save favorite birds.

## Features

- Create an account or log in with email and password.
- Take a bird photo with your device camera and add a name and optional notes.
- Add current GPS coordinates to a sighting, with photo EXIF coordinates as a fallback.
- Browse recent sightings in your field journal.
- Open a sighting to view its location and edit its name or notes.
- Favorite birds and view them together on the Favorites screen.
- Delete a sighting from its details screen.
- Save sighting data in Cloud Firestore. Photos are copied to the app's local document storage.

## Requirements

- Node.js and npm
- A Firebase project with Email/Password authentication enabled and Cloud Firestore set up

## Setup

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Create your local Firebase environment file from the example:

   ```sh
   cp .env.example .env
   ```

   In `.env`, replace the placeholder values with your Firebase web app configuration. The app requires all six values:

   - `EXPO_PUBLIC_FIREBASE_API_KEY`
   - `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
   - `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `EXPO_PUBLIC_FIREBASE_APP_ID`
   - `EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID`

   These `EXPO_PUBLIC_` values are included in the client app; do not put private credentials or server secrets in them.

3. Configure Firestore security rules using [`firestore.rules`](./firestore.rules). The rules scope access to each signed-in user's `users/{userId}/birds` collection. To deploy them with the Firebase CLI, select your Firebase project and run:

   ```sh
   firebase deploy --only firestore:rules
   ```

   Each bird document must contain exactly these fields:

   - `title`: non-empty string, up to 60 characters.
   - `photoUri`: string containing the photo URI.
   - `location`: a string or `null`.
   - `description`: string, up to 240 characters. An empty string is allowed.
   - `isFavorite`: boolean.
   - `createdAt`: Firestore timestamp.

   Firestore access is limited to the signed-in user whose UID matches the `{userId}` path segment. Existing documents can be read or deleted by that user. After creation, the rules allow only `isFavorite`, `title`, and `description` to change; `photoUri`, `location`, and `createdAt` are immutable. Keep the published rules in sync with [`firestore.rules`](./firestore.rules), or saves will be rejected.

## Run the app

Start the Expo development server:

```sh
npm start
```

Or launch a platform directly:

```sh
npm run android
npm run ios
npm run web
```

The app requests camera access when you take a photo. Camera functionality requires a supported device or simulator.

## Development

- `npm run lint` — run Expo's lint command.
- `npx tsc --noEmit` — check TypeScript types.

The app uses Expo Router; its screen and root layout are in [`src/app`](./src/app/).
