import { Component, output } from '@angular/core';
import { MarchioComponent } from './marchio.component';
import { Modalita } from './utente';

/** Scelta di come usare Quadra, una volta sola dopo l'accesso (poi si cambia in Impostazioni). */
@Component({
  selector: 'app-modalita',
  standalone: true,
  imports: [MarchioComponent],
  template: `
    <div class="scelta">
      <app-marchio class="logo" aria-hidden="true" />
      <h1>Come vuoi usare Quadra?</h1>
      @for (o of opzioni; track o.v) {
        <button type="button" (click)="scelta.emit(o.v)">
          <b>{{ o.titolo }}</b>
          <span>{{ o.testo }}</span>
        </button>
      }
      <small>Puoi cambiarla quando vuoi in Impostazioni.</small>
    </div>`,
  styles: [`
    :host{display:block}
    .scelta{min-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));box-sizing:border-box;
            display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:12px;
            padding:32px 22px;text-align:center;max-width:440px;margin:0 auto}
    .logo{width:64px;height:64px;align-self:center}
    h1{margin:0 0 6px;font-size:24px;font-weight:700}
    button{display:flex;flex-direction:column;gap:4px;padding:16px 18px;text-align:left;font:inherit;color:var(--ink);cursor:pointer;
           background:var(--card);border:1px solid var(--line);border-radius:18px;box-shadow:0 4px 14px -10px var(--ombra);
           transition:transform .15s,border-color .2s;-webkit-tap-highlight-color:transparent}
    button:hover{border-color:var(--accento)}
    button:active{transform:scale(.98)}
    b{font-size:17px}
    span{color:var(--muted);font-size:14px;line-height:1.45}
    small{margin-top:4px;color:var(--muted);font-size:12.5px}
    @media (prefers-reduced-motion:reduce){button{transition:none}button:active{transform:none}}
  `],
})
export class ModalitaComponent {
  scelta = output<Modalita>();

  readonly opzioni: { v: Modalita; titolo: string; testo: string }[] = [
    { v: 'insieme', titolo: 'Solo Insieme', testo: 'Le spese in comune con il partner e il saldo tra voi. Niente budget del mese.' },
    { v: 'mese', titolo: 'Solo Mese',
      testo: 'Il tuo budget del mese: entrate, spese fisse e quanto puoi spendere ogni giorno. Niente spese in comune.' },
    { v: 'completa', titolo: 'Insieme e Mese',
      testo: 'Tutte e due: le spese in comune e anche le tue entrate, le spese fisse e quanto puoi spendere ogni giorno.' },
  ];
}
