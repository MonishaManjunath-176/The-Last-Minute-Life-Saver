import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import firebaseConfigData from '../firebase-applet-config.json';

const firebaseConfig = {
  apiKey: firebaseConfigData.apiKey,
  authDomain: firebaseConfigData.authDomain,
  projectId: firebaseConfigData.projectId,
  storageBucket: firebaseConfigData.storageBucket,
  messagingSenderId: firebaseConfigData.messagingSenderId,
  appId: firebaseConfigData.appId,
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfigData.firestoreDatabaseId || '(default)');

// Local storage keys for Mock Authentication
const USERS_STORAGE_KEY = 'lastminute_mock_users';
const CURRENT_USER_STORAGE_KEY = 'lastminute_mock_current_user';

export interface MockUser {
  uid: string;
  email: string;
}

// Global list of listeners for onAuthStateChanged
type AuthCallback = (user: MockUser | null) => void;
const authListeners: Set<AuthCallback> = new Set();

// Helpers to get/set registered mock users
function getMockUsers(): any[] {
  const data = localStorage.getItem(USERS_STORAGE_KEY);
  return data ? JSON.parse(data) : [];
}

function saveMockUsers(users: any[]) {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

export function getMockCurrentUser(): MockUser | null {
  const data = localStorage.getItem(CURRENT_USER_STORAGE_KEY);
  return data ? JSON.parse(data) : null;
}

function setMockCurrentUser(user: MockUser | null) {
  if (user) {
    localStorage.setItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
  }
  // Notify all listeners
  authListeners.forEach(listener => {
    try {
      listener(user);
    } catch (e) {
      console.error('Error in onAuthStateChanged listener:', e);
    }
  });
}

// Mock auth object to satisfy standard imports and hold the currentUser ref
export const auth: any = {
  get currentUser() {
    return getMockCurrentUser();
  }
};

// Mock Auth functions
export function onAuthStateChanged(dummyAuth: any, callback: AuthCallback) {
  authListeners.add(callback);
  
  // Call with current user on a microtask to simulate Firebase's async initialization
  setTimeout(() => {
    callback(getMockCurrentUser());
  }, 10);

  // Return unsubscribe handler
  return () => {
    authListeners.delete(callback);
  };
}

export async function signInWithEmailAndPassword(dummyAuth: any, email: string, secretPhrase: string) {
  await new Promise(resolve => setTimeout(resolve, 300)); // Simulate realistic network delay
  
  const cleanEmail = email.trim().toLowerCase();
  const users = getMockUsers();
  const user = users.find(u => u.email.toLowerCase() === cleanEmail);
  
  if (!user) {
    throw new Error('auth/invalid-credential');
  }
  if (user.password !== secretPhrase) {
    throw new Error('auth/invalid-credential');
  }

  const sessionUser = { uid: user.uid, email: user.email };
  setMockCurrentUser(sessionUser);
  return { user: sessionUser };
}

export async function createUserWithEmailAndPassword(dummyAuth: any, email: string, secretPhrase: string) {
  await new Promise(resolve => setTimeout(resolve, 400)); // Simulate realistic network delay

  const cleanEmail = email.trim().toLowerCase();
  const users = getMockUsers();
  if (users.some(u => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('auth/email-already-in-use');
  }

  // Pre-seed mock database with user
  const newUid = 'mock-user-' + Math.random().toString(36).substring(2, 11);
  const newUser = {
    uid: newUid,
    email: email.trim(),
    password: secretPhrase
  };

  users.push(newUser);
  saveMockUsers(users);

  const sessionUser = { uid: newUser.uid, email: newUser.email };
  setMockCurrentUser(sessionUser);
  return { user: sessionUser };
}

export async function sendPasswordResetEmail(dummyAuth: any, email: string) {
  await new Promise(resolve => setTimeout(resolve, 250)); // Simulate realistic network delay
  const cleanEmail = email.trim().toLowerCase();
  const users = getMockUsers();
  const exists = users.some(u => u.email.toLowerCase() === cleanEmail);
  if (!exists) {
    throw new Error('auth/invalid-email');
  }
  return true;
}

export async function signOut(dummyAuth: any) {
  await new Promise(resolve => setTimeout(resolve, 150));
  setMockCurrentUser(null);
}
