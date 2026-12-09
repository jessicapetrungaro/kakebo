import { signal } from '@angular/core';
import { CHIAVI_LOCALI } from './utente';

// Account Google (Firebase Authentication). I dati dell'app stanno sull'account, quindi serve l'accesso;
// il modulo ./firebase è comunque caricato a parte (subito dopo il primo disegno), così l'SDK non rallenta l'apertura.

export interface Account { uid: string; nome: string; email: string; foto: string; }

/** Utente collegato; null se non ha fatto l'accesso; undefined finché Firebase non ha risposto. */
export const account = signal<Account | null | undefined>(undefined);

let caricamento: Promise<typeof import('./firebase')> | undefined;

/** Carica Firebase (una volta sola) e segue l'utente collegato. */
export function avviaFirebase() {
  return caricamento ??= import('./firebase').then(fb => {
    fb.onAuthStateChanged(fb.auth, u => account.set(u ? {
      uid: u.uid, nome: u.displayName ?? '', email: u.email ?? '', foto: u.photoURL ?? '',
    } : null));
    fb.completaRedirect().catch(e => console.error('Accesso con Google non riuscito', e));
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
export async function esciAccount() { await (await avviaFirebase()).esci(); }

/**
 * Elimina per sempre i dati dell'account e l'account stesso, poi l'app si ricarica sulla schermata di accesso.
 * Le spese in comune di una coppia completa restano all'altra persona.
 */
export async function eliminaAccount() {
  if (!navigator.onLine) throw new Error('Serve la connessione a internet.');
  const fb = await avviaFirebase();
  await fb.preparaEliminazione();
  await (await import('./dati-cloud')).eliminaDatiAccount();
  // Preferenze e invito salvati sul telefono: l'account non c'è più
  Object.values(CHIAVI_LOCALI).forEach(k => localStorage.removeItem(k));
  await fb.eliminaUtente();
}

/** Messaggio leggibile per gli errori di accesso; null se l'utente ha solo chiuso la finestra. */
export function messaggioErroreAccesso(e: unknown): string | null {
  switch ((e as { code?: string }).code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled': return null;
    case 'auth/network-request-failed': return 'Accesso non riuscito: sei offline?';
    case 'auth/unauthorized-domain': return 'Accesso non permesso da questo indirizzo (dominio non autorizzato in Firebase).';
    default: return 'Accesso non riuscito, riprova.';
  }
}
