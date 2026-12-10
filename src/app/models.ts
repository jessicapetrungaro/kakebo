export interface Categoria {
  id: string;
  nome: string;
  colore: string;
  ordine: number;
  scorciatoia: boolean;   // mostrata in evidenza nella pagina Aggiungi
  archiviata?: boolean;   // nascosta, ma conservata perché ha spese registrate
}

// Colori delle categorie: dodici "posti" (--cat-0 … --cat-11 in styles.scss), ognuno con un colore
// per il tema chiaro e uno per lo scuro (validati anche per daltonici). Il database salva solo il posto,
// così i colori si possono ritoccare senza toccare i dati. Ordine fisso: le nuove categorie
// prendono il primo posto libero. Da usare per pallini e barre, mai per il testo.
export const PALETTE = Array.from({ length: 12 }, (_, i) => `var(--cat-${i})`);

/** Palette esadecimale della versione 1.3 → posto della palette a temi. */
const PALETTE_V3: Record<string, string> = {
  '#257de0': PALETTE[0], '#f47230': PALETTE[1], '#6a4ce2': PALETTE[2], '#ee7fac': PALETTE[3],
  '#00b894': PALETTE[4], '#f2a600': PALETTE[5], '#008a17': PALETTE[6], '#ec4647': PALETTE[7],
};
/** Palette desaturata delle prime versioni → palette 1.3. */
const PALETTE_V2: Record<string, string> = {
  '#5b7c99': '#257de0', '#b8935a': '#f47230', '#7d6b91': '#6a4ce2', '#b07068': '#ee7fac',
  '#6f8f72': '#008a17', '#5f8a8b': '#00b894', '#a0786a': '#f2a600', '#8a8f5c': '#008a17',
  '#9b6b84': '#ee7fac', '#6e7480': '#6a4ce2',
};

/** Converte un colore salvato da una versione precedente nel posto della palette a temi. */
export function convertiColore(c: string): string {
  const hex = c.toLowerCase();
  return PALETTE_V3[PALETTE_V2[hex] ?? hex] ?? c;
}
export const coloreValido = (c: unknown): c is string =>
  typeof c === 'string' && (/^#[0-9a-f]{6}$/i.test(c) || PALETTE.includes(c));

// Le categorie classiche del Kakebo. L'id coincide col vecchio nome,
// così le spese registrate prima restano collegate.
export const CATEGORIE_INIZIALI: Categoria[] = [
  { id: 'Sopravvivenza', nome: 'Sopravvivenza', colore: PALETTE[0], ordine: 0, scorciatoia: true },
  { id: 'Optional', nome: 'Optional', colore: PALETTE[1], ordine: 1, scorciatoia: true },
  { id: 'Cultura e svago', nome: 'Cultura e svago', colore: PALETTE[2], ordine: 2, scorciatoia: true },
  { id: 'Extra', nome: 'Extra', colore: PALETTE[3], ordine: 3, scorciatoia: true },
];

/** Per gli acquisti a rate: ogni rata è una spesa a sé, nel suo mese. "gruppo" lega le rate dello stesso acquisto. */
export interface Rata { gruppo: string; n: number; di: number; }
/**
 * Spesa in comune, divisa sempre a metà. "importo" della Spesa è la propria quota (è quella che conta nel mese);
 * qui si tiene lo scontrino intero e chi l'ha pagato, per calcolare chi deve quanto all'altro.
 */
export interface Condivisa {
  totale: number;
  pagatoDa: 'io' | 'altro';
  /** "tutta": pagata dall'altro ma interamente per me (la mia quota è il totale). Assente = a metà. */
  divisione?: 'meta' | 'tutta';
}
/**
 * cloud: percorso del documento su Firestore (es. "coppie/abc/spese/xyz") se la spesa in comune è condivisa con l'altra persona.
 * daAltro: aggiunta dall'altra persona e messa nella prima categoria in evidenza perché la sua categoria non c'è tra le mie.
 * nota: la descrizione (si vede nelle liste); appunti: la nota in più, facoltativa (solo nel dettaglio).
 * id: id della voce sull'account (o del documento condiviso, per le spese in comune). creata: quando è stata aggiunta
 * (millisecondi), per mettere in ordine le spese dello stesso giorno.
 */
export interface Spesa {
  id?: string; data: string; importo: number; categoria: string; nota?: string; appunti?: string; rata?: Rata; condivisa?: Condivisa; cloud?: string;
  daAltro?: boolean; creata?: number;
}

/**
 * Soldi passati tra le due persone, che non sono una mia spesa: spostano solo il saldo. "da" è chi ha pagato.
 * - rimborso (o tipo assente, nei dati più vecchi): restituzione per azzerare il saldo;
 * - acquisto: comprato interamente per l'altro (es. io pago 60 € di scarpe per lui: mi deve 60 €, nel mio mese non conta).
 */
/** rata: acquisto a rate per l'altra persona, una voce per ogni rata (come le spese a rate). */
export interface Saldo {
  id?: string; data: string; importo: number; da: 'io' | 'altro'; tipo?: 'rimborso' | 'acquisto'; nota?: string; appunti?: string; rata?: Rata; cloud?: string;
  creata?: number;
}

/**
 * Quota propria di una spesa in comune. A metà: metà al centesimo, l'eventuale centesimo dispari resta a chi ha pagato.
 * "tutta" (pagata dall'altro interamente per me): la quota è il totale.
 */
export function quotaMia(totale: number, pagatoDa: 'io' | 'altro', divisione: 'meta' | 'tutta' = 'meta'): number {
  if (divisione === 'tutta' && pagatoDa === 'altro') return totale;
  const [chiPaga, altro] = dividiInRate(totale, 2);
  return pagatoDa === 'io' ? chiPaga : altro;
}

/**
 * Spesa davvero divisa tra i due: in comune e non pagata dall'altro "tutta per me".
 * Solo queste contano in "speso insieme" (Insieme e Storico); le altre, come gli acquisti per l'altro, spostano solo il saldo.
 */
export const divisaTraNoi = (s: Spesa) =>
  !!s.condivisa && !(s.condivisa.divisione === 'tutta' && s.condivisa.pagatoDa === 'altro');

/**
 * Saldo tra le due persone: positivo = l'altro deve a me, negativo = io devo all'altro.
 * Se ho pagato io, l'altro mi deve la sua parte; se ha pagato l'altro, io gli devo la mia (metà o tutto).
 * Rimborsi e acquisti per l'altro spostano il saldo verso chi ha dato i soldi.
 */
export function calcolaSaldo(spese: Spesa[], saldi: Saldo[]): number {
  let cent = 0;
  for (const s of spese) {
    if (!s.condivisa) continue;
    cent += s.condivisa.pagatoDa === 'io'
      ? Math.round((s.condivisa.totale - s.importo) * 100)
      : -Math.round(s.importo * 100);
  }
  for (const r of saldi) cent += (r.da === 'io' ? 1 : -1) * Math.round(r.importo * 100);
  return cent / 100;
}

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
/**
 * Dopo la modifica di una rata: le rate successive dello stesso acquisto con categoria, nota e appunti della rata modificata.
 * Importo e data restano quelli di ogni rata. Restituisce solo quelle che cambiano.
 */
export function rateSuccessive(spese: Spesa[], s: Spesa): Spesa[] {
  if (!s.rata) return [];
  const { gruppo, n } = s.rata;
  return spese
    .filter(x => x.id !== s.id && x.rata?.gruppo === gruppo && x.rata.n > n)
    .filter(x => x.categoria !== s.categoria || x.nota !== s.nota || x.appunti !== s.appunti)
    .map(x => ({ ...x, categoria: s.categoria, nota: s.nota, appunti: s.appunti }));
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
