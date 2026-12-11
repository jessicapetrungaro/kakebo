import { Injectable, computed } from '@angular/core';
import { categorie, eliminaCategoria, salvaCategorie, spese } from './dati';
import { Categoria, PALETTE } from './models';

@Injectable({ providedIn: 'root' })
export class CategorieService {
  /** Tutte le categorie, archiviate comprese, in ordine. */
  tutte = categorie;
  attive = computed(() => this.tutte().filter(c => !c.archiviata));
  archiviate = computed(() => this.tutte().filter(c => c.archiviata));
  scorciatoie = computed(() => this.attive().filter(c => c.scorciatoia));
  altre = computed(() => this.attive().filter(c => !c.scorciatoia));
  private mappa = computed(() => new Map(this.tutte().map(c => [c.id, c])));

  get(id: string) { return this.mappa().get(id); }
  colore(id: string) { return this.get(id)?.colore ?? PALETTE[PALETTE.length - 1]; }

  /** Crea la categoria e ne restituisce l'id. */
  async aggiungi(nome: string) {
    const lista = this.tutte();
    const usati = new Set(lista.map(c => c.colore));
    const id = crypto.randomUUID();
    await salvaCategorie([{
      id,
      nome,
      colore: PALETTE.find(p => !usati.has(p)) ?? PALETTE[lista.length % PALETTE.length],
      ordine: Math.max(-1, ...lista.map(c => c.ordine)) + 1,
      scorciatoia: false,
    }]);
    return id;
  }

  /** C'è già una categoria (anche archiviata) con questo nome, senza badare alle maiuscole? */
  esiste(nome: string, tranneId?: string) {
    const n = nome.trim().toLocaleLowerCase('it');
    return this.tutte().some(c => c.id !== tranneId && c.nome.toLocaleLowerCase('it') === n);
  }

  async aggiorna(id: string, modifiche: Partial<Categoria>) {
    const c = this.get(id);
    if (c) await salvaCategorie([{ ...c, ...modifiche, id }]);
  }

  /**
   * Salva un nuovo ordine: gli id passati vanno in testa nell'ordine dato,
   * le categorie non elencate (es. archiviate nascoste) li seguono.
   */
  async riordina(ids: string[]) {
    const resto = this.tutte().map(c => c.id).filter(id => !ids.includes(id));
    await salvaCategorie([...ids, ...resto].flatMap((id, ordine) => {
      const c = this.get(id);
      return c && c.ordine !== ordine ? [{ ...c, ordine }] : [];
    }));
  }

  /** Elimina la categoria; se ha spese registrate la archivia per non perderle. */
  async elimina(id: string): Promise<'eliminata' | 'archiviata'> {
    if (spese().some(s => s.categoria === id)) {
      await this.aggiorna(id, { archiviata: true, scorciatoia: false });
      return 'archiviata';
    }
    await eliminaCategoria(id);
    return 'eliminata';
  }
}
