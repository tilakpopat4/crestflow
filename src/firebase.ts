import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';

const env =
  typeof import.meta !== 'undefined'
    ? ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {})
    : {};

export const firebaseConfig: FirebaseOptions = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyBEN7rH5LuqXPeLlwhE9IoKHMXVpaCUmUE',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'crestflow-92e2b.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'crestflow-92e2b',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'crestflow-92e2b.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '917602376159',
  appId: env.VITE_FIREBASE_APP_ID || '1:917602376159:web:9154bba8235630ff798c6a',
  measurementId:
    env.VITE_FIREBASE_MEASUREMENT_ID ||
    (env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_PROJECT_ID !== 'crestflow-92e2b'
      ? undefined
      : 'G-DXNXYY8WTX'),
};

const isNodeRuntime =
  typeof process !== 'undefined' &&
  Boolean((process as unknown as { versions?: { node?: string } }).versions?.node) &&
  typeof window === 'undefined';

export const app = initializeApp(firebaseConfig);
export const db = (() => {
  if (isNodeRuntime || typeof indexedDB === 'undefined') {
    return getFirestore(app);
  }
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    return getFirestore(app);
  }
})();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

let analyticsInstance: Analytics | null = null;
let analyticsInitPromise: Promise<Analytics | null> | null = null;

/**
 * Lazily initializes Firebase Analytics in supported browser environments.
 * Returns null in Node/test runtimes or when blocked by privacy settings.
 */
export function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (isNodeRuntime || typeof window === 'undefined' || !firebaseConfig.measurementId) {
    return Promise.resolve(null);
  }
  if (analyticsInstance) {
    return Promise.resolve(analyticsInstance);
  }
  if (!analyticsInitPromise) {
    analyticsInitPromise = isSupported()
      .then((supported) => {
        if (!supported) return null;
        analyticsInstance = getAnalytics(app);
        return analyticsInstance;
      })
      .catch(() => null);
  }
  return analyticsInitPromise;
}

/**
 * Validates Firestore connectivity once on startup to catch configuration or
 * offline database errors early without polling.
 */
export async function testConnection(): Promise<void> {
  if (isNodeRuntime) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export const testFirestoreConnection = testConnection;

if (!isNodeRuntime) {
  void testConnection();
  void getFirebaseAnalytics();
}
