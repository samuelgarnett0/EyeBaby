// Firebase project for family sync (Project settings → Your apps → Web app → Config).
// These values identify the project; they aren't secret. Access is protected by firestore.rules.
// Set to null to build without sync. The Play Store build (vite --mode store) has none at all.
export const FIREBASE_CONFIG = import.meta.env.MODE === 'store' ? null : {
  apiKey: 'AIzaSyCYYQNAP1zY9gdqk2sTTXXev4hLs_L6oQI',
  authDomain: 'everycoo-8e991.firebaseapp.com',
  projectId: 'everycoo-8e991',
  storageBucket: 'everycoo-8e991.firebasestorage.app',
  messagingSenderId: '618554665646',
  appId: '1:618554665646:web:6eb03be3c428d07d405b3f',
};
