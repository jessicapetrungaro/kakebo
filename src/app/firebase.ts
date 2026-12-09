import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver, getRedirectResult, initializeAuth,
         deleteUser, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signInWithRedirect, signOut,
         type User } from 'firebase/auth';
import { clearIndexedDbPersistence, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
         terminate } from 'firebase/firestore';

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

/**
 * Esce dall'account e cancella la copia dei dati che Firestore tiene sul telefono, poi ricarica l'app.
 * Chi la chiama controlla prima che non ci siano modifiche ancora da inviare (andrebbero perse).
 */
export async function esci() {
  await signOut(auth);
  await pulisciERicarica();
}

/** Fa confermare l'account con la finestra di Google (serve per eliminarlo, se l'accesso non è recente). */
async function riconferma(u: User) {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await reauthenticateWithPopup(u, provider);
}

/**
 * Prima di eliminare l'account: Google permette di eliminarlo solo con un accesso recente (pochi minuti).
 * Se l'ultimo è più vecchio, fa confermare l'account adesso, prima di toccare i dati.
 */
export async function preparaEliminazione() {
  const u = auth.currentUser;
  if (!u) throw new Error('Accedi con Google per continuare.');
  const ultimo = Date.parse(u.metadata.lastSignInTime ?? '');
  if (!(Date.now() - ultimo < 4 * 60 * 1000)) await riconferma(u);
}

/** Elimina l'utente da Firebase Authentication (i suoi dati vanno eliminati prima), poi ripulisce e ricarica. */
export async function eliminaUtente() {
  const u = auth.currentUser;
  if (!u) return;
  try {
    await deleteUser(u);
  } catch (e) {
    if ((e as { code?: string }).code !== 'auth/requires-recent-login') throw e;
    await riconferma(u);
    await deleteUser(u);
  }
  await pulisciERicarica();
}

/** Cancella la copia dei dati che Firestore tiene sul telefono e ricarica l'app (sulla schermata di accesso). */
async function pulisciERicarica() {
  try {
    await terminate(firestore);
    await clearIndexedDbPersistence(firestore);
  } catch (e) {
    // Per esempio l'app è aperta anche in un'altra scheda: la cache resta, ma senza accesso non si legge
    console.warn('Cache di Firestore non cancellata', e);
  }
  location.reload();
}
