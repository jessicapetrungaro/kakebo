import { computed, signal } from '@angular/core';
import { account } from './account';
import { eliminaVoci, salvaSaldi, salvaSpese } from './dati';
import { Saldo, Spesa } from './models';
import { CHIAVI_LOCALI } from './utente';

// Spese in comune condivise tra due account Google (una "coppia" su Firestore).
// Questo modulo è leggero e caricato subito; la sincronizzazione vera sta in ./coppia-cloud, caricato con Firebase.

export interface Coppia { id: string; membri: string[]; nomi: Record<string, string>; }

/** Coppia dell'account collegato; null se non ce n'è; undefined finché non si sa (Firebase non ancora pronto). */
export const coppia = signal<Coppia | null | undefined>(undefined);
export const coppiaCompleta = computed(() => coppia()?.membri.length === 2);
/** Le spese in comune vanno su Firestore: account collegato e coppia completa. Altrimenti restano sul dispositivo come sempre. */
export const condivisione = computed(() => !!account() && coppiaCompleta());

// ---------- Invito ricevuto con un link (…/?invito=TOKEN) ----------
export const invitoRicevuto = signal<string | null>(localStorage.getItem(CHIAVI_LOCALI.invito));

/** Se l'app è stata aperta da un link di invito, lo ricorda e lo toglie dall'indirizzo. Restituisce true se c'era. */
export function leggiInvitoDaUrl(): boolean {
  const url = new URL(location.href);
  const token = url.searchParams.get('invito');
  if (!token) return false;
  localStorage.setItem(CHIAVI_LOCALI.invito, token);
  invitoRicevuto.set(token);
  url.searchParams.delete('invito');
  history.replaceState(history.state, '', url.href);
  return true;
}

export function dimenticaInvito() {
  localStorage.removeItem(CHIAVI_LOCALI.invito);
  invitoRicevuto.set(null);
}

const cloud = () => import('./coppia-cloud');

export async function creaInvito() { return (await cloud()).creaInvito(); }

// ---------- Invito da mandare all'altra persona ----------
/** Link già mandato in questa sessione: i testi cambiano in "Rimanda". */
export const linkInviato = signal(false);

/** Crea il link e lo condivide (o lo copia, dove la condivisione non c'è). null = condivisione annullata. */
export async function mandaInvito(): Promise<'condiviso' | 'copiato' | null> {
  const link = await creaInvito();
  const testo = `Dividiamo le spese su Quadra: apri il link e accedi con Google ${link}`;
  try {
    if (navigator.share) { await navigator.share({ text: testo }); linkInviato.set(true); return 'condiviso'; }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null;
  }
  await navigator.clipboard?.writeText(link);
  linkInviato.set(true);
  return 'copiato';
}

/** "Non ora" sulla card dell'invito in Insieme: l'invito resta in Impostazioni → Insieme. Solo su questo dispositivo. */
export const invitoNascosto = signal(localStorage.getItem(CHIAVI_LOCALI.invitoNascosto) === '1');
export function nascondiInvito() {
  localStorage.setItem(CHIAVI_LOCALI.invitoNascosto, '1');
  invitoNascosto.set(true);
}
export async function leggiInvito(token: string) { return (await cloud()).leggiInvito(token); }
export async function accettaInvito(token: string) {
  await (await cloud()).accettaInvito(token);
  dimenticaInvito();
}

// ---------- Salvataggio delle spese in comune ----------
// Tutte le modifiche alle spese in comune e ai rimborsi passano da qui: con la condivisione attiva (o se la voce è già
// condivisa) vanno nella coppia su Firestore, altrimenti restano sull'account, finché la coppia non viene collegata.

/** Aggiunge o modifica una spesa in comune ('spese') o un rimborso/acquisto ('saldi'). Restituisce la voce salvata. */
export async function salvaComune<T extends Spesa | Saldo>(v: T, tabella: 'spese' | 'saldi'): Promise<T> {
  if (condivisione() || v.cloud) return (await cloud()).salva(v, tabella);
  const [salvata] = tabella === 'spese' ? await salvaSpese([v as Spesa]) : await salvaSaldi([v as Saldo]);
  return salvata as T;
}

/** Elimina una spesa in comune o un rimborso. Restituisce la funzione per annullare. */
export async function eliminaComune(v: Spesa | Saldo, tabella: 'spese' | 'saldi'): Promise<() => void> {
  if (v.cloud) return (await cloud()).elimina(v);
  return eliminaVoci(tabella, [v]);
}
