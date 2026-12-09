import { computed, signal } from '@angular/core';
import { CHIAVI_LOCALI } from './utente';
import { SaldoCloud, SpesaCloud } from './comune';

// Spese in comune e rimborsi aggiunti dall'altra persona che non ho ancora visto in Insieme.
// Sono un elenco di percorsi Firestore (coppie/{id}/spese/{x}), salvato sul telefono insieme all'id della coppia:
// se manca, o è di un'altra coppia, il primo caricamento fa da punto di partenza e niente risulta nuovo.
// Modulo leggero, senza Firebase: le novità arrivano da coppia-cloud.ts.

interface Registro { coppia: string; nuove: string[]; }

function leggi(): Registro | null {
  try {
    const r = JSON.parse(localStorage.getItem(CHIAVI_LOCALI.insiemeNuove) ?? 'null');
    return r && typeof r.coppia === 'string' && Array.isArray(r.nuove) ? { coppia: r.coppia, nuove: r.nuove.filter((p: unknown) => typeof p === 'string') } : null;
  } catch { return null; }
}

let registro = leggi();
/** Percorsi delle voci nuove. */
export const nuoveInsieme = signal<ReadonlySet<string>>(new Set(registro?.nuove));
export const numeroNovita = computed(() => nuoveInsieme().size);

function salva(nuove: ReadonlySet<string>) {
  if (!registro) return;
  registro = { coppia: registro.coppia, nuove: [...nuove] };
  localStorage.setItem(CHIAVI_LOCALI.insiemeNuove, JSON.stringify(registro));
  nuoveInsieme.set(nuove);
}

/** Il registro è già partito per questa coppia: le voci in arrivo dal server possono essere novità. */
export const registroDi = (coppia: string) => registro?.coppia === coppia;

/** Fa partire il registro per la coppia, vuoto: chiamata dopo il primo caricamento dal server. */
export function apriRegistro(coppia: string) {
  if (registroDi(coppia)) return;
  registro = { coppia, nuove: [] };
  salva(new Set());
}

/** Una voce in comune arrivata dall'altra persona. */
export interface Novita { path: string; coll: 'spese' | 'saldi'; d: SpesaCloud | SaldoCloud; }

let alArrivo: ((voci: Novita[]) => void) | undefined;
/** Chiama fn quando arrivano voci nuove (per gli avvisi, vedi app.ts). */
export function seguiNovita(fn: (voci: Novita[]) => void) { alArrivo = fn; }

export function aggiungiNovita(voci: Novita[]) {
  const arrivate = voci.filter(v => !nuoveInsieme().has(v.path));
  if (!arrivate.length || !registro) return;
  salva(new Set([...nuoveInsieme(), ...arrivate.map(v => v.path)]));
  alArrivo?.(arrivate);
}

/** Una voce eliminata prima che la vedessi non è più una novità. */
export function togliNovita(path: string) {
  if (!nuoveInsieme().has(path)) return;
  const nuove = new Set(nuoveInsieme());
  nuove.delete(path);
  salva(nuove);
}

/**
 * Voci già segnate come viste ma ancora evidenziate, finché resto su Insieme (solo in memoria):
 * il badge sparisce subito, l'evidenza mi lascia il tempo di guardarle.
 */
const inEvidenza = signal<ReadonlySet<string>>(new Set());
/** Le voci da evidenziare in Insieme. */
export const evidenziate = computed<ReadonlySet<string>>(() => new Set([...inEvidenza(), ...nuoveInsieme()]));

/** Le novità sono state viste: il badge sparisce, l'evidenza resta finché non chiamo chiudiEvidenza. */
export function segnaInsiemeVisto() {
  if (!nuoveInsieme().size) return;
  inEvidenza.set(evidenziate());
  salva(new Set());
}

/** Uscendo da Insieme: tutto visto, niente più evidenza. */
export function chiudiEvidenza() {
  segnaInsiemeVisto();
  inEvidenza.set(new Set());
}

/** Un cambiamento di un documento di coppie/{id}/spese o /saldi, come lo dà onSnapshot. */
export interface Cambio { tipo: 'added' | 'modified' | 'removed'; creataDa?: string; inAttesa: boolean; }

/**
 * Se un cambiamento è una novità da segnalare: una voce aggiunta dall'altra persona e arrivata dal server.
 * Quelle in arrivo dalla cache erano già sul telefono (quindi già contate quando sono arrivate la prima volta);
 * quelle con scritture in attesa sono mie; il primo caricamento su un telefono nuovo non conta, altrimenti
 * tutto lo storico risulterebbe nuovo.
 */
export function eNovita(c: Cambio, me: string, daCache: boolean, primoCaricamento: boolean): boolean {
  return c.tipo === 'added' && !daCache && !primoCaricamento && !c.inAttesa && !!c.creataDa && c.creataDa !== me;
}
