/** Le feste di Natale: dall'8 dicembre (Immacolata) al 6 gennaio (Epifania), estremi compresi. */
const INIZIO_FESTE = '12-08';
const FINE_FESTE = '01-06';

/** Vero se la data (`AAAA-MM-GG`) cade nel periodo delle feste. Funzione pura. */
export function periodoDelleFeste(data: string): boolean {
  const meseGiorno = data.slice(5);
  return meseGiorno >= INIZIO_FESTE || meseGiorno <= FINE_FESTE;
}

/**
 * Le feste a cui appartiene la data, indicate con l'anno del loro dicembre (il 3 gennaio 2027 è nelle feste "2026"),
 * oppure null fuori dal periodo. Serve per mettere il tema delle feste una sola volta per stagione. Funzione pura.
 */
export function stagioneFeste(data: string): string | null {
  if (!periodoDelleFeste(data)) return null;
  const anno = Number(data.slice(0, 4));
  return String(data.slice(5, 7) === '01' ? anno - 1 : anno);
}

/** Giorni che restano dopo la data fino al 6 gennaio (0 il 6 gennaio), oppure null fuori dalle feste. Funzione pura. */
export function giorniAllaFineFeste(data: string): number | null {
  const stagione = stagioneFeste(data);
  if (!stagione) return null;
  const fine = Date.parse(`${Number(stagione) + 1}-${FINE_FESTE}T00:00Z`);
  return Math.round((fine - Date.parse(`${data}T00:00Z`)) / 86_400_000);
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
