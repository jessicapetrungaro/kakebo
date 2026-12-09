import { computed, signal } from '@angular/core';
import { account } from './account';
import { Categoria, Mese, Saldo, Spesa, calcolaSaldo, meseVuoto, oggi } from './models';
import { SaldoCloud, SpesaCloud, saldoDaCloud, spesaDaCloud } from './comune';
import { Istantanea, Preferenze, meseDerivato } from './personale';

// I dati dell'app stanno sull'account Google (Firestore): qui ci sono i segnali che leggono le pagine
// e le funzioni per cambiarli. Questo modulo è leggero; la parte con Firebase sta in ./dati-cloud, caricato con Firebase.
// Firestore tiene una cache sul telefono: l'app si apre subito e funziona anche offline, e le modifiche fatte
// senza rete partono da sole quando torna. Non c'è un database dell'app sul telefono da tenere allineato.

/** Spese, rimborsi e impostazioni dei mesi dell'account; null finché non sono arrivati. documenti: le chiavi dei mesi salvati. */
export interface DatiMesi { mesi: Mese[]; spese: Spesa[]; saldi: Saldo[]; documenti: string[]; }
export const datiMesi = signal<DatiMesi | null>(null);
/** Categorie e preferenze dell'account; null finché non sono arrivate. */
export const datiUtente = signal<{ categorie: Categoria[]; preferenze?: Preferenze } | null>(null);
/** Spese in comune e rimborsi condivisi con l'altra persona (coppie/{id}), così come sono su Firestore. */
export const datiComuni = signal<{ spese: { path: string; d: SpesaCloud }[]; saldi: { path: string; d: SaldoCloud }[] }>({ spese: [], saldi: [] });

/** I dati sono arrivati (anche solo dalla cache del telefono): le pagine possono mostrarli. */
export const pronto = computed(() => !!datiMesi() && !!datiUtente());
/** Allineati con il server almeno una volta in questa sessione (e finiti i controlli del primo accesso). */
export const sincronizzato = signal(false);
/** Ci sono modifiche non ancora arrivate al server. */
export const modificheInAttesa = signal(false);

const online = signal(navigator.onLine);
window.addEventListener('online', () => online.set(true));
window.addEventListener('offline', () => online.set(false));
/** Per la riga in Impostazioni. */
export const statoSalvataggio = computed<'salvato' | 'in-corso' | 'in-attesa-rete'>(() =>
  !modificheInAttesa() ? 'salvato' : online() ? 'in-corso' : 'in-attesa-rete');

/** Un messaggio da mostrare (snackbar), per esempio dopo aver spostato i dati del telefono sull'account. */
export const avviso = signal<string | null>(null);

// ---------- Letture ----------

export const categorie = computed(() => datiUtente()?.categorie ?? []);
export const mesi = computed(() => datiMesi()?.mesi ?? []);

const ultimoPezzo = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** Le spese condivise viste dal mio punto di vista (la mia quota, la mia categoria). */
const comuniVisti = computed(() => {
  const me = account()?.uid;
  const spese: Spesa[] = [], saldi: Saldo[] = [];
  if (!me) return { spese, saldi };
  const cat = categorie();
  for (const { path, d } of datiComuni().spese) {
    const r = spesaDaCloud(d, me, cat, path);
    if (r.tabella === 'spese') spese.push({ ...r.v, id: ultimoPezzo(path) });
    else saldi.push({ ...r.v, id: ultimoPezzo(path) });
  }
  for (const { path, d } of datiComuni().saldi) saldi.push({ ...saldoDaCloud(d, me, path), id: ultimoPezzo(path) });
  return { spese, saldi };
});

/** Tutte le spese: quelle dell'account e quelle in comune condivise. */
export const spese = computed(() => [...(datiMesi()?.spese ?? []), ...comuniVisti().spese]);
/** Tutti i rimborsi e gli acquisti per l'altra persona. */
export const saldi = computed(() => [...(datiMesi()?.saldi ?? []), ...comuniVisti().saldi]);

/** Spese di un mese ("AAAA-MM"). Da usare dentro un computed: si aggiorna da sola. */
export const speseDelMese = (k: string) => spese().filter(s => s.data.startsWith(k));
export const saldiDelMese = (k: string) => saldi().filter(r => r.data.startsWith(k));
/** Impostazioni salvate del mese, se ci sono. */
export const meseSalvato = (k: string) => mesi().find(m => m.chiave === k);
/**
 * Impostazioni del mese: quelle salvate; per il mese in corso e i futuri non ancora impostati, copiate dal mese
 * precedente (vedi meseDerivato), come farà assicuraMese; per i mesi passati senza impostazioni, tutto a zero.
 */
export const meseDi = (k: string) => k >= oggi().slice(0, 7) ? meseDerivato(k, mesi()) : meseSalvato(k) ?? meseVuoto(k);

/**
 * Saldo con l'altra persona su tutte le spese in comune (positivo = mi deve, negativo = gli devo)
 * e se le spese in comune sono usate. Le rate dei mesi futuri non contano ancora: il saldo cresce una rata alla volta.
 */
export function statoInsieme(oggi: string): StatoInsieme {
  const comuni = spese().filter(s => !!s.condivisa), rimborsi = saldi();
  const arrivate = <T extends { data: string }>(v: T[]) => v.filter(x => x.data <= oggi);
  const c = arrivate(comuni), r = arrivate(rimborsi);
  // Dall'ultimo rimborso (o da sempre): quanto ha pagato ciascuno, scontrini interi e acquisti per l'altro
  const ultimo = r.filter(x => x.tipo !== 'acquisto').reduce<Saldo | undefined>((u, x) => (!u || x.data > u.data ? x : u), undefined);
  const dopo = <T extends { data: string }>(v: T[]) => (ultimo ? v.filter(x => x.data >= ultimo.data) : v);
  const pagato = { io: 0, altro: 0 };
  let quante = 0;
  for (const s of dopo(c)) { pagato[s.condivisa!.pagatoDa] += Math.round(s.condivisa!.totale * 100); quante++; }
  for (const a of dopo(r)) if (a.tipo === 'acquisto') { pagato[a.da] += Math.round(a.importo * 100); quante++; }
  return {
    saldo: calcolaSaldo(c, r), usato: comuni.length > 0 || rimborsi.length > 0,
    ultimoRimborso: ultimo, pagatoIo: pagato.io / 100, pagatoAltro: pagato.altro / 100, quante,
  };
}

export interface StatoInsieme {
  saldo: number;
  usato: boolean;
  /** Ultimo rimborso registrato (non gli acquisti per l'altro). */
  ultimoRimborso?: Saldo;
  /** Dall'ultimo rimborso: totale pagato da me e dall'altra persona, e quante voci. */
  pagatoIo: number;
  pagatoAltro: number;
  quante: number;
}

/** Tutti i dati, per il backup su file (comprese le spese in comune condivise, con il loro collegamento). */
export const tuttiIDati = (): Istantanea => ({ spese: spese(), mesi: mesi(), categorie: categorie(), saldi: saldi() });

// ---------- Scritture ----------
// Non aspettano il server: Firestore le applica subito alla sua cache (le pagine si aggiornano) e le invia appena può.

const cloud = () => import('./dati-cloud');

/** Aggiunge o modifica spese dell'account (anche spese in comune non ancora condivise). Restituisce le voci con il loro id. */
export async function salvaSpese(v: Spesa[]): Promise<Spesa[]> { return (await cloud()).salvaVoci('spese', v); }
/** Aggiunge o modifica rimborsi dell'account (quando le spese in comune non sono ancora condivise). */
export async function salvaSaldi(v: Saldo[]): Promise<Saldo[]> { return (await cloud()).salvaVoci('saldi', v); }
/** Elimina spese o rimborsi dell'account. Restituisce la funzione per annullare. */
export async function eliminaVoci(tabella: 'spese' | 'saldi', v: (Spesa | Saldo)[]): Promise<() => void> {
  return (await cloud()).eliminaVoci(tabella, v);
}
export async function salvaMese(m: Mese) { (await cloud()).salvaMese(m); }
/** Aggiunge o modifica categorie. */
export async function salvaCategorie(c: Categoria[]) { (await cloud()).salvaCategorie(c); }
export async function eliminaCategoria(id: string) { (await cloud()).eliminaCategoria(id); }

/** Sostituisce i dati dell'account con quelli dati. Restituisce una copia dei precedenti, per poter annullare. */
export async function ripristina(d: Istantanea): Promise<Istantanea> { return (await cloud()).ripristina(d); }

/**
 * Se il mese non ha ancora impostazioni, le salva copiandole dal mese precedente (spese fisse e risparmio).
 * Solo dopo essersi allineati con il server, per non coprire impostazioni che il telefono non ha ancora ricevuto.
 */
export function assicuraMese(k: string) {
  if (!sincronizzato() || meseSalvato(k)) return;
  const m = meseDi(k);
  if (m.speseFisse || m.risparmio) salvaMese(m);
}
