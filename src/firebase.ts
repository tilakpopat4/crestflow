import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

const isNodeRuntime =
  typeof process !== 'undefined' &&
  Boolean((process as unknown as { versions?: { node?: string } }).versions?.node) &&
  typeof window === 'undefined';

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
}
