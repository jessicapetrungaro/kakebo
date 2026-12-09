import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { categorie, saldi, spese } from './dati';
import { eliminaComune } from './coppia';
import { Saldo, Spesa, dataBreve, nomeMese } from './models';
import { nomePartner } from './utente';

/** Cosa passa il Mese al dialog: la rata toccata e quelle che la seguono (lei compresa). */
export interface DatiEliminaRata {
  sola?: false; n: number; di: number; importo: number; mese: string;
  quante: number; totale: number; ultimoMese: string;
}
/** Una voce sola (non a rate, o l'ultima rata): basta la conferma. cosa: "la spesa", "il rimborso"… */
export interface DatiEliminaSola {
  sola: true; cosa: string; titolo: string; importo: number; data: string; conChi?: string;
}
/** 'una' = solo la rata toccata (o la voce sola), 'successive' = lei e le seguenti; undefined = annullato. */
export type SceltaEliminaRata = 'una' | 'successive';

/**
 * Chiede conferma prima di eliminare. Su una rata chiede se togliere solo quella o anche le successive
 * (le rate dei mesi prima restano).
 */
@Component({
  selector: 'app-elimina-rata',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    @if (d.sola) {
    <h2>Eliminare {{ d.cosa }}?</h2>
    <div class="voce">
      <span class="t"><b>{{ d.titolo }}</b><small>{{ d.data }}</small></span>
      <b class="num">€ {{ d.importo | number: '1.2-2' }}</b>
    </div>
    @if (d.conChi) { <p>È in comune: sparisce anche per {{ d.conChi }}.</p> }
    <div class="scelte">
      <button type="button" class="scelta rossa centro" (click)="chiudi('una')"><b>Elimina</b></button>
    </div>
    } @else {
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
    }
    <button type="button" class="annulla" (click)="chiudi()">Annulla</button>`,
  styles: [`
    :host{display:flex;flex-direction:column;gap:12px;padding:22px 18px 14px;color:var(--ink);background:var(--card)}
    h2{margin:0;font-size:1.125rem;font-weight:650;letter-spacing:-.01em}
    p{margin:0;font-size:0.8438rem;color:var(--muted);line-height:1.4}
    .scelte{display:flex;flex-direction:column;gap:8px;margin-top:4px}
    .scelta{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;padding:12px 14px;border:none;border-radius:16px;
            background:var(--field);box-shadow:inset 0 0 0 1px var(--line);font:inherit;color:var(--ink);text-align:left;cursor:pointer;
            transition:transform .12s}
    .scelta:active{transform:scale(.98)}
    .scelta b{font-weight:600}
    .scelta small{font-size:0.75rem;color:var(--muted);text-transform:none}
    .rossa{color:var(--neg);background:color-mix(in srgb,var(--neg) 9%,var(--card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--neg) 25%,var(--line))}
    .centro{align-items:center}
    .voce{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:16px;background:var(--field)}
    .voce .t{display:flex;flex-direction:column;gap:2px;min-width:0}
    .voce .t b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .voce small{font-size:0.75rem;color:var(--muted)}
    .voce .num{flex:none;font-weight:650}
    .annulla{align-self:center;border:none;background:none;padding:10px 16px;font:inherit;font-size:0.875rem;font-weight:600;color:var(--muted);cursor:pointer}
    @media (prefers-reduced-motion:reduce){.scelta{transition:none}}
  `],
})
export class EliminaRataComponent {
  d = inject<DatiEliminaRata | DatiEliminaSola>(MAT_DIALOG_DATA);
  private ref = inject<MatDialogRef<EliminaRataComponent, SceltaEliminaRata>>(MatDialogRef);

  chiudi(scelta?: SceltaEliminaRata) { this.ref.close(scelta); }
}

/**
 * Elimina una spesa o un rimborso/acquisto, dopo la conferma. Se è una rata e ne seguono altre, chiede prima se togliere solo questa
 * o anche le successive (le rate dei mesi prima restano). Passa sempre da eliminaComune: le voci in comune spariscono
 * anche dal telefono dell'altra persona, quelle personali solo da qui.
 * Restituisce quante voci ha eliminato e la funzione per rimetterle; null se si è annullato.
 */
export async function eliminaConRate(dialog: MatDialog, v: Spesa | Saldo, tabella: 'spese' | 'saldi'):
    Promise<{ quante: number; annulla: () => void } | null> {
  let voci: (Spesa | Saldo)[] = [v];
  let chiesto = false; // già scelto nel dialog delle rate: niente seconda conferma
  if (v.rata) {
    const { gruppo, n } = v.rata;
    const stesse = (x: Spesa | Saldo) => x.rata?.gruppo === gruppo && x.rata.n >= n;
    const successive = (tabella === 'spese' ? spese().filter(stesse) : saldi().filter(stesse))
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
      chiesto = true;
      if (scelta === 'successive') voci = successive;
    }
  }
  if (!chiesto) {
    const r = tabella === 'saldi' ? v as Saldo : null;
    const dati: DatiEliminaSola = {
      sola: true, importo: v.importo, data: dataBreve(v.data),
      cosa: !r ? 'la spesa' : r.tipo === 'acquisto' ? "l'acquisto" : 'il rimborso',
      titolo: (v.nota || (!r ? categorie().find(c => c.id === (v as Spesa).categoria)?.nome ?? 'Spesa'
        : r.tipo === 'acquisto' ? 'Acquisto' : 'Rimborso')) + (v.rata ? ` · rata ${v.rata.n}/${v.rata.di}` : ''),
      ...(v.cloud && nomePartner() ? { conChi: nomePartner() } : {}),
    };
    const ok = await firstValueFrom(dialog.open<EliminaRataComponent, DatiEliminaSola, SceltaEliminaRata>(
      EliminaRataComponent, { data: dati, width: 'min(380px, calc(100vw - 32px))', autoFocus: false }).afterClosed());
    if (!ok) return null;
  }
  const annulla: (() => void)[] = [];
  for (const x of voci) annulla.push(await eliminaComune(x, tabella));
  return { quante: voci.length, annulla: () => annulla.forEach(f => f()) };
}
