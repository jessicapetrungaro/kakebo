import { Component, signal } from '@angular/core';
import { modalita } from './utente';

/** In Insieme e Mese: lo Storico mostra le spese in comune invece di quello personale (lo legge app.ts). */
export const storicoInsieme = signal(false);

/**
 * Switch Personale/Insieme dello Storico, piccolo, nella prima card delle due pagine dello Storico.
 * Si vede solo in Insieme e Mese: nelle altre modalità c'è un solo Storico.
 */
@Component({
  selector: 'app-scelta-storico',
  standalone: true,
  template: `
    @if (modalita() === 'completa') {
      <div class="scelta" role="group" aria-label="Quale storico">
        <span class="cursore" [class.destra]="insieme()" aria-hidden="true"></span>
        <button type="button" [class.on]="!insieme()" [attr.aria-pressed]="!insieme()" (click)="insieme.set(false)">Personale</button>
        <button type="button" [class.on]="insieme()" [attr.aria-pressed]="insieme()" (click)="insieme.set(true)">Insieme</button>
      </div>
    }`,
  styles: [`
    :host{flex:none}
    .scelta{position:relative;display:grid;grid-template-columns:1fr 1fr;padding:3px;border-radius:999px;
            background:color-mix(in srgb,var(--card) 70%,transparent);box-shadow:inset 0 0 0 1px var(--line)}
    .cursore{position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:999px;background:var(--accento);
             box-shadow:0 4px 10px -6px color-mix(in srgb,var(--accento) 60%,transparent);transition:transform .35s cubic-bezier(.34,1.3,.5,1)}
    .cursore.destra{transform:translateX(100%)}
    button{position:relative;z-index:1;padding:5px 11px;border:none;background:none;font:inherit;font-size:0.75rem;font-weight:600;
           color:var(--muted);cursor:pointer;transition:color .3s;-webkit-tap-highlight-color:transparent}
    button.on{color:var(--su-accento)}
    @media (prefers-reduced-motion:reduce){.cursore{transition:none}}
  `],
})
export class SceltaStoricoComponent {
  modalita = modalita;
  insieme = storicoInsieme;
}
