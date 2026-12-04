import { Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { db } from './db';
import { Mese, Spesa, oggi, righeCategorie } from './models';
import { CategorieService } from './categorie.service';

@Component({
  selector: 'app-summary',
  standalone: true,
  imports: [DecimalPipe, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <div class="page">
      <section class="testa">
        <span class="label">{{ nomeMese }}</span>
        <span class="big num" [class.neg]="residuo() < 0">€ {{ residuo() | number: '1.2-2' }}</span>
        <span class="sub">ancora disponibili su € {{ budget() | number: '1.2-2' }} di budget</span>
        <div class="track"><div [style.width.%]="usato()" [style.--c]="residuo() < 0 ? 'var(--neg)' : 'var(--ink)'"></div></div>
      </section>

      <section class="section">
        <span class="label">Per categoria</span>
        <div class="list">
          @for (r of righe(); track r.c.id) {
            <div class="row cat" [style.--c]="r.c.colore">
              <div class="top">
                <span class="nomecat"><i class="dot"></i>{{ r.c.nome }}</span>
                <span class="num">€ {{ r.tot | number: '1.2-2' }}</span>
              </div>
              <div class="track"><div [style.width.%]="perc(r.tot)"></div></div>
            </div>
          }
          <div class="row"><b>Totale speso</b><b class="num">€ {{ totale() | number: '1.2-2' }}</b></div>
        </div>
      </section>

      <section class="section">
        <span class="label">Impostazioni del mese</span>
        @for (f of campi; track f.k) {
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ f.label }} (€)</mat-label>
            <input matInput type="number" inputmode="decimal" [value]="mese()[f.k]" (change)="imposta(f.k, $event)" />
          </mat-form-field>
        }
      </section>

      <button mat-stroked-button class="bk" (click)="esporta()">Esporta backup</button>
    </div>`,
  styles: [`
    .testa{display:flex;flex-direction:column;gap:8px;padding-bottom:4px}
    .testa .label{text-transform:capitalize;letter-spacing:.04em;font-size:13px}
    .big{font-size:40px;font-weight:300;letter-spacing:-.02em}
    .sub{color:var(--muted);font-size:13px}
    .testa .track{margin-top:6px}
    .neg{color:var(--neg)}
    .cat{flex-direction:column;align-items:stretch;gap:9px}
    .cat .top{display:flex;justify-content:space-between}
    .nomecat{display:flex;align-items:center}
    .row b{font-weight:600}
    .section mat-form-field{width:100%}
    .bk{--mat-button-outlined-label-text-color:var(--ink);--mat-button-outlined-outline-color:var(--line);--mat-button-outlined-container-shape:12px;height:46px}
  `],
})
export class SummaryComponent {
  chiave = oggi().slice(0, 7);
  campi = [
    { k: 'entrate', label: 'Entrate' },
    { k: 'speseFisse', label: 'Spese fisse' },
    { k: 'risparmio', label: 'Obiettivo di risparmio' },
  ] as const;

  private vuoto: Mese = { chiave: this.chiave, entrate: 0, speseFisse: 0, risparmio: 0 };
  spese = toSignal(
    from(liveQuery(() => db.spese.where('data').between(this.chiave + '-01', this.chiave + '-31', true, true).toArray())),
    { initialValue: [] as Spesa[] });
  mese = toSignal(
    from(liveQuery(async () => (await db.mesi.get(this.chiave)) ?? this.vuoto)),
    { initialValue: this.vuoto });

  totale = computed(() => this.spese().reduce((s, x) => s + x.importo, 0));
  budget = computed(() => this.mese().entrate - this.mese().speseFisse - this.mese().risparmio);
  residuo = computed(() => this.budget() - this.totale());
  private cat = inject(CategorieService);
  righe = computed(() => righeCategorie(this.cat.tutte(), this.spese()));
  perc = (tot: number) => this.totale() > 0 ? (tot / this.totale()) * 100 : 0;
  nomeMese = new Date().toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  usato = computed(() => this.budget() > 0 ? Math.min(100, (this.totale() / this.budget()) * 100) : 0);

  async imposta(campo: 'entrate' | 'speseFisse' | 'risparmio', ev: Event) {
    const n = Number((ev.target as HTMLInputElement).value) || 0;
    await db.mesi.put({ ...this.mese(), [campo]: n });
  }

  async esporta() {
    const dati = { spese: await db.spese.toArray(), mesi: await db.mesi.toArray(), categorie: await db.categorie.toArray() };
    const file = new File([JSON.stringify(dati, null, 2)], 'kakebo-backup.json', { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  }
}
