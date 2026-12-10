/** Le feste di Natale: dall'8 dicembre (Immacolata) al 6 gennaio (Epifania), estremi compresi. */
const INIZIO_FESTE = '12-08';
const FINE_FESTE = '01-06';

/** Vero se la data (`AAAA-MM-GG`) cade nel periodo delle feste. Funzione pura. */
export function periodoDelleFeste(data: string): boolean {
  const meseGiorno = data.slice(5);
  return meseGiorno >= INIZIO_FESTE || meseGiorno <= FINE_FESTE;
}

/** Altezza di una pallina della coppia: -1 più in alto, 0 alla pari, 1 più in basso. */
export type Altezza = -1 | 0 | 1;

/**
 * Altezze delle due palline di Insieme dal saldo (positivo: l'altra persona mi deve).
 * Chi deve dei soldi pende più in basso; con il saldo a zero stanno alla stessa altezza. Funzione pura.
 */
export function altezzePalline(saldo: number): { mia: Altezza; sua: Altezza } {
  if (saldo > 0) return { mia: -1, sua: 1 };
  if (saldo < 0) return { mia: 1, sua: -1 };
  return { mia: 0, sua: 0 };
}
