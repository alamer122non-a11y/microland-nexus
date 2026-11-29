import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

import { isSupabaseConfigured } from './supabase';
import { isAbortError, isFirestoreOfflineError } from '../utils/nexusLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'alamer122non@gmail.com';

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (isAbortError(error)) {
      return false;
    }
    if (isFirestoreOfflineError(error)) {
      console.error('Please check your Firebase configuration: client is offline.');
      return false;
    }
    return true;
  }
}

if (!isSupabaseConfigured) {
  void testConnection().catch(() => false);
}
