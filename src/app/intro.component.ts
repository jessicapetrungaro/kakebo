import { Component, computed, input, output, signal } from '@angular/core';
import { passiIntro } from './intro';
import { ScenaIntroComponent } from './scena-intro.component';
import { Modalita, nomePartner } from './utente';

/**
 * Guida animata, mostrata una volta subito dopo la scelta della modalità: pochi passi con una scenetta ciascuno
 * (vedi intro.ts). Si va avanti con il bottone, con lo swipe o con le frecce della tastiera; «Salta» la chiude.
 */
@Component({
  selector: 'app-intro',
  standalone: true,
  imports: [ScenaIntroComponent],
  host: { '(document:keydown.arrowright)': 'avanti()', '(document:keydown.arrowleft)': 'indietro()' },
  template: `
    <div class="intro" (touchstart)="inizioTocco($event)" (touchend)="fineTocco($event)">
      <button type="button" class="salta" (click)="fine.emit()">Salta</button>

      <!-- Un passo alla volta: cambiando passo la scena si ricrea e l'animazione riparte -->
      @for (p of [passo()]; track p.scena) {
        <div class="passo" [class.indietro]="verso() < 0" aria-live="polite">
          <app-scena-intro [scena]="p.scena" [altro]="altro()" aria-hidden="true" />
          <h1>{{ p.titolo }}</h1>
          <p>{{ p.testo }}</p>
        </div>
      }

      <div class="puntini">
        @for (p of passi(); track p.scena; let i = $index) {
          <button type="button" [class.on]="i === indice()" [attr.aria-current]="i === indice() ? 'step' : null"
                  [attr.aria-label]="'Passo ' + (i + 1) + ' di ' + passi().length" (click)="vaiA(i)"></button>
        }
      </div>

      <div class="azioni">
        @if (indice() > 0) { <button type="button" class="secondario" (click)="indietro()">Indietro</button> }
        <button type="button" class="primario" (click)="avanti()">{{ ultimo() ? 'Inizia' : 'Avanti' }}</button>
      </div>
    </div>`,
  styles: [`
    :host{display:block}
    .intro{position:relative;min-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));box-sizing:border-box;
           display:flex;flex-direction:column;justify-content:center;gap:18px;padding:56px 22px 28px;max-width:440px;margin:0 auto;text-align:center}
    .salta{position:absolute;top:12px;right:14px;padding:8px 12px;border:none;background:none;font:inherit;font-size:0.875rem;
           color:var(--muted);cursor:pointer;-webkit-tap-highlight-color:transparent}
    .passo{display:flex;flex-direction:column;gap:10px;animation:da-destra .4s cubic-bezier(.2,.8,.3,1)}
    .passo.indietro{animation-name:da-sinistra}
    @keyframes da-destra{from{opacity:0;transform:translateX(28px)}}
    @keyframes da-sinistra{from{opacity:0;transform:translateX(-28px)}}
    app-scena-intro{margin-bottom:14px}
    h1{margin:0;font-size:1.375rem;font-weight:700;letter-spacing:-.01em}
    p{margin:0 auto;max-width:320px;color:var(--muted);font-size:0.9375rem;line-height:1.5;min-height:4.5em}
    .puntini{display:flex;justify-content:center;gap:4px}
    .puntini button{width:22px;height:22px;padding:0;border:none;background:none;cursor:pointer;display:grid;place-items:center;
                    -webkit-tap-highlight-color:transparent}
    .puntini button::after{content:'';width:7px;height:7px;border-radius:4px;background:var(--line);transition:width .3s,background .3s}
    .puntini button.on::after{width:20px;background:var(--accento)}
    .azioni{display:flex;gap:10px}
    .azioni button{flex:1;padding:14px;border-radius:999px;font:inherit;font-size:1rem;font-weight:650;cursor:pointer;
                   -webkit-tap-highlight-color:transparent;transition:transform .15s}
    .azioni button:active{transform:scale(.97)}
    .primario{border:none;background:var(--accento);color:var(--su-accento)}
    .secondario{border:1px solid var(--line);background:var(--card);color:var(--ink)}
    @media (prefers-reduced-motion:reduce){.passo{animation:none}.puntini button::after,.azioni button{transition:none}}
  `],
})
export class IntroComponent {
  modalita = input.required<Modalita>();
  /** Guida finita o saltata. */
  fine = output();

  passi = computed(() => passiIntro(this.modalita()));
  indice = signal(0);
  passo = computed(() => this.passi()[this.indice()]);
  ultimo = computed(() => this.indice() === this.passi().length - 1);
  /** +1 avanti, -1 indietro: decide da che lato entra il passo. */
  verso = signal(1);
  /** Il nome del partner se c'è già, altrimenti un nome di esempio. */
  altro = computed(() => nomePartner() || 'Alex');

  avanti() {
    if (this.ultimo()) this.fine.emit();
    else this.vaiA(this.indice() + 1);
  }

  indietro() {
    if (this.indice() > 0) this.vaiA(this.indice() - 1);
  }

  vaiA(i: number) {
    if (i === this.indice()) return;
    this.verso.set(i > this.indice() ? 1 : -1);
    this.indice.set(i);
  }

  // Swipe orizzontale: verso sinistra avanti, verso destra indietro (sull'ultimo passo lo swipe non chiude la guida)
  private tocco: { x: number; y: number } | null = null;
  inizioTocco(e: TouchEvent) { this.tocco = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }
  fineTocco(e: TouchEvent) {
    if (!this.tocco) return;
    const dx = e.changedTouches[0].clientX - this.tocco.x, dy = e.changedTouches[0].clientY - this.tocco.y;
    this.tocco = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0 && !this.ultimo()) this.avanti();
    else if (dx > 0) this.indietro();
  }
}
