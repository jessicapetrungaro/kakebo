/** Le feste di Natale: dall'8 dicembre (Immacolata) al 6 gennaio (Epifania), estremi compresi. */
const INIZIO_FESTE = '12-08';
const FINE_FESTE = '01-06';

/** Vero se la data (`AAAA-MM-GG`) cade nel periodo delle feste. Funzione pura. */
export function periodoDelleFeste(data: string): boolean {
  const meseGiorno = data.slice(5);
  return meseGiorno >= INIZIO_FESTE || meseGiorno <= FINE_FESTE;
}
