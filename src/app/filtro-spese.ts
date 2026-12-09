import { Spesa } from './models';

/** Tipo di spesa da mostrare nella lista del mese. */
export type TipoFiltro = 'tutte' | 'personali' | 'comune' | 'rate';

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
