import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_SNACK_BAR_DATA, MatSnackBarAction, MatSnackBarActions, MatSnackBarLabel } from '@angular/material/snack-bar';
import { vociDelMenu } from './menu';

/** Cosa mostra l'avviso: titolo in grassetto, una riga di dettaglio e il bottone (es. "Vedi"). */
export interface DatiAvviso { titolo: string; testo: string; azione?: string; }

// L'icona di Insieme del menu, così l'avviso si riconosce al volo
const ICONA_INSIEME = vociDelMenu('completa').find(v => v.id === 'insieme')!.icona;

/**
 * Snackbar a due righe con l'icona di Insieme, per le novità aggiunte dall'altra persona (vedi app.ts).
 * Si apre con snack.openFromComponent(AvvisoComponent, { data }). Sfondo, bordo e bottone vengono da
 * .quadra-snack in styles.scss, come per tutti gli altri snackbar.
 */
@Component({
  selector: 'app-avviso',
  imports: [MatButton, MatSnackBarLabel, MatSnackBarActions, MatSnackBarAction],
  template: `
    <div matSnackBarLabel class="riga">
      <span class="icona" aria-hidden="true"><svg viewBox="0 0 24 24"><path [attr.d]="icona" /></svg></span>
      <span class="testi">
        <b>{{ data.titolo }}</b>
        @if (data.testo) { <small>{{ data.testo }}</small> }
      </span>
    </div>
    @if (data.azione) {
      <div matSnackBarActions><button matButton matSnackBarAction>{{ data.azione }}</button></div>
    }`,
  styles: [`
    :host{display:flex;align-items:center}
    .riga{display:flex;align-items:center;gap:12px}
    .icona{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;
           background:color-mix(in srgb,var(--accento) 14%,transparent);color:var(--accento)}
    svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .testi{display:flex;flex-direction:column;gap:1px;min-width:0}
    b{font-weight:700;line-height:1.3}
    /* Il dettaglio può andare a capo (la cifra che conta è in fondo), ma al massimo su due righe */
    small{font-size:.8125rem;line-height:1.35;color:var(--muted);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}
  `],
})
export class AvvisoComponent {
  data = inject<DatiAvviso>(MAT_SNACK_BAR_DATA);
  icona = ICONA_INSIEME;
}
