import { initializeApp } from 'firebase/app';
import { EmailAuthProvider, GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver,
         createUserWithEmailAndPassword, deleteUser, getRedirectResult, initializeAuth, linkWithPopup, linkWithRedirect, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup,
         sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup,
         signInWithRedirect, signOut, updateProfile, type ActionCodeSettings, type User } from 'firebase/auth';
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
  const provider = providerGoogle();
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    if (!popupNonPossibile(e)) throw e;
    await signInWithRedirect(auth, provider);
  }
}

/** Completa un eventuale accesso (o collegamento a Google) partito con il redirect: gli errori arrivano qui. */
export const completaRedirect = () => getRedirectResult(auth);

function providerGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

/** Il browser non apre la finestra a comparsa: si passa al redirect. */
function popupNonPossibile(e: unknown) {
  const codice = (e as { code?: string }).code;
  return codice === 'auth/popup-blocked' || codice === 'auth/operation-not-supported-in-this-environment';
}

/** Dai link nelle email (verifica, nuova password) si torna all'app: /kakebo/ in produzione, localhost in sviluppo. */
function impostazioniLink(): ActionCodeSettings {
  return { url: new URL(document.baseURI).href };
}

/** Utente collegato, o errore se manca. */
function utenteCollegato(): User {
  const u = auth.currentUser;
  if (!u) throw new Error('Accedi per continuare.');
  return u;
}

/**
 * Crea un account con email e password, gli dà il nome e manda la mail di verifica.
 * Se l'email ha già un account (anche con Google) fallisce con auth/email-already-in-use e non crea niente.
 */
export async function registraConEmail(nome: string, email: string, password: string): Promise<User> {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: nome });
  // La mail di verifica non blocca l'entrata: se non parte, l'account c'è comunque
  sendEmailVerification(user, impostazioniLink()).catch(e => console.warn('Mail di verifica non mandata', e));
  return user;
}

export async function accediConEmail(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email, password);
}

/** Manda il link per scegliere una nuova password (Firebase non dice se l'email ha un account). */
export async function mandaRecuperoPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email, impostazioniLink());
}

/** Rimanda la mail di verifica all'utente collegato. */
export async function mandaVerifica(): Promise<void> {
  await sendEmailVerification(utenteCollegato(), impostazioniLink());
}

/**
 * Per chi è entrato con email: collega il suo account Google. Con auth/credential-already-in-use
 * quell'account Google è già un altro utente di Quadra e non si collega niente.
 * Restituisce null se è passato al redirect (l'app si ricarica dopo la pagina di Google).
 */
export async function collegaGoogle(): Promise<User | null> {
  const u = utenteCollegato();
  const provider = providerGoogle();
  try {
    const { user } = await linkWithPopup(u, provider);
    return user;
  } catch (e) {
    if (!popupNonPossibile(e)) throw e;
    await linkWithRedirect(u, provider);
    return null;
  }
}

/** Modi di accesso dell'utente: 'google.com', 'password'. */
export function modiDiAccesso(u: User | null = auth.currentUser): string[] {
  return u?.providerData.map(p => p.providerId) ?? [];
}

/**
 * Esce dall'account e cancella la copia dei dati che Firestore tiene sul telefono, poi ricarica l'app.
 * Chi la chiama controlla prima che non ci siano modifiche ancora da inviare (andrebbero perse).
 */
export async function esci() {
  await signOut(auth);
  await pulisciERicarica();
}

/**
 * Fa confermare l'account (serve per eliminarlo, se l'accesso non è recente): con la finestra di Google
 * se l'account ha Google, altrimenti con la password. Se serve la password e manca, lancia un errore
 * con codice 'quadra/serve-password', così la schermata la chiede.
 */
async function riconferma(u: User, password?: string) {
  if (modiDiAccesso(u).includes('google.com')) {
    await reauthenticateWithPopup(u, providerGoogle());
    return;
  }
  if (!password || !u.email) {
    throw Object.assign(new Error('Serve la password.'), { code: 'quadra/serve-password' });
  }
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
}

/**
 * Prima di eliminare l'account: Firebase permette di eliminarlo solo con un accesso recente (pochi minuti).
 * Se l'ultimo è più vecchio, fa confermare l'account adesso, prima di toccare i dati.
 */
export async function preparaEliminazione(password?: string) {
  const u = utenteCollegato();
  const ultimo = Date.parse(u.metadata.lastSignInTime ?? '');
  if (!(Date.now() - ultimo < 4 * 60 * 1000)) await riconferma(u, password);
}

/** Elimina l'utente da Firebase Authentication (i suoi dati vanno eliminati prima), poi ripulisce e ricarica. */
export async function eliminaUtente(password?: string) {
  const u = auth.currentUser;
  if (!u) return;
  try {
    await deleteUser(u);
  } catch (e) {
    if ((e as { code?: string }).code !== 'auth/requires-recent-login') throw e;
    await riconferma(u, password);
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
