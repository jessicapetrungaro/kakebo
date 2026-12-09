import Dexie, { Table } from 'dexie';
import { CATEGORIE_INIZIALI, Categoria, Mese, PALETTE, Saldo, Spesa, calcolaSaldo, coloreValido, convertiColore } from './models';

class KakeboDb extends Dexie {
  spese!: Table<Spesa, number>;
  mesi!: Table<Mese, string>;
  categorie!: Table<Categoria, string>;
  saldi!: Table<Saldo, number>;
  constructor() {
    super('kakebo'); // nome storico del database: non cambiarlo, o i dati salvati non si trovano più
    this.version(1).stores({ spese: '++id, data, categoria', mesi: 'chiave' });
    // v2: categorie personalizzabili. Chi aggiorna riceve le 4 categorie classiche.
    this.version(2)
      .stores({ spese: '++id, data, categoria', mesi: 'chiave', categorie: 'id, ordine' })
      .upgrade(tx => tx.table('categorie').bulkAdd(CATEGORIE_INIZIALI));
    // v3: nuova palette validata. v4: colori legati al tema (var(--cat-N)).
    // Entrambe convertono i colori delle categorie esistenti.
    for (const v of [3, 4]) {
      this.version(v)
        .stores({ spese: '++id, data, categoria', mesi: 'chiave', categorie: 'id, ordine' })
        .upgrade(tx => tx.table('categorie').toCollection().modify((c: Categoria) => {
          c.colore = convertiColore(c.colore);
        }));
    }
    // v5: spese in comune. Le spese hanno il campo facoltativo "condivisa" (non indicizzato),
    // i rimborsi tra le due persone vanno nella nuova tabella "saldi".
    this.version(5).stores({ spese: '++id, data, categoria', mesi: 'chiave', categorie: 'id, ordine', saldi: '++id, data' });
    // v6: spese in comune condivise con l'altra persona. "cloud" (indicizzato) è il percorso del documento su Firestore.
    this.version(6).stores({ spese: '++id, data, categoria, cloud', mesi: 'chiave', categorie: 'id, ordine', saldi: '++id, data, cloud' });
    // Database nuovo: l'upgrade non gira, quindi le inseriamo qui.
    this.on('populate', tx => { tx.table('categorie').bulkAdd(CATEGORIE_INIZIALI); });
  }
}
export const db = new KakeboDb();

/**
 * Se il mese non ha ancora impostazioni, le copia dall'ultimo mese precedente registrato:
 * spese fisse e obiettivo di risparmio sì, entrate no (possono variare), nessun riporto del saldo.
 */
export function assicuraMese(chiave: string) {
  return db.transaction('rw', db.mesi, async () => {
    if (await db.mesi.get(chiave)) return;
    const prec = await db.mesi.where('chiave').below(chiave).last();
    if (!prec) return;
    await db.mesi.add({ chiave, entrate: 0, speseFisse: prec.speseFisse, risparmio: prec.risparmio });
  });
}

export interface Istantanea { spese: Spesa[]; mesi: Mese[]; categorie: Categoria[]; saldi: Saldo[]; }

/**
 * Cancella spese, mesi e rimborsi e riporta le categorie a quelle iniziali.
 * Restituisce una copia di tutto, per poter annullare.
 */
export function cancellaTutto(): Promise<Istantanea> {
  return db.transaction('rw', [db.spese, db.mesi, db.categorie, db.saldi], async () => {
    const copia = { spese: await db.spese.toArray(), mesi: await db.mesi.toArray(), categorie: await db.categorie.toArray(), saldi: await db.saldi.toArray() };
    await Promise.all([db.spese.clear(), db.mesi.clear(), db.categorie.clear(), db.saldi.clear()]);
    await db.categorie.bulkAdd(CATEGORIE_INIZIALI);
    return copia;
  });
}

/**
 * Sostituisce tutti i dati con quelli dati (ripristino dopo un annulla, o importazione di un backup).
 * Restituisce una copia dei dati precedenti, per poter annullare a sua volta.
 */
export function ripristina(nuovi: Istantanea): Promise<Istantanea> {
  return db.transaction('rw', [db.spese, db.mesi, db.categorie, db.saldi], async () => {
    const copia = { spese: await db.spese.toArray(), mesi: await db.mesi.toArray(), categorie: await db.categorie.toArray(), saldi: await db.saldi.toArray() };
    await Promise.all([db.spese.clear(), db.mesi.clear(), db.categorie.clear(), db.saldi.clear()]);
    await Promise.all([db.spese.bulkPut(nuovi.spese), db.mesi.bulkPut(nuovi.mesi), db.categorie.bulkPut(nuovi.categorie), db.saldi.bulkPut(nuovi.saldi)]);
    return copia;
  });
}

// ---------- Backup ----------

export interface Backup extends Istantanea { nome?: string; partner?: string; esportato?: string; }

/** Crea il file di backup (JSON) con tutti i dati, il nome e il nome di chi divide le spese. */
export async function creaBackup(nome: string, partner = ''): Promise<File> {
  const dati = {
    app: 'quadra', formato: 3, esportato: new Date().toISOString(), nome: nome || undefined, partner: partner || undefined,
    spese: await db.spese.toArray(), mesi: await db.mesi.toArray(), categorie: await db.categorie.toArray(),
    saldi: await db.saldi.toArray(),
  };
  const giorno = new Date().toLocaleDateString('sv-SE');
  return new File([JSON.stringify(dati, null, 2)], `quadra-backup-${giorno}.json`, { type: 'application/json' });
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

/**
 * Legge e controlla un file di backup. Accetta anche i backup vecchi (senza categorie):
 * in quel caso usa le categorie iniziali. Lancia un Error con un messaggio leggibile se il file non va bene.
 */
export function leggiBackup(testo: string): Backup {
  let d: any;
  try { d = JSON.parse(testo); } catch { throw new Error('Il file non è un backup valido (non è JSON).'); }
  if (!d || !Array.isArray(d.spese) || !Array.isArray(d.mesi)) {
    throw new Error('Il file non sembra un backup di Quadra.');
  }

  const spese: Spesa[] = d.spese.map((s: any, i: number) => {
    if (!isStr(s?.data) || !/^\d{4}-\d{2}-\d{2}$/.test(s.data) || !isNum(s.importo) || !isStr(s.categoria)) {
      throw new Error(`Spesa n. ${i + 1} non valida nel backup.`);
    }
    return { ...(isNum(s.id) ? { id: s.id } : {}), data: s.data, importo: s.importo, categoria: s.categoria,
             ...(isStr(s.nota) && s.nota ? { nota: s.nota } : {}),
             ...(isStr(s.rata?.gruppo) && isNum(s.rata.n) && isNum(s.rata.di) ? { rata: { gruppo: s.rata.gruppo, n: s.rata.n, di: s.rata.di } } : {}),
             ...(isNum(s.condivisa?.totale) && (s.condivisa.pagatoDa === 'io' || s.condivisa.pagatoDa === 'altro')
                 ? { condivisa: { totale: s.condivisa.totale, pagatoDa: s.condivisa.pagatoDa,
                                  ...(s.condivisa.divisione === 'tutta' ? { divisione: 'tutta' as const } : {}) } } : {}),
             // Collegamento alla spesa condivisa: senza, dopo il ripristino la sincronizzazione la creerebbe una seconda volta
             ...(isStr(s.cloud) && s.condivisa ? { cloud: s.cloud } : {}), ...(s.daAltro === true && s.condivisa ? { daAltro: true } : {}) };
  });

  const mesi: Mese[] = d.mesi.map((m: any, i: number) => {
    if (!isStr(m?.chiave) || !/^\d{4}-\d{2}$/.test(m.chiave)) throw new Error(`Mese n. ${i + 1} non valido nel backup.`);
    return { chiave: m.chiave, entrate: isNum(m.entrate) ? m.entrate : 0,
             speseFisse: isNum(m.speseFisse) ? m.speseFisse : 0, risparmio: isNum(m.risparmio) ? m.risparmio : 0 };
  });

  let categorie: Categoria[] = Array.isArray(d.categorie)
    ? d.categorie.map((c: any, i: number) => {
        if (!isStr(c?.id) || !isStr(c.nome)) throw new Error(`Categoria n. ${i + 1} non valida nel backup.`);
        const colore = coloreValido(c.colore) ? convertiColore(c.colore) : PALETTE[i % PALETTE.length];
        return { id: c.id, nome: c.nome, colore, ordine: isNum(c.ordine) ? c.ordine : i,
                 scorciatoia: c.scorciatoia === true, ...(c.archiviata === true ? { archiviata: true } : {}) };
      })
    : CATEGORIE_INIZIALI.map(c => ({ ...c }));

  // I backup precedenti non hanno i rimborsi
  const saldi: Saldo[] = (Array.isArray(d.saldi) ? d.saldi : []).map((r: any, i: number) => {
    if (!isStr(r?.data) || !/^\d{4}-\d{2}-\d{2}$/.test(r.data) || !isNum(r.importo) || (r.da !== 'io' && r.da !== 'altro')) {
      throw new Error(`Rimborso n. ${i + 1} non valido nel backup.`);
    }
    return { ...(isNum(r.id) ? { id: r.id } : {}), data: r.data, importo: r.importo, da: r.da,
             ...(r.tipo === 'acquisto' ? { tipo: 'acquisto' as const } : {}), ...(isStr(r.nota) && r.nota ? { nota: r.nota } : {}),
             ...(isStr(r.rata?.gruppo) && isNum(r.rata.n) && isNum(r.rata.di) ? { rata: { gruppo: r.rata.gruppo, n: r.rata.n, di: r.rata.di } } : {}),
             ...(isStr(r.cloud) ? { cloud: r.cloud } : {}) };
  });

  // Spese con una categoria che il backup non contiene: la ricrea (archiviata) per non perderle
  const note = new Set(categorie.map(c => c.id));
  for (const id of new Set(spese.map(s => s.categoria))) {
    if (!note.has(id)) {
      categorie.push({ id, nome: id, colore: PALETTE[categorie.length % PALETTE.length], ordine: categorie.length, scorciatoia: false, archiviata: true });
      note.add(id);
    }
  }

  return { spese, mesi, categorie, saldi, nome: isStr(d.nome) ? d.nome : undefined, partner: isStr(d.partner) ? d.partner : undefined,
           esportato: isStr(d.esportato) && !isNaN(Date.parse(d.esportato)) ? d.esportato : undefined };
}

/**
 * Saldo con l'altra persona su tutte le spese in comune (positivo = mi deve, negativo = gli devo)
 * e se le spese in comune sono usate (almeno una spesa, acquisto o rimborso). Usato sia dalla Home sia dalla sezione Insieme.
 * Le rate dei mesi futuri non contano ancora: il saldo cresce una rata alla volta, quando arriva il suo giorno.
 */
export async function statoInsieme(): Promise<{ saldo: number; usato: boolean }> {
  const [spese, saldi] = await Promise.all([db.spese.filter(s => !!s.condivisa).toArray(), db.saldi.toArray()]);
  const oggi = new Date().toLocaleDateString('sv-SE');
  const arrivate = <T extends { data: string }>(v: T[]) => v.filter(x => x.data <= oggi);
  return { saldo: calcolaSaldo(arrivate(spese), arrivate(saldi)), usato: spese.length > 0 || saldi.length > 0 };
}

/** Spese registrate in un mese ("AAAA-MM"). */
export const speseDelMese = (chiave: string) =>
  db.spese.where('data').between(chiave + '-01', chiave + '-31', true, true).toArray();
