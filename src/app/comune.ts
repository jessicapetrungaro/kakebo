import { Categoria, Rata, Saldo, Spesa, quotaMia } from './models';

// Conversione tra le spese in comune salvate sul telefono (dal proprio punto di vista: "io" / "altro")
// e quelle condivise su Firestore (con gli account: chi ha pagato è un uid). Funzioni pure, senza Firebase.

/**
 * Spesa in comune su Firestore, in coppie/{id}/spese.
 * divisione "tutta": pagata interamente da pagatoDa per l'altra persona. Chi ha pagato la vede come acquisto
 * (non conta nel suo mese), l'altra persona come spesa sua con quota = totale.
 * categorie: la categoria che ognuno ha scelto (uid → id categoria), perché le categorie sono personali.
 * categoriaNome: il nome della categoria di chi l'ha creata, per abbinarla a una categoria con lo stesso nome.
 * nota: la descrizione; appunti: la nota in più (entrambe uguali per tutti e due).
 * rata: una rata di un pagamento a rate (una voce per rata, stesso gruppo per tutte): uguale per entrambi.
 * creata: quando è stata aggiunta (millisecondi), per metterla in cima nel suo giorno; le modifiche non la cambiano.
 * aggiornata: scritta dal server a ogni salvataggio (Timestamp, null finché la scrittura è in attesa): ripiego
 * per l'ordine dei documenti di prima, che non hanno creata.
 */
export interface SpesaCloud {
  data: string; totale: number; pagatoDa: string; divisione: 'meta' | 'tutta';
  nota?: string; appunti?: string; categorie?: Record<string, string>; categoriaNome?: string; creataDa?: string; rata?: Rata;
  creata?: number; aggiornata?: Aggiornata;
}
/** Rimborso, o acquisto per l'altra persona registrato come tale, in coppie/{id}/saldi. */
export interface SaldoCloud {
  data: string; importo: number; da: string; tipo: 'rimborso' | 'acquisto'; nota?: string; appunti?: string; creataDa?: string; rata?: Rata;
  creata?: number; aggiornata?: Aggiornata;
}
/** Il Timestamp di Firestore, solo per quello che serve qui (così il file resta senza Firebase). */
type Aggiornata = { toMillis?: () => number } | null;

/** creata della voce; per i documenti vecchi senza, quando è stata salvata l'ultima volta (se si sa). */
function conCreata(d: { creata?: number; aggiornata?: Aggiornata }) {
  const ms = typeof d.creata === 'number' ? d.creata : d.aggiornata?.toMillis?.();
  return typeof ms === 'number' ? { creata: ms } : {};
}

/** Copia la rata solo se è ben formata (i documenti arrivano dal cloud: meglio non fidarsi della forma). */
const conRata = (r?: Rata) =>
  r && typeof r.gruppo === 'string' && typeof r.n === 'number' && typeof r.di === 'number' ? { rata: { gruppo: r.gruppo, n: r.n, di: r.di } } : {};

export type VersoCloud = { coll: 'spese'; doc: SpesaCloud } | { coll: 'saldi'; doc: SaldoCloud };
export type DaCloud = { tabella: 'spese'; v: Spesa } | { tabella: 'saldi'; v: Saldo };

const uidDi = (chi: 'io' | 'altro', me: string, altro: string) => chi === 'io' ? me : altro;

/** Spesa in comune del telefono → documento condiviso. nomeCategoria: il nome della mia categoria. */
export function spesaVersoCloud(s: Spesa, me: string, altro: string, nomeCategoria: string): SpesaCloud {
  const c = s.condivisa!;
  return {
    data: s.data, totale: c.totale, pagatoDa: uidDi(c.pagatoDa, me, altro), divisione: c.divisione ?? 'meta',
    ...(s.nota ? { nota: s.nota } : {}), ...(s.appunti ? { appunti: s.appunti } : {}), categorie: { [me]: s.categoria }, categoriaNome: nomeCategoria, creataDa: me,
    ...conRata(s.rata), creata: s.creata ?? Date.now(),
  };
}

/** Rimborso o acquisto del telefono → documento condiviso. Un mio acquisto per l'altra persona è una sua spesa "tutta". */
export function saldoVersoCloud(r: Saldo, me: string, altro: string): VersoCloud {
  if (r.tipo === 'acquisto' && r.da === 'io') {
    return { coll: 'spese', doc: { data: r.data, totale: r.importo, pagatoDa: me, divisione: 'tutta', ...(r.nota ? { nota: r.nota } : {}), ...(r.appunti ? { appunti: r.appunti } : {}), creataDa: me,
                                   ...conRata(r.rata), creata: r.creata ?? Date.now() } };
  }
  return { coll: 'saldi', doc: { data: r.data, importo: r.importo, da: uidDi(r.da, me, altro), tipo: r.tipo ?? 'rimborso',
                                 ...(r.nota ? { nota: r.nota } : {}), ...(r.appunti ? { appunti: r.appunti } : {}), creataDa: me, ...conRata(r.rata),
                                 creata: r.creata ?? Date.now() } };
}

const normalizza = (s: string) => s.trim().toLocaleLowerCase('it-IT');

/**
 * Sceglie la mia categoria per una spesa condivisa: quella che avevo scelto io; altrimenti una mia categoria
 * con lo stesso nome di quella di chi l'ha aggiunta; altrimenti la prima in evidenza, segnata come "aggiunta da".
 */
export function categoriaPerMe(d: SpesaCloud, me: string, categorie: Categoria[]): { categoria: string; daAltro: boolean } {
  const mia = d.categorie?.[me];
  if (mia && categorie.some(c => c.id === mia)) return { categoria: mia, daAltro: false };
  const attive = categorie.filter(c => !c.archiviata).sort((a, b) => a.ordine - b.ordine);
  if (d.categoriaNome) {
    const uguale = attive.find(c => normalizza(c.nome) === normalizza(d.categoriaNome!));
    if (uguale) return { categoria: uguale.id, daAltro: false };
  }
  const prima = attive.find(c => c.scorciatoia) ?? attive[0] ?? categorie[0];
  return { categoria: prima?.id ?? '', daAltro: d.creataDa !== me };
}

/** Documento condiviso di coppie/{id}/spese → come appare sul mio telefono (spesa, o acquisto se l'ho pagata io per l'altra persona). */
export function spesaDaCloud(d: SpesaCloud, me: string, categorie: Categoria[], cloud: string): DaCloud {
  const pagatoDa = d.pagatoDa === me ? 'io' : 'altro';
  if (d.divisione === 'tutta' && pagatoDa === 'io') {
    return { tabella: 'saldi', v: { data: d.data, importo: d.totale, da: 'io', tipo: 'acquisto', ...(d.nota ? { nota: d.nota } : {}), ...(d.appunti ? { appunti: d.appunti } : {}), ...conRata(d.rata), ...conCreata(d), cloud } };
  }
  const { categoria, daAltro } = categoriaPerMe(d, me, categorie);
  return { tabella: 'spese', v: {
    data: d.data, importo: quotaMia(d.totale, pagatoDa, d.divisione), categoria, ...(d.nota ? { nota: d.nota } : {}), ...(d.appunti ? { appunti: d.appunti } : {}),
    condivisa: { totale: d.totale, pagatoDa, ...(d.divisione === 'tutta' ? { divisione: 'tutta' as const } : {}) },
    ...conRata(d.rata), ...conCreata(d), cloud, ...(daAltro ? { daAltro: true } : {}),
  } };
}

/** Documento condiviso di coppie/{id}/saldi → rimborso o acquisto sul mio telefono. */
export function saldoDaCloud(d: SaldoCloud, me: string, cloud: string): Saldo {
  return { data: d.data, importo: d.importo, da: d.da === me ? 'io' : 'altro',
           ...(d.tipo === 'acquisto' ? { tipo: 'acquisto' as const } : {}), ...(d.nota ? { nota: d.nota } : {}), ...(d.appunti ? { appunti: d.appunti } : {}), ...conRata(d.rata), ...conCreata(d), cloud };
}
