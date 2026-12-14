import { dataBreve } from './models';

/** Voci (spese, rimborsi…) di un giorno; categorie = quelle usate nel giorno, per i pallini della riga compatta. */
export interface Giorno<T> {
  data: string;
  etichetta: string;
  totale: number;
  voci: T[];
  categorie: string[];
}

/** Giorni con voci mostrati in una lista del mese prima di "Mostra tutto il mese". */
export const GIORNI_VISIBILI = 7;

/** Primi giorni della lista che si vedono già aperti (quello in evidenza compreso). */
export const GIORNI_APERTI = 2;

/** Cosa serve di una voce per raggrupparla: data, quanto conta nel totale del giorno e categoria (facoltativa). */
export interface InfoVoce {
  data: string;
  importo: number;
  categoria?: string;
}

/**
 * Raggruppa per giorno voci già ordinate dalla più recente (l'ordine dentro il giorno resta
 * quello ricevuto). Etichetta "Oggi", "Ieri" o la data scritta da `formato` (di base la data breve).
 */
export function raggruppaPerGiorno<T>(voci: T[], oggi: string, info: (v: T) => InfoVoce,
                                      formato: (data: string) => string = dataBreve): Giorno<T>[] {
  const ieri = new Date(oggi + 'T12:00');
  ieri.setDate(ieri.getDate() - 1);
  const chiaveIeri = ieri.toLocaleDateString('sv-SE');
  const gruppi: Giorno<T>[] = [];
  for (const v of voci) {
    const { data, importo, categoria } = info(v);
    let g = gruppi[gruppi.length - 1];
    if (g?.data !== data) {
      const etichetta = data === oggi ? 'Oggi' : data === chiaveIeri ? 'Ieri' : formato(data);
      g = { data, etichetta, totale: 0, voci: [], categorie: [] };
      gruppi.push(g);
    }
    g.voci.push(v);
    g.totale += importo;
    if (categoria && !g.categorie.includes(categoria)) g.categorie.push(categoria);
  }
  return gruppi;
}

/** Data come giorno/mese a due cifre: "2026-12-07" → "07/12". */
export const dataNumerica = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

/**
 * Come mostrare i giorni: in evidenza oggi o, se oggi non c'è niente, ieri; gli altri giorni
 * sono righe compatte da aprire. I primi GIORNI_APERTI giorni della lista si vedono aperti
 * (apertiDiBase: i compatti aperti finché non si chiudono a mano). Si vedono solo i primi
 * GIORNI_VISIBILI giorni, a meno di tuttoIlMese. Con tuttiAperti (es. un filtro attivo) si
 * vedono tutti i giorni aperti.
 */
export function vistaGiorni<T>(giorni: Giorno<T>[], tuttiAperti: boolean, tuttoIlMese: boolean) {
  if (tuttiAperti) {
    return { evidenza: giorni, compatti: [] as Giorno<T>[], nascosti: 0, apertiDiBase: new Set<string>() };
  }
  const visibili = tuttoIlMese ? giorni : giorni.slice(0, GIORNI_VISIBILI);
  const nascosti = giorni.length - visibili.length;
  const primo = visibili[0];
  const recente = primo && (primo.etichetta === 'Oggi' || primo.etichetta === 'Ieri');
  const evidenza = recente ? [primo] : ([] as Giorno<T>[]);
  const compatti = visibili.slice(evidenza.length);
  const apertiDiBase = new Set(compatti.slice(0, GIORNI_APERTI - evidenza.length).map(g => g.data));
  return { evidenza, compatti, nascosti, apertiDiBase };
}
