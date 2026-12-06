import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver, getRedirectResult, initializeAuth,
         onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

// Progetto Firebase "quadra-8c685". Questi valori non sono segreti: identificano il progetto,
// la protezione dei dati sta nelle regole di Firestore (firestore.rules) e nei domini autorizzati di Authentication.
const firebaseConfig = {
  apiKey: 'AIzaSyAre1vGTaLU1V04CeQFXD25NsYTnY08UOk',
  authDomain: 'quadra-8c685.firebaseapp.com',
  projectId: 'quadra-8c685',
  storageBucket: 'quadra-8c685.firebasestorage.app',
  messagingSenderId: '143369725553',
  appId: '1:143369725553:web:805eefa3609fc1e31dddd0',
};

export const app = initializeApp(firebaseConfig);

// Accesso ricordato sul dispositivo anche chiudendo l'app
export const auth = initializeAuth(app, { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
auth.languageCode = 'it';

// Firestore (default, europe-west8) con copia locale: funziona anche offline e sincronizza quando torna la rete
export const firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ignoreUndefinedProperties: true,
});

export { onAuthStateChanged, type User };

/** Accesso con Google: finestra a comparsa; se il browser la blocca, passa alla pagina di Google e poi torna qui. */
export async function accediConGoogle(): Promise<void> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    const codice = (e as { code?: string }).code;
    if (codice === 'auth/popup-blocked' || codice === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw e;
  }
}

/** Completa un eventuale accesso partito con il redirect (gli errori arrivano qui). */
export const completaRedirect = () => getRedirectResult(auth);

export const esci = () => signOut(auth);
