import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth'
import {
  initializeFirestore,
  connectFirestoreEmulator,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'

const env = import.meta.env

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

const useEmulators = env.VITE_USE_EMULATORS === 'true'

/** True when a Firebase web config is present (or the emulators are in use). */
export const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId) || useEmulators

let app: FirebaseApp | undefined
let auth: Auth | undefined
let db: Firestore | undefined

if (isConfigured) {
  app = initializeApp(
    useEmulators && !firebaseConfig.apiKey
      ? { apiKey: 'demo-key', projectId: 'demo-cefms', authDomain: 'localhost' }
      : firebaseConfig,
  )
  auth = getAuth(app)
  db = initializeFirestore(app, {
    // Offline cache keeps the UI instant and lets lists survive a flaky campus Wi-Fi.
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  if (useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
}

export { app }
export const fbAuth = auth as Auth
export const fdb = db as Firestore
export const projectId = useEmulators ? 'demo-cefms (emulator)' : firebaseConfig.projectId
