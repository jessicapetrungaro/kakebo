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
