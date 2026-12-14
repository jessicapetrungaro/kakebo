import { computed, signal } from '@angular/core';
import { account } from './account';

// Profilo admin: chi vede il pannello Prove in Impostazioni (vedi prove.component.ts).
// Il pannello agisce solo su questo telefono e sui propri dati, quindi basta un controllo nell'app.

/** uid degli account admin (Firebase console → Authentication, oppure il pannello Prove in locale lo mostra). */
const UID_ADMIN: readonly string[] = ['37miAq8iRwUh9GZDczyAVnG6rIi2'];

/** Admin: uno degli account qui sopra, oppure chiunque in locale (localhost). */
export const admin = computed(() => location.hostname === 'localhost' || UID_ADMIN.includes(account()?.uid ?? ''));

/** Mostra di nuovo la scelta della modalità senza cancellare quella salvata (vedi app.ts). */
export const rivediModalita = signal(false);

// ---------- Simulazione dell'apertura (pannello Prove) ----------
// Le schermate prima dell'app, con l'account collegato: si guardano soltanto (vedi app.ts e AccessoComponent.anteprima).

export type FaseSimulata = 'accesso' | 'caricamento';
/** Schermata di accesso finta mostrata al posto dell'app; null = nessuna simulazione. */
export const simulazione = signal<FaseSimulata | null>(null);
/** Simulazione dall'inizio: dopo l'accesso finto prosegue con le domande e la guida. Altrimenti solo la schermata. */
let completa = false;
/** Quanto resta l'attesa finta «Carico i tuoi dati…». */
const ATTESA = 1500;

/**
 * Come la prima apertura: avvio con logo e nome, accesso,
 * poi «Carico i tuoi dati…», domande e guida (vedi accessoFinto).
 */
export function simulaDallInizio() {
  completa = true;
  simulazione.set('accesso');
}

/** Solo la schermata di accesso, da guardare. */
export function mostraAccesso() {
  completa = false;
  simulazione.set('accesso');
}

/** «Accedi» o «Accedi con Google» nella simulazione: nessun accesso vero, si passa al caricamento e poi alla scelta. */
export function accessoFinto() {
  if (!completa) return;
  simulazione.set('caricamento');
  setTimeout(() => {
    if (simulazione() !== 'caricamento') return;
    simulazione.set(null);
    rivediModalita.set(true);
  }, ATTESA);
}
