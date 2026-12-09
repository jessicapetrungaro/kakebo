import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

/** Cosa passa Insieme al dialog: il saldo da chiudere (positivo = l'altra persona mi deve) e il suo nome. */
export interface DatiSalda { saldo: number; altro: string; }

/**
 * Conferma del rimborso: di base l'intero saldo, ma si può scrivere una cifra più bassa per saldarne solo una parte.
 * Non si può superare il saldo (ribalterebbe chi deve a chi).
 */
@Component({
  selector: 'app-salda',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <h2>Salda con {{ d.altro }}</h2>
    <p>{{ d.saldo > 0 ? d.altro + ' ti restituisce' : 'Restituisci a ' + d.altro }}: puoi cambiare la cifra per saldarne solo una parte.</p>
    <label class="campo">
      <span class="euro">€</span>
      <input type="number" inputmode="decimal" min="0" [max]="massimo" step="0.01" class="num"
             [value]="importo()" (input)="importo.set(+$any($event.target).value)" (keydown.enter)="conferma()" />
      @if (importo() !== massimo) {
        <button type="button" class="tutto" (click)="importo.set(massimo)">Tutto</button>
      }
    </label>
    <p class="esito num" [class.errore]="troppo()">
      @if (troppo()) { Al massimo € {{ massimo | number: '1.2-2' }} }
      @else if (resta() > 0) { Resteranno € {{ resta() | number: '1.2-2' }} da saldare }
      @else { Il saldo torna a zero }
    </p>
    <div class="azioni">
      <button type="button" class="annulla" (click)="ref.close()">Annulla</button>
      <button type="button" class="salda" [disabled]="!valido()" (click)="conferma()">Salda</button>
    </div>`,
  styles: [`
    :host{display:flex;flex-direction:column;gap:12px;padding:22px 18px 14px;color:var(--ink);background:var(--card)}
    h2{margin:0;font-size:1.125rem;font-weight:650;letter-spacing:-.01em}
    p{margin:0;font-size:0.8438rem;color:var(--muted);line-height:1.4}
    .campo{display:flex;align-items:center;gap:8px;margin-top:4px;padding:10px 14px;border-radius:16px;
           background:var(--field);box-shadow:inset 0 0 0 1px var(--line)}
    .campo:focus-within{box-shadow:inset 0 0 0 1.5px var(--ink)}
    .euro{font-size:1.375rem;font-weight:600;color:var(--muted)}
    input{flex:1;min-width:0;border:none;outline:none;background:none;font:inherit;font-size:1.625rem;font-weight:650;color:var(--ink);padding:0}
    .tutto{flex:none;border:none;border-radius:999px;padding:6px 11px;font:inherit;font-size:0.7813rem;font-weight:600;color:var(--ink);
           background:var(--track);cursor:pointer}
    .esito{font-size:0.7813rem;padding:0 4px}
    .errore{color:var(--neg)}
    .azioni{display:flex;justify-content:flex-end;gap:8px;margin-top:4px}
    .azioni button{border:none;border-radius:999px;padding:10px 16px;font:inherit;font-size:0.875rem;font-weight:600;cursor:pointer}
    .annulla{color:var(--muted);background:none}
    .salda{color:var(--su-accento);background:var(--accento);padding:10px 22px !important}
    .salda:disabled{opacity:.3;cursor:default}
  `],
})
export class SaldaComponent {
  d = inject<DatiSalda>(MAT_DIALOG_DATA);
  ref = inject<MatDialogRef<SaldaComponent, number>>(MatDialogRef);

  massimo = Math.abs(this.d.saldo);
  importo = signal(this.massimo);
  /** In centesimi, per non sbagliare con le virgole. */
  private cent = computed(() => Math.round((this.importo() || 0) * 100));
  troppo = computed(() => this.cent() > Math.round(this.massimo * 100));
  resta = computed(() => (Math.round(this.massimo * 100) - this.cent()) / 100);
  valido = computed(() => this.cent() > 0 && !this.troppo());

  conferma() { if (this.valido()) this.ref.close(this.cent() / 100); }
}

/** Apre il dialog; restituisce la cifra da saldare, o undefined se si è annullato. */
export function chiediSaldo(dialog: MatDialog, dati: DatiSalda): Promise<number | undefined> {
  return firstValueFrom(dialog.open<SaldaComponent, DatiSalda, number>(SaldaComponent,
    { data: dati, width: 'min(380px, calc(100vw - 32px))', autoFocus: false }).afterClosed());
}
