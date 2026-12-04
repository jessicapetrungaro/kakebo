import { Component, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CategorieService } from './categorie.service';
import { Categoria, PALETTE } from './models';

@Component({
  selector: 'app-categorie',
  standalone: true,
  imports: [MatFormFieldModule, MatInputModule, MatButtonModule, MatSnackBarModule],
  template: `
    <div class="gestione">
      <section class="section">
        <p class="hint">Tocca ★ per metterla tra le scorciatoie. L'ordine si cambia trascinando le categorie nella Home.</p>
        <div class="list">
          @for (c of cat.attive(); track c.id) {
            <div class="row" [style.--c]="c.colore">
              <button type="button" class="ico star" [class.on]="c.scorciatoia" [attr.aria-label]="c.scorciatoia ? 'Togli dalle scorciatoie' : 'Aggiungi alle scorciatoie'"
                      (click)="cat.aggiorna(c.id, { scorciatoia: !c.scorciatoia })">{{ c.scorciatoia ? '★' : '☆' }}</button>
              <button type="button" class="swatch" aria-label="Cambia colore" (click)="aperta.set(aperta() === c.id ? null : c.id)"></button>
              <input class="nome" [value]="c.nome" (change)="rinomina(c, $event)" aria-label="Nome categoria"
                     (keydown.enter)="$event.preventDefault(); $any($event.target).blur()" />
              <button type="button" class="ico del" aria-label="Elimina" (click)="elimina(c)">×</button>
            </div>
            @if (aperta() === c.id) {
              <div class="palette">
                @for (p of palette; track p) {
                  <button type="button" class="swatch big" [style.--c]="p" [class.on]="p === c.colore"
                          [attr.aria-label]="'Colore ' + p" (click)="cat.aggiorna(c.id, { colore: p }); aperta.set(null)"></button>
                }
              </div>
            }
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
    .hint{margin:0;color:var(--muted);font-size:13px}
    .row{gap:4px}
    .nome{flex:1;min-width:0;border:none;outline:none;background:transparent;font:inherit;color:var(--ink);padding:4px 6px;border-radius:6px}
    .nome:focus{background:var(--field)}
    .ico{background:none;border:none;font:inherit;font-size:17px;color:var(--muted);width:32px;height:32px;border-radius:8px;cursor:pointer;flex:none}
    .ico:hover:not(:disabled){background:var(--bg);color:var(--ink)}
    .ico:disabled{opacity:.25;cursor:default}
    .star.on{color:var(--c)}
    .del:hover:not(:disabled){color:var(--neg)}
    .swatch{width:18px;height:18px;border-radius:50%;background:var(--c);border:none;cursor:pointer;flex:none;margin:0 4px}
    .swatch.big{width:28px;height:28px;margin:0;box-shadow:0 0 0 2px var(--card),0 0 0 3px transparent;transition:box-shadow .15s}
    .swatch.big.on{box-shadow:0 0 0 2px var(--card),0 0 0 3.5px var(--ink)}
    .palette{display:flex;flex-wrap:wrap;gap:12px;padding:14px 4px;border-bottom:1px solid var(--line)}
    .nuova{display:flex;gap:10px;align-items:center}
    .nuova mat-form-field{flex:1}
    .archiviata{color:var(--muted)}
    .archiviata .dot{opacity:.5}
    .link{background:none;border:none;color:var(--ink);font:inherit;font-size:13px;cursor:pointer;border-bottom:1px solid var(--line);padding:0}
    .vuoto{color:var(--muted)}
  `],
})
export class CategorieComponent {
  cat = inject(CategorieService);
  private snack = inject(MatSnackBar);
  palette = PALETTE;
  aperta = signal<string | null>(null);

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
