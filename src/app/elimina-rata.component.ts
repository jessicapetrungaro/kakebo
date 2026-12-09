import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { db } from './db';
import { eliminaComune } from './coppia';
import { Saldo, Spesa, nomeMese } from './models';

/** Cosa passa il Mese al dialog: la rata toccata e quelle che la seguono (lei compresa). */
export interface DatiEliminaRata {
  n: number; di: number; importo: number; mese: string;
  quante: number; totale: number; ultimoMese: string;
}
/** 'una' = solo la rata toccata, 'successive' = lei e le seguenti; undefined = annullato. */
export type SceltaEliminaRata = 'una' | 'successive';

/** Eliminando una rata chiede se togliere solo quella o anche le successive. Le rate dei mesi prima restano. */
@Component({
  selector: 'app-elimina-rata',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <h2>Eliminare la rata {{ d.n }}/{{ d.di }}?</h2>
    <p>Fa parte di un pagamento a rate. Puoi togliere solo questa o anche quelle dei mesi dopo; le rate precedenti restano.</p>
    <div class="scelte">
      <button type="button" class="scelta" (click)="chiudi('una')">
        <b>Solo questa rata</b>
        <small class="num">{{ d.mese }} · € {{ d.importo | number: '1.2-2' }}</small>
      </button>
      <button type="button" class="scelta rossa" (click)="chiudi('successive')">
        <b>Questa e le successive</b>
        <small class="num">{{ d.quante }} rate · € {{ d.totale | number: '1.2-2' }}, da {{ d.mese }} a {{ d.ultimoMese }}</small>
      </button>
    </div>
    <button type="button" class="annulla" (click)="chiudi()">Annulla</button>`,
  styles: [`
    :host{display:flex;flex-direction:column;gap:12px;padding:22px 18px 14px;color:var(--ink);background:var(--card)}
    h2{margin:0;font-size:18px;font-weight:650;letter-spacing:-.01em}
    p{margin:0;font-size:13.5px;color:var(--muted);line-height:1.4}
    .scelte{display:flex;flex-direction:column;gap:8px;margin-top:4px}
    .scelta{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;padding:12px 14px;border:none;border-radius:16px;
            background:var(--field);box-shadow:inset 0 0 0 1px var(--line);font:inherit;color:var(--ink);text-align:left;cursor:pointer;
            transition:transform .12s}
    .scelta:active{transform:scale(.98)}
    .scelta b{font-weight:600}
    .scelta small{font-size:12px;color:var(--muted);text-transform:none}
    .rossa{color:var(--neg);background:color-mix(in srgb,var(--neg) 9%,var(--card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--neg) 25%,var(--line))}
    .annulla{align-self:center;border:none;background:none;padding:10px 16px;font:inherit;font-size:14px;font-weight:600;color:var(--muted);cursor:pointer}
    @media (prefers-reduced-motion:reduce){.scelta{transition:none}}
  `],
})
export class EliminaRataComponent {
  d = inject<DatiEliminaRata>(MAT_DIALOG_DATA);
  private ref = inject<MatDialogRef<EliminaRataComponent, SceltaEliminaRata>>(MatDialogRef);

  chiudi(scelta?: SceltaEliminaRata) { this.ref.close(scelta); }
}

/**
 * Elimina una spesa o un rimborso/acquisto. Se è una rata e ne seguono altre, chiede prima se togliere solo questa
 * o anche le successive (le rate dei mesi prima restano). Passa sempre da eliminaComune: le voci in comune spariscono
 * anche dal telefono dell'altra persona, quelle personali solo da qui.
 * Restituisce quante voci ha eliminato e la funzione per rimetterle; null se si è annullato.
 */
export async function eliminaConRate(dialog: MatDialog, v: Spesa | Saldo, tabella: 'spese' | 'saldi'):
    Promise<{ quante: number; annulla: () => void } | null> {
  let voci: (Spesa | Saldo)[] = [v];
  if (v.rata) {
    const { gruppo, n } = v.rata;
    const stesse = (x: Spesa | Saldo) => x.rata?.gruppo === gruppo && x.rata.n >= n;
    const successive = (tabella === 'spese' ? await db.spese.filter(stesse).toArray() : await db.saldi.filter(stesse).toArray())
      .sort((a, b) => a.rata!.n - b.rata!.n);
    if (successive.length > 1) {
      const dati: DatiEliminaRata = {
        n, di: v.rata.di, importo: v.importo, mese: nomeMese(v.data.slice(0, 7)),
        quante: successive.length, totale: successive.reduce((t, x) => t + x.importo, 0),
        ultimoMese: nomeMese(successive[successive.length - 1].data.slice(0, 7)),
      };
      const scelta = await firstValueFrom(dialog.open<EliminaRataComponent, DatiEliminaRata, SceltaEliminaRata>(
        EliminaRataComponent, { data: dati, width: 'min(380px, calc(100vw - 32px))', autoFocus: false }).afterClosed());
      if (!scelta) return null;
      if (scelta === 'successive') voci = successive;
    }
  }
  const annulla: (() => void)[] = [];
  for (const x of voci) annulla.push(await eliminaComune(x, tabella));
  return { quante: voci.length, annulla: () => annulla.forEach(f => f()) };
}
