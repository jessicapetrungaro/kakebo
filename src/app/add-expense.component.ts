import { Component, computed, effect, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { db } from './db';
import { dataBreve } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService } from './periodo.service';
import { CategorieComponent } from './categorie.component';

@Component({
  selector: 'app-add-expense',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatSnackBarModule, CategorieComponent],
  template: `
    <form [formGroup]="form" (ngSubmit)="salva()" class="page">
      <label class="importo">
        <span class="label">Importo</span>
        <span class="campo"><span class="eur">€</span>
          <input type="number" inputmode="decimal" step="0.01" placeholder="0,00" formControlName="importo" class="num" />
        </span>
      </label>

      <div class="section">
        <div class="testa">
          <span class="label">Categoria</span>
          <button type="button" class="link" (click)="gestione.set(!gestione())">{{ gestione() ? 'Fine' : 'Gestisci' }}</button>
        </div>

        @if (gestione()) {
          <app-categorie />
        } @else {
        @if (cat.scorciatoie().length) {
          <div class="cat">
            @for (c of cat.scorciatoie(); track c.id) {
              <button type="button" class="chip" [class.on]="scelta() === c.id" [style.--c]="c.colore"
                      (click)="scegli(c.id)"><i class="dot"></i>{{ c.nome }}</button>
            }
          </div>
        }

        @if (cat.altre().length) {
          @if (cat.scorciatoie().length) {
            <button type="button" class="altre" (click)="mostraAltre.set(!mostraAltre())">
              <span>Altre categorie
                @if (!mostraAltre() && sceltaTraAltre()) { · <b>{{ cat.get(scelta())?.nome }}</b> }
              </span>
              <span class="freccia" [class.su]="mostraAltre()">⌄</span>
            </button>
          }
          @if (mostraAltre() || !cat.scorciatoie().length) {
            <div class="list">
              @for (c of cat.altre(); track c.id) {
                <button type="button" class="row opz" [class.on]="scelta() === c.id" [style.--c]="c.colore" (click)="scegli(c.id)">
                  <span class="n"><i class="dot"></i>{{ c.nome }}</span>
                  @if (scelta() === c.id) { <span class="ok">✓</span> }
                </button>
              }
            </div>
          }
        }
        }
      </div>

      <!-- Durante la gestione delle categorie restano nascosti: si torna con "Fine" -->
      @if (!gestione()) {
        <div class="data">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Data</mat-label>
            <input matInput type="date" formControlName="data" [max]="periodo.oggi()" />
          </mat-form-field>
          @if (form.value.data !== periodo.oggi()) {
            <button type="button" class="link" (click)="form.controls.data.setValue(periodo.oggi())">Oggi</button>
          }
        </div>

        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Nota (facoltativa)</mat-label>
          <input matInput formControlName="nota" />
        </mat-form-field>

        <button mat-flat-button type="submit" class="btn-ink" [disabled]="form.invalid">Aggiungi spesa</button>
      }
    </form>`,
  styles: [`
    .importo{display:flex;flex-direction:column;gap:6px;padding:12px 0 18px;border-bottom:1px solid var(--line)}
    .campo{display:flex;align-items:baseline;gap:8px}
    .eur{font-size:28px;font-weight:300;color:var(--muted)}
    .campo input{flex:1;min-width:0;border:none;outline:none;background:transparent;font:inherit;font-size:44px;font-weight:300;letter-spacing:-.02em;color:var(--ink);padding:0}
    .campo input::placeholder{color:#d0d0d0}
    .testa{display:flex;justify-content:space-between;align-items:baseline}
    .link{background:none;border:none;padding:0;color:var(--muted);font:inherit;font-size:12px;cursor:pointer;border-bottom:1px solid var(--line)}
    .data{display:flex;align-items:center;gap:14px}
    .data mat-form-field{flex:1}
    .cat{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .chip{display:flex;align-items:center;padding:13px 14px;background:var(--card);border:1px solid var(--line);border-radius:12px;
          font:inherit;font-size:14px;color:var(--ink);cursor:pointer;text-align:left;transition:background .2s,border-color .2s;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .chip.on,.opz.on{background:color-mix(in srgb,var(--c) 10%,#fff);border-color:var(--c);font-weight:500}
    .altre{display:flex;justify-content:space-between;align-items:center;background:none;border:none;padding:6px 2px;font:inherit;font-size:14px;color:var(--muted);cursor:pointer}
    .altre b{color:var(--ink);font-weight:500}
    .freccia{transition:transform .2s;font-size:18px;line-height:1}
    .freccia.su{transform:rotate(180deg)}
    .opz{width:100%;background:none;border-left:none;border-right:none;border-top:none;font:inherit;color:var(--ink);cursor:pointer;text-align:left}
    .opz.on{background:none}
    .n{display:flex;align-items:center}
    .ok{color:var(--c);font-weight:600}
  `],
})
export class AddExpenseComponent {
  private fb = inject(FormBuilder);
  private snack = inject(MatSnackBar);
  cat = inject(CategorieService);
  periodo = inject(PeriodoService);
  gestione = signal(false);
  mostraAltre = signal(false);

  /** Niente date future: ISO AAAA-MM-GG si confronta come stringa. */
  private nonFutura = (c: AbstractControl) => c.value && c.value > this.periodo.oggi() ? { futura: true } : null;

  form = this.fb.nonNullable.group({
    importo: [null as number | null, [Validators.required, Validators.min(0.01)]],
    categoria: ['', Validators.required],
    data: [this.periodo.oggi(), [Validators.required, this.nonFutura]],
    nota: [''],
  });
  scelta = toSignal(this.form.controls.categoria.valueChanges, { initialValue: '' });
  sceltaTraAltre = computed(() => this.cat.altre().some(c => c.id === this.scelta()));

  constructor() {
    // Seleziona la prima scorciatoia, e riseleziona se la categoria scelta sparisce
    effect(() => {
      const attive = this.cat.attive();
      if (!attive.some(c => c.id === this.scelta())) {
        this.form.controls.categoria.setValue((this.cat.scorciatoie()[0] ?? attive[0])?.id ?? '');
      }
    });

    // Se cambia il giorno e il campo era su "oggi", passa al nuovo oggi
    let ieri = this.periodo.oggi();
    effect(() => {
      const nuovo = this.periodo.oggi();
      if (this.form.controls.data.value === ieri) this.form.controls.data.setValue(nuovo);
      ieri = nuovo;
    });
  }

  scegli(id: string) { this.form.controls.categoria.setValue(id); }

  async salva() {
    const v = this.form.getRawValue();
    await db.spese.add({ data: v.data, importo: Number(v.importo), categoria: v.categoria, nota: v.nota || undefined });
    const passata = v.data !== this.periodo.oggi();
    // Torna sempre a oggi: evita di registrare per sbaglio altre spese nel giorno sbagliato
    this.form.patchValue({ importo: null, nota: '', data: this.periodo.oggi() });
    this.snack.open(passata ? `Spesa aggiunta al ${dataBreve(v.data)}` : 'Spesa aggiunta', undefined, { duration: 2000 });
  }
}
