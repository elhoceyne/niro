import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { GoogleAuthProvider, getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDKjqkKnEiHeOv4lN7CO7lzf8yiFtTZJ4I",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "niro-f374d.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "niro-f374d",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "niro-f374d.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "261131459851",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:261131459851:web:d3a77e05e800e5a4c7d60e",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-55179DR1C2",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

const shouldInitAnalytics =
  typeof window !== "undefined" &&
  typeof navigator !== "undefined" &&
  navigator.onLine !== false &&
  !navigator.webdriver &&
  !["127.0.0.1", "localhost"].includes(window.location.hostname);

export const analyticsPromise = shouldInitAnalytics
  ? isSupported()
      .then((supported) => (supported ? getAnalytics(app) : null))
      .catch(() => null)
  : Promise.resolve(null);
