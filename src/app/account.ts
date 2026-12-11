import { signal } from '@angular/core';
import type { User } from 'firebase/auth';
import { CHIAVI_LOCALI, salvaNomeUtente } from './utente';

// Account Quadra (Firebase Authentication), con Google o con email e password. I dati dell'app stanno
// sull'account, quindi serve l'accesso; il modulo ./firebase è comunque caricato a parte (subito dopo il primo
// disegno), così l'SDK non rallenta l'apertura.

export interface Account {
  uid: string;
  nome: string;
  email: string;
  foto: string;
  /** Modi di accesso: 'google.com', 'password' */
  modi: string[];
  /** Email verificata (con Google lo è sempre) */
  verificata: boolean;
}

/** Utente collegato; null se non ha fatto l'accesso; undefined finché Firebase non ha risposto. */
export const account = signal<Account | null | undefined>(undefined);

let caricamento: Promise<typeof import('./firebase')> | undefined;

function daUtente(u: User): Account {
  return {
    uid: u.uid, nome: u.displayName ?? '', email: u.email ?? '', foto: u.photoURL ?? '',
    modi: u.providerData.map(p => p.providerId), verificata: u.emailVerified,
  };
}

/** Carica Firebase (una volta sola) e segue l'utente collegato. */
export function avviaFirebase() {
  return caricamento ??= import('./firebase').then(fb => {
    fb.onAuthStateChanged(fb.auth, u => account.set(u ? daUtente(u) : null));
    // Dopo un accesso o un collegamento a Google passato dal redirect: i modi di accesso sono cambiati
    fb.completaRedirect()
      .then(r => { if (r) account.set(daUtente(r.user)); })
      .catch(e => console.error('Accesso con Google non riuscito', e));
    return fb;
  }).then(async fb => {
    // I dati dell'account e le spese in comune condivise (trova la coppia dell'account e sincronizza)
    const [datiCloud, coppiaCloud] = await Promise.all([import('./dati-cloud'), import('./coppia-cloud')]);
    datiCloud.avvia();
    coppiaCloud.avvia();
    return fb;
  });
}

export async function accedi() { await (await avviaFirebase()).accediConGoogle(); }
export async function accediEmail(email: string, password: string) {
  await (await avviaFirebase()).accediConEmail(email, password);
}
export async function recuperaPassword(email: string) { await (await avviaFirebase()).mandaRecuperoPassword(email); }
export async function rimandaVerifica() { await (await avviaFirebase()).mandaVerifica(); }
export async function esciAccount() { await (await avviaFirebase()).esci(); }

/**
 * Crea l'account con email e password ed entra. onAuthStateChanged scatta prima che il nome sia salvato,
 * quindi il segnale si aggiorna qui; il nome va anche nelle preferenze (serve alla coppia).
 */
export async function registrati(nome: string, email: string, password: string) {
  const u = await (await avviaFirebase()).registraConEmail(nome, email, password);
  account.set({ ...daUtente(u), nome });
  salvaNomeUtente(nome);
}

/** Per chi è entrato con email: da ora entra anche con Google (stesso account; arrivano foto e nome se mancavano). */
export async function collegaGoogle() {
  const u = await (await avviaFirebase()).collegaGoogle();
  if (u) account.set(daUtente(u));
}

/**
 * Elimina per sempre i dati dell'account e l'account stesso, poi l'app si ricarica sulla schermata di accesso.
 * Le spese in comune di una coppia completa restano all'altra persona. Se l'account ha solo la password e
 * l'accesso non è recente, fallisce con il codice 'quadra/serve-password': si richiama con la password.
 */
export async function eliminaAccount(password?: string) {
  if (!navigator.onLine) throw new Error('Serve la connessione a internet.');
  const fb = await avviaFirebase();
  await fb.preparaEliminazione(password);
  await (await import('./dati-cloud')).eliminaDatiAccount();
  // Preferenze e invito salvati sul telefono: l'account non c'è più
  Object.values(CHIAVI_LOCALI).forEach(k => localStorage.removeItem(k));
  await fb.eliminaUtente(password);
}

/** Messaggio leggibile per gli errori di accesso; null se l'utente ha solo chiuso la finestra. */
export function messaggioErroreAccesso(e: unknown): string | null {
  switch ((e as { code?: string }).code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled': return null;
    case 'auth/network-request-failed': return 'Accesso non riuscito: sei offline?';
    case 'auth/unauthorized-domain': return 'Accesso non permesso da questo indirizzo (dominio non autorizzato in Firebase).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email o password non corretti. Se di solito entri con Google, usa Accedi con Google.';
    case 'auth/invalid-email': return "L'indirizzo email non è valido.";
    case 'auth/missing-password': return 'Scrivi la password.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements': return 'Password troppo corta: usa almeno 8 caratteri.';
    case 'auth/email-already-in-use':
      return 'Questa email ha già un account Quadra. Accedi con Google (se l\'hai creato così) oppure usa «Password dimenticata?».';
    case 'auth/too-many-requests': return 'Troppi tentativi. Aspetta qualche minuto e riprova.';
    case 'auth/user-disabled': return 'Questo account è stato disattivato.';
    case 'auth/credential-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return 'Questo account Google è già usato da un altro account Quadra, quindi non si può collegare.';
    case 'auth/provider-already-linked': return 'È già collegato.';
    case 'auth/requires-recent-login': return 'Per sicurezza accedi di nuovo e riprova.';
    case 'auth/operation-not-allowed': return "L'accesso con email non è ancora attivo (va acceso nella console Firebase).";
    default: return 'Accesso non riuscito, riprova.';
  }
}
