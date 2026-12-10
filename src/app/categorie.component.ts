import { Component, inject, linkedSignal, signal } from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CategorieService } from './categorie.service';
import { Categoria, PALETTE } from './models';

@Component({
  selector: 'app-categorie',
  standalone: true,
  imports: [MatFormFieldModule, MatInputModule, MatButtonModule, MatSnackBarModule, CdkDropList, CdkDrag, CdkDragHandle],
  template: `
    <div class="gestione">
      <section class="section">
        <p class="hint">Tocca ★ per metterla tra le scorciatoie. Trascina ⠿ per cambiare l'ordine.</p>
        <div class="list" cdkDropList cdkDropListLockAxis="y" (cdkDropListDropped)="sposta($event)">
          @for (c of ordinate(); track c.id) {
            <!-- Riga + tavolozza dei colori si spostano insieme; si trascina solo dalla maniglia -->
            <div class="voce" cdkDrag cdkDragLockAxis="y" cdkDragBoundary=".list">
            <div class="row" [style.--c]="c.colore">
              <span class="maniglia" cdkDragHandle aria-label="Trascina per riordinare" title="Trascina per riordinare">⠿</span>
              <button type="button" class="ico star" [class.on]="c.scorciatoia" [attr.aria-label]="c.scorciatoia ? 'Togli dalle scorciatoie' : 'Aggiungi alle scorciatoie'"
                      (click)="cat.aggiorna(c.id, { scorciatoia: !c.scorciatoia })">{{ c.scorciatoia ? '★' : '☆' }}</button>
              <button type="button" class="swatch" aria-label="Cambia colore" (click)="aperta.set(aperta() === c.id ? null : c.id)"></button>
              <input class="nome" [value]="c.nome" (change)="rinomina(c, $event)" aria-label="Nome categoria"
                     (keydown.enter)="$event.preventDefault(); $any($event.target).blur()" />
              <button type="button" class="ico del" [attr.aria-label]="'Elimina ' + c.nome" (click)="elimina(c)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9 7V4.5h6V7" /></svg>
              </button>
            </div>
            @if (aperta() === c.id) {
              <div class="palette">
                @for (p of palette; track p) {
                  <button type="button" class="swatch big" [style.--c]="p" [class.on]="p === c.colore"
                          [attr.aria-label]="'Colore ' + p" (click)="cat.aggiorna(c.id, { colore: p }); aperta.set(null)"></button>
                }
              </div>
            }
            </div>
          } @empty {
            <div class="row vuoto">Nessuna categoria. Aggiungine una qui sotto.</div>
          }
        </div>
      </section>

      <section class="section">
        <span class="label">Nuova categoria</span>
        <div class="nuova">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Nome</mat-label>
            <input matInput #n (keydown.enter)="$event.preventDefault(); aggiungi(n)" />
          </mat-form-field>
          <button mat-flat-button type="button" class="btn-ink" (click)="aggiungi(n)">Aggiungi</button>
        </div>
      </section>

      @if (cat.archiviate().length) {
        <section class="section">
          <span class="label">Archiviate</span>
          <p class="hint">Hanno spese registrate, quindi sono conservate ma non compaiono più.</p>
          <div class="list">
            @for (c of cat.archiviate(); track c.id) {
              <div class="row archiviata" [style.--c]="c.colore">
                <i class="dot"></i><span class="nome">{{ c.nome }}</span>
                <button type="button" class="link" (click)="cat.aggiorna(c.id, { archiviata: false })">Ripristina</button>
              </div>
            }
          </div>
        </section>
      }
    </div>`,
  styles: [`
    .gestione{display:flex;flex-direction:column;gap:22px}
    .hint{margin:0;color:var(--muted);font-size:0.8125rem}
    .row{gap:4px}
    .nome{flex:1;min-width:0;border:none;outline:none;background:transparent;font:inherit;color:var(--ink);padding:4px 6px;border-radius:6px}
    .nome:focus{background:var(--field)}
    .ico{background:none;border:none;font:inherit;font-size:1.0625rem;color:var(--muted);width:32px;height:32px;border-radius:8px;cursor:pointer;flex:none}
    .ico:hover:not(:disabled){background:var(--bg);color:var(--ink)}
    .ico:disabled{opacity:.25;cursor:default}
    .star.on{color:var(--c)}
    .del{display:grid;place-items:center;padding:0}
    .del svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .del:hover:not(:disabled){color:var(--neg)}
    .swatch{width:18px;height:18px;border-radius:50%;background:var(--c);border:none;cursor:pointer;flex:none;margin:0 4px}
    .swatch.big{width:28px;height:28px;margin:0;box-shadow:0 0 0 2px var(--card),0 0 0 3px transparent;transition:box-shadow .15s}
    .swatch.big.on{box-shadow:0 0 0 2px var(--card),0 0 0 3.5px var(--ink)}
    .palette{display:flex;flex-wrap:wrap;gap:12px;padding:14px 4px;border-bottom:1px solid var(--line)}
    .nuova{display:flex;gap:10px;align-items:center}
    .nuova mat-form-field{flex:1}
    .archiviata{color:var(--muted)}
    .archiviata .dot{opacity:.5}
    .link{background:none;border:none;color:var(--ink);font:inherit;font-size:0.8125rem;cursor:pointer;border-bottom:1px solid var(--line);padding:0}
    .vuoto{color:var(--muted)}

    /* ---------- Riordino ---------- */
    .voce{border-bottom:1px solid var(--line);background:var(--card)}
    .voce:last-child{border-bottom:none}
    .voce .row{border-bottom:none}
    .voce .palette{border-bottom:none;border-top:1px solid var(--line)}
    .maniglia{display:grid;place-items:center;flex:none;width:24px;height:32px;margin-left:-6px;font-size:1rem;color:var(--muted);
              cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
    .maniglia:active{cursor:grabbing;color:var(--ink)}
    .voce.cdk-drag-preview{border:none;border-radius:12px;padding:0 16px;box-shadow:0 12px 28px -6px var(--ombra),0 0 0 1px var(--line)}
    .voce.cdk-drag-preview .palette{display:none}
    .voce.cdk-drag-placeholder{opacity:.25}
    .cdk-drop-list-dragging .voce:not(.cdk-drag-placeholder),.voce.cdk-drag-animating{transition:transform .25s cubic-bezier(0,0,.2,1)}
  `],
})
export class CategorieComponent {
  cat = inject(CategorieService);
  private snack = inject(MatSnackBar);
  palette = PALETTE;
  aperta = signal<string | null>(null);

  /** Ordine mostrato: segue il database, ma al rilascio si aggiorna subito per evitare che la riga torni indietro per un attimo. */
  ordinate = linkedSignal(() => this.cat.attive());

  sposta(ev: CdkDragDrop<unknown>) {
    if (ev.previousIndex === ev.currentIndex) return;
    const lista = [...this.ordinate()];
    moveItemInArray(lista, ev.previousIndex, ev.currentIndex);
    this.ordinate.set(lista);
    this.cat.riordina(lista.map(c => c.id));
  }

  async aggiungi(input: HTMLInputElement) {
    const nome = input.value.trim();
    if (!nome) return;
    if (this.esiste(nome)) { this.snack.open('Esiste già una categoria con questo nome', undefined, { duration: 2000 }); return; }
    await this.cat.aggiungi(nome);
    input.value = '';
  }

  rinomina(c: Categoria, ev: Event) {
    const input = ev.target as HTMLInputElement;
    const nome = input.value.trim();
    if (!nome || this.esiste(nome, c.id)) { input.value = c.nome; return; }
    this.cat.aggiorna(c.id, { nome });
  }

  async elimina(c: Categoria) {
    if (!confirm(`Eliminare la categoria "${c.nome}"?`)) return;
    const esito = await this.cat.elimina(c.id);
    if (esito === 'archiviata') {
      this.snack.open('Ha spese registrate: è stata archiviata', undefined, { duration: 2500 });
    }
  }

  private esiste(nome: string, tranneId?: string) {
    const n = nome.toLocaleLowerCase('it');
    return this.cat.tutte().some(c => c.id !== tranneId && c.nome.toLocaleLowerCase('it') === n);
  }
}
