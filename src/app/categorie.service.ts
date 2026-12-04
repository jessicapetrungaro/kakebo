import { Injectable, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { db } from './db';
import { Categoria, PALETTE } from './models';

@Injectable({ providedIn: 'root' })
export class CategorieService {
  /** Tutte le categorie, archiviate comprese, in ordine. */
  tutte = toSignal(from(liveQuery(() => db.categorie.orderBy('ordine').toArray())), { initialValue: [] as Categoria[] });
  attive = computed(() => this.tutte().filter(c => !c.archiviata));
  archiviate = computed(() => this.tutte().filter(c => c.archiviata));
  scorciatoie = computed(() => this.attive().filter(c => c.scorciatoia));
  altre = computed(() => this.attive().filter(c => !c.scorciatoia));
  private mappa = computed(() => new Map(this.tutte().map(c => [c.id, c])));

  get(id: string) { return this.mappa().get(id); }
  colore(id: string) { return this.get(id)?.colore ?? PALETTE[PALETTE.length - 1]; }

  async aggiungi(nome: string) {
    const lista = this.tutte();
    const usati = new Set(lista.map(c => c.colore));
    await db.categorie.add({
      id: crypto.randomUUID(),
      nome,
      colore: PALETTE.find(p => !usati.has(p)) ?? PALETTE[lista.length % PALETTE.length],
      ordine: Math.max(-1, ...lista.map(c => c.ordine)) + 1,
      scorciatoia: false,
    });
  }

  aggiorna(id: string, modifiche: Partial<Categoria>) {
    return db.categorie.update(id, modifiche);
  }

  /**
   * Salva un nuovo ordine: gli id passati vanno in testa nell'ordine dato,
   * le categorie non elencate (es. archiviate nascoste) li seguono.
   */
  async riordina(ids: string[]) {
    const resto = this.tutte().map(c => c.id).filter(id => !ids.includes(id));
    await db.categorie.bulkUpdate([...ids, ...resto].map((key, ordine) => ({ key, changes: { ordine } })));
  }

  /** Elimina la categoria; se ha spese registrate la archivia per non perderle. */
  async elimina(id: string): Promise<'eliminata' | 'archiviata'> {
    const usata = await db.spese.where('categoria').equals(id).count();
    if (usata > 0) {
      await db.categorie.update(id, { archiviata: true, scorciatoia: false });
      return 'archiviata';
    }
    await db.categorie.delete(id);
    return 'eliminata';
  }
}
