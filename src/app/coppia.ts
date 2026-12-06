import { computed, signal } from '@angular/core';
import { account } from './account';
import { db } from './db';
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
export async function leggiInvito(token: string) { return (await cloud()).leggiInvito(token); }
export async function accettaInvito(token: string) {
  await (await cloud()).accettaInvito(token);
  dimenticaInvito();
}

// ---------- Salvataggio delle spese in comune ----------
// Tutte le modifiche alle spese in comune e ai rimborsi passano da qui: con la condivisione attiva vanno su Firestore
// (e da lì, anche offline, tornano subito nel database del telefono), altrimenti direttamente nel database del telefono.

/** Aggiunge o modifica una spesa in comune ('spese') o un rimborso/acquisto ('saldi'). Restituisce la voce salvata. */
export async function salvaComune<T extends Spesa | Saldo>(v: T, tabella: 'spese' | 'saldi'): Promise<T> {
  if (condivisione()) return (await cloud()).salva(v, tabella);
  const id = tabella === 'spese' ? await db.spese.put(v as Spesa) : await db.saldi.put(v as Saldo);
  return { ...v, id };
}

/** Elimina una spesa in comune o un rimborso. Restituisce la funzione per annullare. */
export async function eliminaComune(v: Spesa | Saldo, tabella: 'spese' | 'saldi'): Promise<() => void> {
  if (condivisione() && v.cloud) return (await cloud()).elimina(v);
  if (tabella === 'spese') {
    await db.spese.delete(v.id!);
    return () => { db.spese.put(v as Spesa); };
  }
  await db.saldi.delete(v.id!);
  return () => { db.saldi.put(v as Saldo); };
}
