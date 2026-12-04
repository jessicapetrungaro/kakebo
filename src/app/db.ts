import Dexie, { Table } from 'dexie';
import { CATEGORIE_INIZIALI, Categoria, Mese, Spesa } from './models';

class KakeboDb extends Dexie {
  spese!: Table<Spesa, number>;
  mesi!: Table<Mese, string>;
  categorie!: Table<Categoria, string>;
  constructor() {
    super('kakebo');
    this.version(1).stores({ spese: '++id, data, categoria', mesi: 'chiave' });
    // v2: categorie personalizzabili. Chi aggiorna riceve le 4 categorie classiche.
    this.version(2)
      .stores({ spese: '++id, data, categoria', mesi: 'chiave', categorie: 'id, ordine' })
      .upgrade(tx => tx.table('categorie').bulkAdd(CATEGORIE_INIZIALI));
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

/** Spese registrate in un mese ("AAAA-MM"). */
export const speseDelMese = (chiave: string) =>
  db.spese.where('data').between(chiave + '-01', chiave + '-31', true, true).toArray();
