import { Saldo, Spesa, calcolaSaldo, divisaTraNoi } from './models';

// Storico delle spese in comune, mese per mese (pagina Storico in modalità Solo Insieme). Funzioni pure.

/** Un mese delle spese in comune. Importi in euro. */
export interface MeseInsieme {
  chiave: string;
  /** Speso insieme: scontrini interi delle sole spese divise tra i due (vedi divisaTraNoi), senza acquisti e rimborsi. */
  totale: number;
  /** Chi ha pagato quanto, sugli stessi importi di "totale". */
  pagatoIo: number;
  pagatoAltro: number;
  /** La propria quota delle spese divise tra i due. */
  tuaParte: number;
  /** Acquisti fatti tutti per uno dei due: spostano solo il saldo. "Io": comprati da me per l'altro; "Altro": comprati
   *  dall'altro per me (anche le spese pagate dall'altro "tutta per me"). */
  acquistiIo: number;
  acquistiAltro: number;
  /** Saldo a fine mese (o a oggi, per il mese in corso) su tutte le voci fino a quel momento: > 0 l'altro mi deve. */
  saldoFine: number;
  /** Totale per categoria (scontrini interi), dal più alto. */
  categorie: { id: string; tot: number }[];
  /** Quante voci (spese, acquisti e rimborsi). */
  voci: number;
}

const cent = (n: number) => Math.round(n * 100);

/**
 * Riepilogo per mese, dal più recente, fino a oggi: le rate dei mesi futuri non sono ancora storia.
 * Compaiono solo i mesi con almeno una spesa in comune o un passaggio di soldi.
 */
export function mesiInsieme(spese: Spesa[], saldi: Saldo[], oggi: string): MeseInsieme[] {
  const comuni = spese.filter(s => !!s.condivisa && s.data <= oggi);
  const rimborsi = saldi.filter(r => r.data <= oggi);
  const chiavi = [...new Set([...comuni, ...rimborsi].map(v => v.data.slice(0, 7)))].sort();

  let saldoCent = 0;
  const righe = chiavi.map(chiave => {
    const sp = comuni.filter(s => s.data.startsWith(chiave));
    const sa = rimborsi.filter(r => r.data.startsWith(chiave));
    const pagato = { io: 0, altro: 0 };
    const perCat = new Map<string, number>();
    let tuaParte = 0;
    const acquisti = { io: 0, altro: 0 };
    for (const s of sp) {
      const t = cent(s.condivisa!.totale);
      // Pagata dall'altro tutta per me: come un acquisto per uno dei due, conta solo nel saldo
      if (!divisaTraNoi(s)) { acquisti.altro += t; continue; }
      pagato[s.condivisa!.pagatoDa] += t;
      tuaParte += cent(s.importo);
      perCat.set(s.categoria, (perCat.get(s.categoria) ?? 0) + t);
    }
    for (const r of sa) if (r.tipo === 'acquisto') acquisti[r.da] += cent(r.importo);
    saldoCent += cent(calcolaSaldo(sp, sa));
    return {
      chiave,
      totale: (pagato.io + pagato.altro) / 100,
      pagatoIo: pagato.io / 100,
      pagatoAltro: pagato.altro / 100,
      tuaParte: tuaParte / 100,
      acquistiIo: acquisti.io / 100,
      acquistiAltro: acquisti.altro / 100,
      saldoFine: saldoCent / 100,
      categorie: [...perCat].map(([id, tot]) => ({ id, tot: tot / 100 })).sort((a, b) => b.tot - a.tot),
      voci: sp.length + sa.length,
    };
  });
  return righe.reverse();
}

/** Totali di tutti i mesi: speso insieme, chi ha pagato quanto, media al mese e categorie (dal totale più alto). */
export function totaliInsieme(mesi: MeseInsieme[]) {
  const somma = (f: (m: MeseInsieme) => number) => mesi.reduce((t, m) => t + cent(f(m)), 0) / 100;
  const perCat = new Map<string, number>();
  for (const m of mesi) for (const c of m.categorie) perCat.set(c.id, (perCat.get(c.id) ?? 0) + cent(c.tot));
  const totale = somma(m => m.totale);
  return {
    totale,
    pagatoIo: somma(m => m.pagatoIo),
    pagatoAltro: somma(m => m.pagatoAltro),
    tuaParte: somma(m => m.tuaParte),
    media: mesi.length ? Math.round((totale / mesi.length) * 100) / 100 : 0,
    categorie: [...perCat].map(([id, tot]) => ({ id, tot: tot / 100 })).sort((a, b) => b.tot - a.tot),
  };
}
