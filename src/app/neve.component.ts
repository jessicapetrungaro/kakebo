import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { PeriodoService } from './periodo.service';
import { faseFeste } from './feste';

/**
 * Decoro delle feste nella prima card delle pagine: neve leggera a Natale (8–30 dicembre), bollicine di champagne a
 * Capodanno (31 dicembre – 6 gennaio). Pochi elementi lenti, ognuno col suo ritmo, già a metà strada all'apertura
 * (niente animazione di entrata, che su iPhone Safari dava problemi).
 * Va messa subito dopo `.aurora`, in una card con `overflow:hidden` e `isolation:isolate` come `.hero`/`.eroe`.
 * Ogni elemento è una striscia alta quanto la card, col punto in fondo: spostandola fra -100% e 0 il punto
 * attraversa tutta la card, qualunque sia la sua altezza. Solo transform, così il telefono non fatica.
 */
@Component({
  selector: 'app-neve',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    @if (fase() === 'natale') {
      @for (f of fiocchi; track $index) {
        <i class="fiocco" [style.left.%]="f.x" [style.width.px]="f.d" [style.opacity]="f.o" [style.--onda]="f.onda + 'px'"
           [style.animation-duration.s]="f.durata" [style.animation-delay.s]="-f.inizio"></i>
      }
    } @else if (fase() === 'capodanno') {
      @for (b of bollicine; track $index) {
        <i class="bolla" [class.argento]="$index % 2" [style.left.%]="b.x" [style.width.px]="b.d" [style.--onda]="b.onda + 'px'"
           [style.animation-duration.s]="b.durata" [style.animation-delay.s]="-b.inizio"></i>
      }
    }`,
  styles: [`
    :host{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden}
    i{position:absolute;height:100%;will-change:transform}
    i::after{content:'';position:absolute;left:0;bottom:0;width:100%;aspect-ratio:1;border-radius:50%;box-sizing:border-box}

    /* Neve: fiocchi bianchi che scendono, con un'ombra tenue che li fa vedere anche sul fondo chiaro */
    .fiocco{top:0;transform:translate3d(0,-100%,0);animation:neve linear infinite}
    .fiocco::after{background:#fff;box-shadow:0 0 3px light-dark(rgba(120,80,60,.45),rgba(255,255,255,.5))}
    @keyframes neve{
      from{transform:translate3d(0,-100%,0)}
      50%{transform:translate3d(var(--onda),-50%,0)}
      to{transform:translate3d(0,8px,0)}
    }

    /* Bollicine: oro e argento, trasparenti con un puntino di luce; salgono e svaniscono prima della cima */
    .bolla{bottom:0;--c:var(--oro);opacity:0;animation:sale ease-in infinite}
    .bolla.argento{--c:var(--argento,#9aa4b8)}
    .bolla::after{border:1px solid var(--c);
                  background:radial-gradient(circle at 32% 30%,rgba(255,255,255,.95) 0 22%,color-mix(in srgb,var(--c) 22%,transparent) 34%)}
    @keyframes sale{
      0%{transform:translate3d(0,8px,0);opacity:0}
      12%{opacity:1}
      55%{transform:translate3d(var(--onda),-52%,0)}
      75%{opacity:.85}
      100%{transform:translate3d(0,-92%,0);opacity:0}
    }
    @media (prefers-reduced-motion: reduce){:host{display:none}}
  `],
})
export class NeveComponent {
  private periodo = inject(PeriodoService);
  protected readonly fase = computed(() => faseFeste(this.periodo.oggiFeste()));
  /**
   * Fiocchi: posizione orizzontale (%), grandezza (px), opacità, ondeggiamento (px), durata della caduta (s)
   * e punto della caduta da cui partono (s), così all'apertura stanno già scendendo a varie altezze.
   */
  protected readonly fiocchi = [
    [4, 3, .9, 10, 11, 2], [12, 2, .7, -8, 14, 9], [21, 4, .85, 12, 12, 5], [29, 2.5, .6, -10, 15, 12],
    [37, 3, .8, 8, 13, 1], [45, 2, .65, -12, 16, 7], [53, 3.5, .9, 10, 11.5, 10], [61, 2.5, .7, -8, 14.5, 3],
    [69, 3, .8, 12, 12.5, 8], [77, 2, .6, -10, 15.5, 13], [85, 4, .85, 8, 13.5, 4], [93, 2.5, .7, -12, 12, 11],
  ].map(([x, d, o, onda, durata, inizio]) => ({ x, d, o, onda, durata, inizio }));
  /** Bollicine: posizione orizzontale (%), grandezza (px), ondeggiamento (px), durata della salita (s), punto di partenza (s). */
  protected readonly bollicine = [
    [6, 5, 6, 7, 1], [15, 3, -5, 8.5, 5], [24, 6, 7, 9, 3], [34, 4, -6, 7.5, 6.5], [44, 3, 5, 8, 2],
    [54, 5, -7, 9.5, 7], [63, 4, 6, 7, 4.5], [72, 6, -5, 8.8, .5], [81, 3, 5, 7.8, 3.8], [91, 5, -6, 8.2, 6],
  ].map(([x, d, onda, durata, inizio]) => ({ x, d, onda, durata, inizio }));
}
