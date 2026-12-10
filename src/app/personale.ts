import { Categoria, Condivisa, Mese, PALETTE, Rata, Saldo, Spesa, coloreValido, convertiColore, meseVuoto } from './models';

// Dati personali sull'account Google: come sono fatti i documenti su Firestore e come si leggono.
// Funzioni pure, senza Firebase (le usano dati-cloud.ts, la migrazione e i test).
//
//   utenti/{uid}               { categorie: { id: CategoriaDoc }, preferenze: { nome, partner, tema, colori, modalita, feste, capodanno } }
//   utenti/{uid}/mesi/{AAAA-MM} { impostazioni?: { entrate, speseFisse, risparmio },
//                                 spese: { id: SpesaDoc }, saldi: { id: SaldoDoc } }
//
// Un documento per mese (e non uno per spesa): all'apertura dell'app si legge un documento per ogni mese,
// così le letture restano poche anche dopo anni di spese. Le spese in comune condivise stanno in coppie/{id}.

export type Impostazioni = Omit<Mese, 'chiave'>;
/** Spesa salvata nel documento del mese: senza id (è la chiave nella mappa) e senza i campi delle spese condivise. */
export type SpesaDoc = Omit<Spesa, 'id' | 'cloud' | 'daAltro'>;
export type SaldoDoc = Omit<Saldo, 'id' | 'cloud'>;
export type CategoriaDoc = Omit<Categoria, 'id'>;
export interface DocMese { impostazioni?: Impostazioni; spese?: Record<string, SpesaDoc>; saldi?: Record<string, SaldoDoc>; }
export interface Preferenze { nome?: string; partner?: string; tema?: string; colori?: string; modalita?: string;
  /** Feste (anno del loro dicembre) in cui il tema delle feste è già stato messo: vedi controllaFeste in utente.ts. */
  feste?: string;
  /** Come feste, per il tema di Capodanno. */
  capodanno?: string; }

/** Tutto ciò che sta sull'account (senza le spese in comune condivise). */
export interface Istantanea { spese: Spesa[]; mesi: Mese[]; categorie: Categoria[]; saldi: Saldo[]; }

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isData = (v: unknown): v is string => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Id casuale di 20 caratteri, come quelli che Firestore dà ai documenti nuovi. */
export function nuovoId(): string {
  const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  while (id.length < 20) {
    for (const b of crypto.getRandomValues(new Uint8Array(40))) {
      // 248 = 62 × 4: scarta i byte oltre, così ogni carattere ha la stessa probabilità
      if (b < 248 && id.length < 20) id += alfabeto[b % 62];
    }
  }
  return id;
}

/** Il mese ("AAAA-MM") in cui sta una spesa o un rimborso, cioè il documento che la contiene. */
export const meseDella = (v: { data: string }) => v.data.slice(0, 7);

// ---------- Verso Firestore ----------

const conRata = (r?: Rata) =>
  r && isStr(r.gruppo) && isNum(r.n) && isNum(r.di) ? { rata: { gruppo: r.gruppo, n: r.n, di: r.di } } : {};
const conCondivisa = (c?: Condivisa) =>
  c && isNum(c.totale) && (c.pagatoDa === 'io' || c.pagatoDa === 'altro')
    ? { condivisa: { totale: c.totale, pagatoDa: c.pagatoDa, ...(c.divisione === 'tutta' ? { divisione: 'tutta' as const } : {}) } } : {};

export const spesaVersoDoc = (s: Spesa): SpesaDoc => ({
  data: s.data, importo: s.importo, categoria: s.categoria, ...(s.nota ? { nota: s.nota } : {}),
  ...(isStr(s.appunti) && s.appunti ? { appunti: s.appunti } : {}),
  ...conRata(s.rata), ...conCondivisa(s.condivisa), ...(isNum(s.creata) ? { creata: s.creata } : {}),
});

export const saldoVersoDoc = (r: Saldo): SaldoDoc => ({
  data: r.data, importo: r.importo, da: r.da, ...(r.tipo === 'acquisto' ? { tipo: 'acquisto' as const } : {}),
  ...(r.nota ? { nota: r.nota } : {}), ...(isStr(r.appunti) && r.appunti ? { appunti: r.appunti } : {}),
  ...conRata(r.rata), ...(isNum(r.creata) ? { creata: r.creata } : {}),
});

export const categoriaVersoDoc = (c: Categoria): CategoriaDoc => ({
  nome: c.nome, colore: c.colore, ordine: c.ordine, scorciatoia: c.scorciatoia, ...(c.archiviata ? { archiviata: true } : {}),
});

// ---------- Da Firestore ----------
// I documenti li scrive l'app, ma meglio non fidarsi della forma: una voce malformata viene saltata.

function spesaDaDoc(id: string, d: Partial<SpesaDoc> | undefined): Spesa | null {
  if (!d || !isData(d.data) || !isNum(d.importo) || !isStr(d.categoria)) return null;
  return { id, ...spesaVersoDoc(d as SpesaDoc) };
}

function saldoDaDoc(id: string, d: Partial<SaldoDoc> | undefined): Saldo | null {
  if (!d || !isData(d.data) || !isNum(d.importo) || (d.da !== 'io' && d.da !== 'altro')) return null;
  return { id, ...saldoVersoDoc(d as SaldoDoc) };
}

/** Legge i documenti dei mesi: impostazioni dei mesi (solo quelli che le hanno), spese e rimborsi. */
export function leggiMesi(docs: { id: string; dati: DocMese }[]): { mesi: Mese[]; spese: Spesa[]; saldi: Saldo[] } {
  const mesi: Mese[] = [], spese: Spesa[] = [], saldi: Saldo[] = [];
  for (const { id, dati } of docs) {
    const i = dati.impostazioni;
    if (i) mesi.push({ chiave: id, entrate: isNum(i.entrate) ? i.entrate : 0, speseFisse: isNum(i.speseFisse) ? i.speseFisse : 0,
                       risparmio: isNum(i.risparmio) ? i.risparmio : 0 });
    for (const [k, d] of Object.entries(dati.spese ?? {})) { const s = spesaDaDoc(k, d); if (s) spese.push(s); }
    for (const [k, d] of Object.entries(dati.saldi ?? {})) { const r = saldoDaDoc(k, d); if (r) saldi.push(r); }
  }
  return { mesi, spese, saldi };
}

/** Legge le categorie del documento dell'utente, in ordine. */
export function leggiCategorie(mappa: Record<string, Partial<CategoriaDoc>> | undefined): Categoria[] {
  return Object.entries(mappa ?? {}).flatMap(([id, c], i) => !c || !isStr(c.nome) ? [] : [{
    id, nome: c.nome, colore: coloreValido(c.colore) ? convertiColore(c.colore) : PALETTE[i % PALETTE.length],
    ordine: isNum(c.ordine) ? c.ordine : i, scorciatoia: c.scorciatoia === true, ...(c.archiviata === true ? { archiviata: true } : {}),
  }]).sort((a, b) => a.ordine - b.ordine);
}

// ---------- Mesi ----------

/**
 * Impostazioni di un mese: quelle salvate; altrimenti copiate dall'ultimo mese precedente che le ha
 * (spese fisse e risparmio sì, entrate no: possono variare); altrimenti tutto a zero.
 */
export function meseDerivato(chiave: string, mesi: Mese[]): Mese {
  let prec: Mese | undefined;
  for (const m of mesi) {
    if (m.chiave === chiave) return m;
    if (m.chiave < chiave && (!prec || m.chiave > prec.chiave)) prec = m;
  }
  return prec ? { chiave, entrate: 0, speseFisse: prec.speseFisse, risparmio: prec.risparmio } : meseVuoto(chiave);
}

export const meseAZero = (m: Impostazioni) => !m.entrate && !m.speseFisse && !m.risparmio;

// ---------- Unione dei dati (spostamento dal telefono all'account) ----------

/** Cosa rende uguali due spese (o due rimborsi): due rate dello stesso acquisto sono voci diverse. */
export function chiaveDoppione(v: Spesa | Saldo): string {
  const comuni = [v.data, Math.round(v.importo * 100), v.nota ?? '', v.rata?.gruppo ?? '', v.rata?.n ?? 0];
  return 'da' in v
    ? JSON.stringify(['r', ...comuni, v.da, v.tipo ?? 'rimborso'])
    : JSON.stringify(['s', ...comuni, v.categoria, v.condivisa?.totale ?? null, v.condivisa?.pagatoDa ?? null]);
}

/**
 * Le voci di "nuove" che non ci sono già in "esistenti". Conta le ripetizioni: due caffè uguali nello stesso giorno
 * sono due spese, e se l'account ne ha già uno ne arriva solo l'altro.
 */
export function senzaDoppioni<T extends Spesa | Saldo>(nuove: T[], esistenti: (Spesa | Saldo)[]): T[] {
  const conta = new Map<string, number>();
  for (const e of esistenti) { const k = chiaveDoppione(e); conta.set(k, (conta.get(k) ?? 0) + 1); }
  return nuove.filter(v => {
    const k = chiaveDoppione(v), n = conta.get(k) ?? 0;
    if (n > 0) { conta.set(k, n - 1); return false; }
    return true;
  });
}

/**
 * Unisce i dati del telefono (versione precedente dell'app) a quelli già sull'account e restituisce cosa scrivere.
 * - Spese in comune e rimborsi già condivisi (cloud "coppie/…") sono già al sicuro nella coppia: si saltano.
 * - Spese e rimborsi: solo quelli che l'account non ha già.
 * - Mesi: vince l'account, a meno che il suo mese sia tutto a zero.
 * - Categorie: si aggiungono quelle con un id che l'account non ha; a parità di id vince l'account.
 */
export function unisci(telefono: Istantanea, account: Istantanea): Istantanea {
  const condivisa = (v: Spesa | Saldo) => !!v.cloud?.startsWith('coppie/');
  const mesiAccount = new Map(account.mesi.map(m => [m.chiave, m]));
  const idCategorie = new Set(account.categorie.map(c => c.id));
  return {
    spese: senzaDoppioni(telefono.spese.filter(s => !condivisa(s)), account.spese).map(({ id, cloud, daAltro, ...s }) => s),
    saldi: senzaDoppioni(telefono.saldi.filter(r => !condivisa(r)), account.saldi).map(({ id, cloud, ...r }) => r),
    mesi: telefono.mesi.filter(m => !meseAZero(m) && (!mesiAccount.has(m.chiave) || meseAZero(mesiAccount.get(m.chiave)!))),
    categorie: telefono.categorie.filter(c => !idCategorie.has(c.id)),
  };
}
