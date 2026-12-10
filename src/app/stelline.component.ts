import { ChangeDetectionStrategy, Component, effect, signal } from '@angular/core';

/** Spese salvate durante le feste: a ogni aumento partono le stelline (vedi salva in add-expense.component.ts). */
export const stellineSalvataggio = signal(0);

/**
 * Stelline d'oro che partono a ventaglio dal bottone "Aggiungi spesa" di Home e Insieme quando, durante le feste,
 * si salva una spesa e si torna alla pagina. Va messa dentro il bottone, che deve avere position:relative.
 */
@Component({
  selector: 'app-stelline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (attive()) {
      @for (s of stelle; track $index) {
        <svg viewBox="0 0 24 24" [style.width.px]="s.d" [style.height.px]="s.d" [style.--dx]="s.dx + 'px'" [style.--dy]="s.dy + 'px'"
             [style.animation-delay.ms]="s.ritardo" [class.chiara]="$index % 2" aria-hidden="true">
          <path d="M12 0 14 10 24 12 14 14 12 24 10 14 0 12 10 10z" />
        </svg>
      }
    }`,
  styles: [`
    :host{position:absolute;inset:0;pointer-events:none}
    svg{position:absolute;left:50%;top:50%;margin:-6px 0 0 -6px;fill:var(--oro);opacity:0;
        filter:drop-shadow(0 0 3px rgba(255,220,140,.9));animation:scoppio .95s cubic-bezier(.2,.8,.3,1) both}
    svg.chiara{fill:#e9c766}
    @keyframes scoppio{
      0%{opacity:1;transform:scale(.3)}
      60%{opacity:1}
      100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(120deg)}
    }
    @media (prefers-reduced-motion: reduce){:host{display:none}}
  `],
})
export class StellineComponent {
  protected readonly attive = signal(false);
  /** Direzioni a ventaglio verso l'alto (px), grandezza e piccolo sfasamento di partenza. */
  protected readonly stelle = [[-130, -46], [-92, -82], [-48, -104], [0, -112], [48, -100], [94, -80], [134, -42], [-70, -30], [72, -28]]
    .map(([dx, dy], i) => ({ dx, dy, d: i % 3 === 0 ? 14 : 10, ritardo: (i % 4) * 25 }));

  constructor() {
    let ultimo = stellineSalvataggio();
    effect(onCleanup => {
      const n = stellineSalvataggio();
      if (n === ultimo) return;
      ultimo = n;
      this.attive.set(false);
      // Partono appena la pagina è tornata visibile, poi si tolgono
      const parti = setTimeout(() => this.attive.set(true), 250);
      const togli = setTimeout(() => this.attive.set(false), 1500);
      onCleanup(() => { clearTimeout(parti); clearTimeout(togli); });
    });
  }
}
