/** Le feste di Natale: dall'8 dicembre (Immacolata) al 6 gennaio (Epifania), estremi compresi. */
const INIZIO_FESTE = '12-08';
const FINE_FESTE = '01-06';

/** Vero se la data (`AAAA-MM-GG`) cade nel periodo delle feste. Funzione pura. */
export function periodoDelleFeste(data: string): boolean {
  const meseGiorno = data.slice(5);
  return meseGiorno >= INIZIO_FESTE || meseGiorno <= FINE_FESTE;
}

/** Capodanno, dentro le feste: dal 31 dicembre al 6 gennaio. */
const INIZIO_CAPODANNO = '12-31';

/** Le due fasi delle feste: Natale (8–30 dicembre) e Capodanno (31 dicembre – 6 gennaio). */
export type FaseFeste = 'natale' | 'capodanno';

/** La fase delle feste in cui cade la data, oppure null fuori dalle feste. Funzione pura. */
export function faseFeste(data: string): FaseFeste | null {
  if (!periodoDelleFeste(data)) return null;
  const meseGiorno = data.slice(5);
  return meseGiorno >= INIZIO_CAPODANNO || meseGiorno <= FINE_FESTE ? 'capodanno' : 'natale';
}

/** Saluto della Home: "Buon anno" il 1° gennaio, altrimenti quello per l'ora del giorno. Funzione pura. */
export function salutoDelGiorno(data: string, salutoPerOra: string): string {
  return data.slice(5) === '01-01' ? 'Buon anno' : salutoPerOra;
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

/** Gradi di ritardo minimo e massimo della lancetta di chi deve, e la cifra oltre la quale non arretra più. */
const RITARDO_MINIMO = 30;
const RITARDO_MASSIMO = 180;
const CIFRA_PIENA = 100;

/**
 * Lancette dell'orologio di Insieme a Capodanno, in gradi dalle 12 (negativi: prima della mezzanotte), dal saldo
 * (positivo: l'altra persona mi deve). Chi deve è "indietro": la sua lancetta resta prima delle 12, tanto più quanto
 * più deve (almeno 30°, così si vede anche un debito piccolo); l'altra è sulle 12. Alla pari sono tutte e due sulle 12:
 * scocca la mezzanotte. Funzione pura.
 */
export function lancetteOrologio(saldo: number): { mia: number; sua: number } {
  if (saldo === 0) return { mia: 0, sua: 0 };
  const quota = Math.min(Math.abs(saldo) / CIFRA_PIENA, 1);
  const ritardo = -Math.round(RITARDO_MINIMO + quota * (RITARDO_MASSIMO - RITARDO_MINIMO));
  return saldo > 0 ? { mia: 0, sua: ritardo } : { mia: ritardo, sua: 0 };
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
