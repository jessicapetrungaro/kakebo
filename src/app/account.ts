import { signal } from '@angular/core';

// Account Google (Firebase Authentication). Il modulo ./firebase è caricato solo quando serve,
// così l'SDK non appesantisce l'avvio dell'app.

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
    // Spese in comune condivise: trova la coppia dell'account e sincronizza
    (await import('./coppia-cloud')).avvia();
    return fb;
  });
}

export async function accedi() { await (await avviaFirebase()).accediConGoogle(); }
export async function esciAccount() { await (await avviaFirebase()).esci(); }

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
