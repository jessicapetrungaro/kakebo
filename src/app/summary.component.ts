import { Component, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { db } from './db';
import { CATEGORIE, Categoria, Mese, Spesa, oggi } from './models';

@Component({
  selector: 'app-summary',
  standalone: true,
  imports: [DecimalPipe, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <div class="box">
      <h2>{{ chiave }}</h2>
      @for (f of campi; track f.k) {
        <mat-form-field appearance="outline">
          <mat-label>{{ f.label }} (€)</mat-label>
          <input matInput type="number" inputmode="decimal" [value]="mese()[f.k]" (change)="imposta(f.k, $event)" />
        </mat-form-field>
      }
      <p><strong>Budget del mese:</strong> € {{ budget() | number: '1.2-2' }}</p>
      @for (c of categorie; track c) {
        <p>{{ c }}: € {{ perCat(c) | number: '1.2-2' }}</p>
      }
      <p><strong>Speso: € {{ totale() | number: '1.2-2' }}</strong></p>
      <p><strong>Residuo: € {{ residuo() | number: '1.2-2' }}</strong></p>
      <button mat-stroked-button (click)="esporta()">Esporta backup</button>
    </div>`,
  styles: [`.box{display:flex;flex-direction:column;gap:4px;padding:16px}`],
})
export class SummaryComponent {
  chiave = oggi().slice(0, 7);
  categorie = CATEGORIE;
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
  perCat = (c: Categoria) => this.spese().filter(x => x.categoria === c).reduce((s, x) => s + x.importo, 0);

  async imposta(campo: 'entrate' | 'speseFisse' | 'risparmio', ev: Event) {
    const n = Number((ev.target as HTMLInputElement).value) || 0;
    await db.mesi.put({ ...this.mese(), [campo]: n });
  }

  async esporta() {
    const dati = { spese: await db.spese.toArray(), mesi: await db.mesi.toArray() };
    const file = new File([JSON.stringify(dati, null, 2)], 'kakebo-backup.json', { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  }
}
