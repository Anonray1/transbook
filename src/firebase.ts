import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { toast } from './components/Toaster';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

/** Turns raw Firestore errors into something a user can act on. */
function friendlyMessage(raw: string) {
  if (/permission|insufficient/i.test(raw)) return "You don't have permission to do that.";
  if (/requires an index/i.test(raw)) return 'The database is still setting up an index. Please try again in a minute.';
  if (/offline|unavailable|network/i.test(raw)) return 'You seem to be offline. Check your connection and try again.';
  if (/already been taken|just booked/i.test(raw)) return raw;
  return 'Something went wrong. Please try again.';
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  }
  const errorMessage = JSON.stringify(errInfo);
  console.error('Firestore Error: ', errorMessage);
  toast.error(friendlyMessage(errInfo.error));
  throw new Error(errorMessage);
}
