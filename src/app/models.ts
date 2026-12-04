export interface Categoria {
  id: string;
  nome: string;
  colore: string;
  ordine: number;
  scorciatoia: boolean;   // mostrata in evidenza nella pagina Aggiungi
  archiviata?: boolean;   // nascosta, ma conservata perché ha spese registrate
}

// Toni desaturati: distinguono le categorie senza dominare la pagina
export const PALETTE = [
  '#5b7c99', '#b8935a', '#7d6b91', '#b07068', '#6f8f72',
  '#5f8a8b', '#a0786a', '#8a8f5c', '#9b6b84', '#6e7480',
];

// Le categorie classiche del Kakebo. L'id coincide col vecchio nome,
// così le spese registrate prima restano collegate.
export const CATEGORIE_INIZIALI: Categoria[] = [
  { id: 'Sopravvivenza', nome: 'Sopravvivenza', colore: PALETTE[0], ordine: 0, scorciatoia: true },
  { id: 'Optional', nome: 'Optional', colore: PALETTE[1], ordine: 1, scorciatoia: true },
  { id: 'Cultura e svago', nome: 'Cultura e svago', colore: PALETTE[2], ordine: 2, scorciatoia: true },
  { id: 'Extra', nome: 'Extra', colore: PALETTE[3], ordine: 3, scorciatoia: true },
];

export interface Spesa { id?: number; data: string; importo: number; categoria: string; nota?: string; }
export interface Mese { chiave: string; entrate: number; speseFisse: number; risparmio: number; }

export const oggi = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-GG in ora locale

/** "2026-12" + 1 → "2027-01" */
export const aggiungiMesi = (chiave: string, n: number) => {
  const [a, m] = chiave.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** "2026-12" → "dicembre 2026" */
export const nomeMese = (chiave: string) => {
  const [a, m] = chiave.split('-').map(Number);
  return new Date(a, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
};

/** "2026-12-03" → "3 dicembre" */
export const dataBreve = (data: string) =>
  new Date(data + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });

export const meseVuoto = (chiave: string): Mese => ({ chiave, entrate: 0, speseFisse: 0, risparmio: 0 });

/**
 * Totale speso per categoria, nell'ordine scelto dall'utente.
 * Le archiviate compaiono solo se hanno spese nel periodo.
 */
export const righeCategorie = (categorie: Categoria[], spese: Spesa[]) => {
  const tot = new Map<string, number>();
  for (const s of spese) tot.set(s.categoria, (tot.get(s.categoria) ?? 0) + s.importo);
  return categorie
    .filter(c => !c.archiviata || tot.has(c.id))
    .map(c => ({ c, tot: tot.get(c.id) ?? 0 }));
};
