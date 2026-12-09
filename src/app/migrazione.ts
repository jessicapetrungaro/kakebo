import Dexie from 'dexie';
import { leggiBackup } from './backup';
import { avviso } from './dati';
import type { Istantanea } from './personale';

// Fino alla versione 1.15 i dati stavano solo sul telefono, in IndexedDB (database Dexie "kakebo").
// Al primo accesso con la nuova versione vengono spostati sull'account Google (senza doppioni) e, quando il server
// ha confermato, il database del telefono viene eliminato. Modulo caricato solo per questo controllo.

/** Nome storico del database sul telefono. */
const VECCHIO_DB = 'kakebo';

/**
 * Se sul telefono c'è ancora il database della versione precedente, ne passa il contenuto a "scrivi"
 * (che lo unisce all'account) e poi lo elimina. Se qualcosa va storto il database resta, e si riprova al prossimo avvio.
 */
export async function spostaDalTelefono(scrivi: (d: Istantanea) => Promise<{ ok: boolean; arrivati: number }>) {
  if (!(await Dexie.exists(VECCHIO_DB))) return;
  // Senza versioni dichiarate Dexie apre il database così com'è, qualunque sia la versione dello schema
  const vecchio = new Dexie(VECCHIO_DB);
  try {
    await vecchio.open();
    const tabella = (nome: string) => vecchio.tables.some(t => t.name === nome) ? vecchio.table(nome).toArray() : Promise.resolve(undefined);
    const [spese, mesi, categorie, saldi] = await Promise.all(['spese', 'mesi', 'categorie', 'saldi'].map(tabella));
    vecchio.close();
    // Stessi controlli di un backup: converte i colori vecchi e ricrea le categorie mancanti
    const telefono = leggiBackup(JSON.stringify({ spese: spese ?? [], mesi: mesi ?? [], categorie, saldi: saldi ?? [] }));
    const { ok, arrivati } = await scrivi(telefono);
    if (!ok) return;
    await Dexie.delete(VECCHIO_DB);
    if (arrivati) avviso.set('I dati di questo telefono ora sono salvati sul tuo account Google');
  } catch (e) {
    vecchio.close();
    console.error('Spostamento dei dati dal telefono non riuscito', e);
  }
}
