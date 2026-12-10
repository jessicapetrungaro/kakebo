import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { PeriodoService } from './periodo.service';
import { periodoDelleFeste } from './feste';

/**
 * Neve leggera delle feste (8 dicembre – 6 gennaio) nella prima card delle pagine: pochi fiocchi lenti, ognuno col suo
 * ritmo, già a metà caduta all'apertura (niente animazione di entrata, che su iPhone Safari dava problemi).
 * Va messa subito dopo `.aurora`, in una card con `overflow:hidden` e `isolation:isolate` come `.hero`/`.eroe`.
 * Ogni fiocco è una striscia alta quanto la card, col punto bianco in fondo: spostandola da -100% a 0 il fiocco
 * attraversa tutta la card, qualunque sia la sua altezza. Solo transform, così il telefono non fatica.
 */
@Component({
  selector: 'app-neve',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    @if (feste()) {
      @for (f of fiocchi; track $index) {
        <i [style.left.%]="f.x" [style.width.px]="f.d" [style.opacity]="f.o" [style.--onda]="f.onda + 'px'"
           [style.animation-duration.s]="f.durata" [style.animation-delay.s]="-f.inizio"></i>
      }
    }`,
  styles: [`
    :host{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden}
    i{position:absolute;top:0;height:100%;transform:translate3d(0,-100%,0);animation:neve linear infinite;will-change:transform}
    i::after{content:'';position:absolute;left:0;bottom:0;width:100%;aspect-ratio:1;border-radius:50%;background:#fff;
             box-shadow:0 0 3px light-dark(rgba(120,80,60,.45),rgba(255,255,255,.5))}
    @keyframes neve{
      from{transform:translate3d(0,-100%,0)}
      50%{transform:translate3d(var(--onda),-50%,0)}
      to{transform:translate3d(0,8px,0)}
    }
    @media (prefers-reduced-motion: reduce){:host{display:none}}
  `],
})
export class NeveComponent {
  private periodo = inject(PeriodoService);
  protected readonly feste = computed(() => periodoDelleFeste(this.periodo.oggi()));
  /**
   * Fiocchi: posizione orizzontale (%), grandezza (px), opacità, ondeggiamento (px), durata della caduta (s)
   * e punto della caduta da cui partono (s), così all'apertura stanno già scendendo a varie altezze.
   */
  protected readonly fiocchi = [
    [4, 3, .9, 10, 11, 2], [12, 2, .7, -8, 14, 9], [21, 4, .85, 12, 12, 5], [29, 2.5, .6, -10, 15, 12],
    [37, 3, .8, 8, 13, 1], [45, 2, .65, -12, 16, 7], [53, 3.5, .9, 10, 11.5, 10], [61, 2.5, .7, -8, 14.5, 3],
    [69, 3, .8, 12, 12.5, 8], [77, 2, .6, -10, 15.5, 13], [85, 4, .85, 8, 13.5, 4], [93, 2.5, .7, -12, 12, 11],
  ].map(([x, d, o, onda, durata, inizio]) => ({ x, d, o, onda, durata, inizio }));
}
