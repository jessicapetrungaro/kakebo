import { Saldo, Spesa } from './models';

/**
 * Tipo di spesa da mostrare: nel Mese personali, in comune o a rate; in Insieme anche
 * chi ha pagato (io/altro) e i rimborsi.
 */
export type TipoFiltro = 'tutte' | 'personali' | 'comune' | 'rate' | 'io' | 'altro' | 'rimborsi';

export interface FiltroSpese {
  testo: string;
  /** Id delle categorie scelte: vuoto = tutte. */
  categorie: string[];
  tipo: TipoFiltro;
}

export const FILTRO_VUOTO: FiltroSpese = { testo: '', categorie: [], tipo: 'tutte' };

/** Quanti filtri sono attivi (per il pallino sul bottone). */
export const filtriAttivi = (f: FiltroSpese) =>
  (f.testo.trim() ? 1 : 0) + (f.categorie.length ? 1 : 0) + (f.tipo !== 'tutte' ? 1 : 0);

const normalizza = (t: string) => t.toLocaleLowerCase('it-IT').normalize('NFD').replace(/\p{M}/gu, '').trim();

/**
 * Le spese che passano il filtro. Il testo si cerca nella nota e nel nome della categoria
 * (senza badare a maiuscole e accenti).
 */
export function filtraSpese(spese: Spesa[], f: FiltroSpese, nomeCategoria: (id: string) => string = () => '') {
  const testo = normalizza(f.testo);
  return spese.filter(s => {
    if (f.categorie.length && !f.categorie.includes(s.categoria)) return false;
    if (f.tipo === 'personali' && s.condivisa) return false;
    if (f.tipo === 'comune' && !s.condivisa) return false;
    if (f.tipo === 'rate' && !s.rata) return false;
    return !testo || normalizza(`${s.nota ?? ''} ${nomeCategoria(s.categoria)}`).includes(testo);
  });
}

/** Una riga dell'elenco di Insieme: spesa in comune o movimento (rimborso, acquisto per l'altra persona). */
export type VoceInsieme = { tipo: 'spesa'; data: string; s: Spesa } | { tipo: 'saldo'; data: string; r: Saldo };

/** Le voci di Insieme in ordine come nel Mese: giorno più recente prima e, nello stesso giorno, l'ultima aggiunta in cima. */
export function vociInsieme(spese: Spesa[], saldi: Saldo[]): VoceInsieme[] {
  const creata = (v: VoceInsieme) => (v.tipo === 'spesa' ? v.s.creata : v.r.creata) ?? 0;
  return [
    ...spese.map(s => ({ tipo: 'spesa' as const, data: s.data, s })),
    ...saldi.map(r => ({ tipo: 'saldo' as const, data: r.data, r })),
  ].sort((a, b) => b.data.localeCompare(a.data) || creata(b) - creata(a));
}

/**
 * Le voci di Insieme che passano il filtro. Rimborsi e acquisti non hanno categoria: con delle
 * categorie scelte restano fuori. "Pagate da" vale anche per gli acquisti fatti per l'altra persona,
 * non per i rimborsi. Il testo si cerca nella nota, nel nome della categoria e in "rimborso"/"acquisto".
 */
export function filtraInsieme(voci: VoceInsieme[], f: FiltroSpese, nomeCategoria: (id: string) => string = () => '') {
  const testo = normalizza(f.testo);
  return voci.filter(v => {
    const rimborso = v.tipo === 'saldo' && v.r.tipo !== 'acquisto';
    const pagatoDa = v.tipo === 'spesa' ? v.s.condivisa?.pagatoDa : v.r.da;
    if (f.categorie.length && (v.tipo !== 'spesa' || !f.categorie.includes(v.s.categoria))) return false;
    if (f.tipo === 'rimborsi' && !rimborso) return false;
    if ((f.tipo === 'io' || f.tipo === 'altro') && (rimborso || pagatoDa !== f.tipo)) return false;
    if (f.tipo === 'rate' && !(v.tipo === 'spesa' ? v.s.rata : v.r.rata)) return false;
    if (!testo) return true;
    const dove = v.tipo === 'spesa'
      ? `${v.s.nota ?? ''} ${nomeCategoria(v.s.categoria)}`
      : `${v.r.nota ?? ''} ${rimborso ? 'rimborso' : 'acquisto'}`;
    return normalizza(dove).includes(testo);
  });
}
