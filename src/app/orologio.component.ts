import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { lancetteOrologio } from './feste';

/** Gradi da cui parte la mia lancetta all'apertura quando si è già in pari, per arrivare sulle 12. */
const PARTENZA = -140;

/*
 * Orologio della card del saldo di Insieme a Capodanno, al posto delle palline di Natale (stesso posto, sotto il
 * centro della filigrana). Due lancette: la mia d'oro, lunga, e quella dell'altra persona d'argento, corta. Chi deve
 * è "indietro" rispetto alla mezzanotte (vedi lancetteOrologio); quando si è in pari le lancette si sovrappongono
 * sulle 12 e scocca la mezzanotte: lampo, alone e stelline, come il brindisi delle palline.
 * Ogni lancetta è un svg a sé, girato con CSS sul suo centro: niente transform-box sugli elementi svg, più sicuro
 * su Safari.
 */
@Component({
  selector: 'app-orologio',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.pari]': 'saldo() === 0' },
  template: `
    <svg class="quadrante" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="44" class="cerchio" />
      <circle cx="50" cy="50" r="40.5" class="cerchio sottile" />
      @for (h of ore; track h) {
        <line x1="50" [attr.y1]="h % 3 === 0 ? 11 : 12.5" x2="50" y2="16" class="tacca" [class.lunga]="h % 3 === 0"
              [attr.transform]="'rotate(' + h * 30 + ' 50 50)'" />
      }
      <path class="dodici" d="M50 8.5l2.2 4.3-2.2 4.3-2.2-4.3z" />
    </svg>
    <svg class="lancetta sua" viewBox="0 0 100 100" [style.transform]="'rotate(' + angoli().sua + 'deg)'" aria-hidden="true">
      <line x1="50" y1="55" x2="50" y2="26" />
    </svg>
    <svg class="lancetta mia" viewBox="0 0 100 100" [style.transform]="'rotate(' + angoli().mia + 'deg)'" aria-hidden="true">
      <line x1="50" y1="56" x2="50" y2="17" />
    </svg>
    <svg class="centro" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="3.6" class="perno" />
      <circle cx="50" cy="50" r="1.4" class="foro" />
    </svg>
    <!-- La mezzanotte: alone sul quadrante, lampo sulle 12 e tre stelline che ne schizzano via -->
    <span class="alone" aria-hidden="true"></span>
    <svg class="tin" viewBox="0 0 36 36" aria-hidden="true">
      <path d="M18 2 L20.4 15.6 L34 18 L20.4 20.4 L18 34 L15.6 20.4 L2 18 L15.6 15.6 Z" />
    </svg>
    @for (s of schizzi; track $index) {
      <svg class="schizzo" [class.argento]="$index === 1" viewBox="0 0 36 36" [style.--dx]="s.dx + 'px'" [style.--dy]="s.dy + 'px'"
           [style.animation-delay.s]="s.ritardo" aria-hidden="true">
        <path d="M18 2 L20.4 15.6 L34 18 L20.4 20.4 L18 34 L15.6 20.4 L2 18 L15.6 15.6 Z" />
      </svg>
    }`,
  styles: [`
    /* Stessa zona delle palline, sotto il centro della filigrana; dietro i testi senza z-index negativo (Safari) */
    :host{position:absolute;z-index:0;top:26px;right:4px;width:100px;height:100px;opacity:.65;pointer-events:none}
    svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;display:block}
    .cerchio{fill:none;stroke:var(--oro);stroke-width:1.2}
    .sottile{stroke-width:.5;opacity:.45}
    .tacca{stroke:var(--oro);stroke-width:1;stroke-linecap:round;opacity:.6}
    .tacca.lunga{stroke-width:1.6;opacity:.9}
    .dodici{fill:var(--oro);animation:dodici 3.4s ease-in-out infinite}
    /* Le lancette girano sul centro; il salto sulle 12 ha un piccolo rimbalzo */
    .lancetta{transition:transform 1.4s cubic-bezier(.45,0,.3,1.25)}
    .lancetta line{stroke-linecap:round}
    .mia line{stroke:var(--oro);stroke-width:2.2}
    .sua line{stroke:var(--argento,#9aa4b8);stroke-width:3.6}
    .perno{fill:var(--oro)}
    .foro{fill:var(--foro-moneta,var(--card))}
    .alone{position:absolute;inset:6px;border-radius:50%;box-shadow:0 0 0 2px var(--oro);opacity:0}
    .tin{left:32px;top:-24px;width:36px;height:36px;fill:var(--oro);opacity:0}
    .schizzo{left:45px;top:-2px;width:10px;height:10px;fill:var(--oro);opacity:0}
    .schizzo.argento{fill:var(--argento,#9aa4b8)}
    /* Quando si arriva in pari (anche all'apertura, se lo si è già): dopo che la lancetta è arrivata sulle 12 */
    :host(.pari) .alone{animation:alone 1.4s ease-out 1.6s both}
    :host(.pari) .tin{animation:tin 1.3s ease-out 1.6s both}
    :host(.pari) .schizzo{animation:schizzo 1s cubic-bezier(.2,.8,.3,1) both}
    /* Come la filigrana: spento durante la schermata di avvio */
    :host-context(html.in-avvio){display:none}
    @keyframes dodici{0%,100%{opacity:.55}50%{opacity:1}}
    @keyframes alone{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(1.25)}}
    @keyframes tin{0%{opacity:0;transform:scale(.2)}30%{opacity:1;transform:scale(1.3)}100%{opacity:0;transform:scale(1.8)}}
    @keyframes schizzo{0%{opacity:1;transform:scale(.4)}60%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(120deg)}}
    @media (prefers-reduced-motion: reduce){
      .lancetta{transition:none}
      .dodici,:host(.pari) :is(.alone,.tin,.schizzo){animation:none}
    }
  `],
})
export class OrologioComponent {
  /** Saldo con l'altra persona: positivo se mi deve, negativo se le devo. */
  readonly saldo = input.required<number>();

  protected readonly ore = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  /** Stelline della mezzanotte: dove volano e quando partono. */
  protected readonly schizzi = [{ dx: -24, dy: -16, ritardo: 1.65 }, { dx: 24, dy: -14, ritardo: 1.7 }, { dx: 0, dy: -28, ritardo: 1.75 }];

  /** Falso al primo disegno: se si è già in pari, la mia lancetta parte indietro e arriva sulle 12. */
  private readonly pronto = signal(false);
  protected readonly angoli = computed(() => {
    const lancette = lancetteOrologio(this.saldo());
    return !this.pronto() && this.saldo() === 0 ? { ...lancette, mia: PARTENZA } : lancette;
  });

  constructor() {
    const ritardo = { id: 0 };
    afterNextRender(() => (ritardo.id = window.setTimeout(() => this.pronto.set(true), 150)));
    inject(DestroyRef).onDestroy(() => clearTimeout(ritardo.id));
  }
}
