import Dexie, { Table } from 'dexie';
import { Mese, Spesa } from './models';

class KakeboDb extends Dexie {
  spese!: Table<Spesa, number>;
  mesi!: Table<Mese, string>;
  constructor() {
    super('kakebo');
    this.version(1).stores({ spese: '++id, data, categoria', mesi: 'chiave' });
  }
}
export const db = new KakeboDb();
