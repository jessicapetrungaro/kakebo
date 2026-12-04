export interface Categoria {
  id: string;
  nome: string;
  colore: string;
  ordine: number;
  scorciatoia: boolean;   // mostrata in evidenza nella pagina Aggiungi
  archiviata?: boolean;   // nascosta, ma conservata perché ha spese registrate
}

// Palette categorica validata (luminosità, saturazione, separazione anche per daltonici).
// Ordine fisso: le nuove categorie prendono il primo colore libero. Il colore va usato
// per pallini e barre, mai per il testo (alcuni toni chiari non hanno contrasto sufficiente).
export const PALETTE = [
  '#257de0', '#f47230', '#00b894', '#f2a600',
  '#ee7fac', '#008a17', '#6a4ce2', '#ec4647',
];

/** Vecchia palette desaturata → nuova, per aggiornare le categorie già salvate. */
export const PALETTE_V2: Record<string, string> = {
  '#5b7c99': PALETTE[0], '#b8935a': PALETTE[1], '#7d6b91': PALETTE[6], '#b07068': PALETTE[4],
  '#6f8f72': PALETTE[5], '#5f8a8b': PALETTE[2], '#a0786a': PALETTE[3], '#8a8f5c': PALETTE[5],
  '#9b6b84': PALETTE[4], '#6e7480': PALETTE[6],
};

// Le categorie classiche del Kakebo. L'id coincide col vecchio nome,
// così le spese registrate prima restano collegate.
export const CATEGORIE_INIZIALI: Categoria[] = [
  { id: 'Sopravvivenza', nome: 'Sopravvivenza', colore: PALETTE[0], ordine: 0, scorciatoia: true },
  { id: 'Optional', nome: 'Optional', colore: PALETTE[1], ordine: 1, scorciatoia: true },
  { id: 'Cultura e svago', nome: 'Cultura e svago', colore: PALETTE[6], ordine: 2, scorciatoia: true },
  { id: 'Extra', nome: 'Extra', colore: PALETTE[4], ordine: 3, scorciatoia: true },
];

/** Per gli acquisti a rate: ogni rata è una spesa a sé, nel suo mese. "gruppo" lega le rate dello stesso acquisto. */
export interface Rata { gruppo: string; n: number; di: number; }
export interface Spesa { id?: number; data: string; importo: number; categoria: string; nota?: string; rata?: Rata; }

/** Stesso giorno, n mesi dopo; se il mese è più corto usa l'ultimo giorno (31 gen + 1 → 28 feb). */
export function stessoGiornoTraMesi(data: string, n: number): string {
  const [a, m, g] = data.split('-').map(Number);
  const ultimo = new Date(a, m - 1 + n + 1, 0).getDate();
  return new Date(a, m - 1 + n, Math.min(g, ultimo), 12).toLocaleDateString('sv-SE');
}

/** Divide un totale in n rate al centesimo; l'eventuale resto va sulla prima (100 / 3 → 33,34 + 33,33 + 33,33). */
export function dividiInRate(totale: number, n: number): number[] {
  const cent = Math.round(totale * 100);
  const base = Math.floor(cent / n);
  return Array.from({ length: n }, (_, i) => (base + (i === 0 ? cent - base * n : 0)) / 100);
}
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
