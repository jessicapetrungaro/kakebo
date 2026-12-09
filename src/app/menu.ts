import type { Modalita } from './utente';

// Voci del menu a pillola, in base alla modalità (vedi utente.ts). Funzioni pure: le usa app.ts e i test.

/** Le pagine dell'app. 'aggiungi' non è nel menu: si apre dai bottoni di Home e Insieme. */
export type IdTab = 'home' | 'mese' | 'insieme' | 'storico' | 'impostazioni' | 'aggiungi';
export type IdVoce = Exclude<IdTab, 'aggiungi'>;
export interface Voce { id: IdVoce; label: string; icona: string; }

const TUTTE: Voce[] = [
  { id: 'home', label: 'Home', icona: 'M3.5 10.5 12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5A1.5 1.5 0 0 1 3.5 19z' },
  { id: 'mese', label: 'Mese', icona: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6.5A1.5 1.5 0 0 1 5 5zM3.5 10h17M8 3v4M16 3v4' },
  { id: 'insieme', label: 'Insieme', icona: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6' },
  { id: 'storico', label: 'Storico', icona: 'M5 20v-8M12 20V5M19 20v-5' },
  { id: 'impostazioni', label: 'Impostazioni', icona: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' },
];

const PER_MODALITA: Record<Modalita, IdVoce[]> = {
  completa: ['home', 'mese', 'insieme', 'storico', 'impostazioni'],
  insieme: ['insieme', 'storico', 'impostazioni'],
  mese: ['home', 'mese', 'storico', 'impostazioni'],
};

/** Le voci del menu, nell'ordine. Modalità non ancora scelta: il menu completo. La prima voce è la pagina di apertura. */
export function vociDelMenu(m: Modalita | null): Voce[] {
  const ids = PER_MODALITA[m ?? 'completa'];
  return TUTTE.filter(v => ids.includes(v.id));
}

/** Il tab da mostrare quando cambia il menu: resta dov'è se esiste ancora (o se è Aggiungi), altrimenti la prima voce. */
export function tabValido(tab: IdTab, voci: Voce[]): IdTab {
  return tab === 'aggiungi' || voci.some(v => v.id === tab) ? tab : voci[0].id;
}
