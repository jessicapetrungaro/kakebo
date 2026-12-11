import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { livelliCalici } from './feste';

/** Altezza interna della coppa (da y 4 a 41 nel viewBox di un calice): quanto sale lo champagne pieno fino all'orlo. */
const COPPA = 37;

/*
 * Due flûte nella card del saldo di Insieme a Capodanno, al posto delle palline di Natale: la mia a sinistra, quella
 * dell'altra persona a destra, come nella Home ma più grandi. Chi deve ha il calice più vuoto (vedi livelliCalici);
 * quando si è in pari sono pieni tutti e due, si inclinano l'uno verso l'altro e brindano: lampo d'oro e stelline.
 * In basso a destra, sotto la riga del bottone "Salda", che così non li copre. Ogni calice è un svg a sé, girato con
 * CSS sulla base del gambo: niente transform-box sugli elementi svg, più sicuro su Safari.
 * Va messo dentro la card dopo `.aurora`, e la card deve avere `overflow:hidden` e `isolation:isolate` come `.eroe`.
 */
@Component({
  selector: 'app-calici',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.pari]': 'brindano()' },
  template: `
    @for (c of calici(); track c.chi) {
      <svg class="calice" [class]="c.chi" viewBox="0 0 28 80" aria-hidden="true">
        <defs><clipPath [attr.id]="c.id"><path [attr.d]="coppa" /></clipPath></defs>
        <!-- Lo champagne riempie la coppa dal fondo: sale e scende spostandosi, con due bollicine che salgono -->
        <g [attr.clip-path]="'url(#' + c.id + ')'">
          <rect class="champagne" x="0" y="4" width="28" [attr.height]="coppaAlta" [style.transform]="'translateY(' + c.vuoto + 'px)'" />
          <circle class="bolla" cx="12" cy="38" r=".9" [style.--sale]="-c.pieno + 3 + 'px'" />
          <circle class="bolla due" cx="16" cy="39" r=".7" [style.--sale]="-c.pieno + 3 + 'px'" />
        </g>
        <path class="vetro" [attr.d]="coppa" />
        <path class="gambo" d="M14 41.5V72M7.5 73.5h13" />
      </svg>
    }
    <!-- Il brindisi, dove si toccano gli orli: lampo e tre stelline che ne schizzano via -->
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
    /* La card è alta circa 150px e la riga di "Salda" finisce a 46px: con 80px e bottom 12px i calici partono da
       circa 58px. Dietro i testi senza z-index negativo, che Safari su iPhone non disegna: vedi .aurora in styles.scss */
    :host{position:absolute;z-index:0;bottom:12px;right:14px;width:68px;height:80px;opacity:.8;pointer-events:none}
    svg{position:absolute;overflow:visible;display:block}
    /* Centri a 16 e 52px: dritti stanno separati; inclinati di 7.5° sulla base del gambo gli orli si toccano a metà */
    .calice{top:0;width:28px;height:80px;transform-origin:14px 73.5px;transition:transform 1s cubic-bezier(.3,1.3,.5,1)}
    .mia{left:2px}
    .sua{left:38px}
    :host(.pari) .mia{transform:rotate(7.5deg)}
    :host(.pari) .sua{transform:rotate(-7.5deg)}
    .vetro{fill:none;stroke:var(--argento,var(--muted));stroke-width:1.1;stroke-linejoin:round}
    .gambo{fill:none;stroke:var(--argento,var(--muted));stroke-width:1.4;stroke-linecap:round}
    .champagne{fill:var(--oro);opacity:.85;transition:transform 1.2s cubic-bezier(.4,0,.2,1)}
    .bolla{fill:#fff;opacity:0;animation:bolla 2.6s ease-in infinite}
    .bolla.due{animation-delay:1.3s}
    .tin{left:16px;top:-16px;width:36px;height:36px;fill:var(--oro);opacity:0}
    .schizzo{left:29px;top:-2px;width:10px;height:10px;fill:var(--oro);opacity:0}
    .schizzo.argento{fill:var(--argento,#9aa4b8)}
    /* Quando si arriva in pari (anche all'apertura, se lo si è già): appena gli orli si toccano */
    :host(.pari) .calice{animation:tocco .45s ease-out .75s}
    :host(.pari) .tin{animation:tin 1.3s ease-out .8s both}
    :host(.pari) .schizzo{animation:schizzo 1s cubic-bezier(.2,.8,.3,1) both}
    /* Come la filigrana: spenti durante la schermata di avvio */
    :host-context(html.in-avvio){display:none}
    /* Il tocco: un piccolo rimbalzo indietro, sopra l'inclinazione (translate, così non la cancella) */
    @keyframes tocco{35%{translate:0 -1px}}
    @keyframes bolla{0%{opacity:0;transform:none}20%{opacity:.8}100%{opacity:0;transform:translateY(var(--sale))}}
    @keyframes tin{0%{opacity:0;transform:scale(.2)}30%{opacity:1;transform:scale(1.3)}100%{opacity:0;transform:scale(1.8)}}
    @keyframes schizzo{0%{opacity:1;transform:scale(.4)}60%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(120deg)}}
    @media (prefers-reduced-motion: reduce){
      .calice,.champagne{transition:none}
      .bolla,:host(.pari) :is(.calice,.tin,.schizzo){animation:none}
    }
  `],
})
export class CaliciComponent {
  /** Saldo con l'altra persona: positivo se mi deve, negativo se le devo. */
  readonly saldo = input.required<number>();

  /** La coppa della flûte, stretta e alta, con il fondo arrotondato. */
  protected readonly coppa = 'M5 4h18l-2.4 28.5Q20 41 14 41T7.4 32.5z';
  protected readonly coppaAlta = COPPA;
  /** Stelline del brindisi: dove volano e quando partono. */
  protected readonly schizzi = [{ dx: -22, dy: -14, ritardo: .85 }, { dx: 22, dy: -12, ritardo: .9 }, { dx: 0, dy: -26, ritardo: .95 }];

  /** Falso al primo disegno: se si è già in pari, i calici partono dritti e poi brindano. */
  private readonly pronto = signal(false);
  protected readonly brindano = computed(() => this.pronto() && this.saldo() === 0);
  protected readonly calici = computed(() => {
    const livelli = livelliCalici(this.saldo());
    return (['mia', 'sua'] as const).map(chi => ({
      chi, id: 'champagne-' + chi,
      // Quanto è pieno e quanto resta vuoto, in unità del viewBox
      pieno: livelli[chi] * COPPA, vuoto: (1 - livelli[chi]) * COPPA,
    }));
  });

  constructor() {
    const ritardo = { id: 0 };
    afterNextRender(() => (ritardo.id = window.setTimeout(() => this.pronto.set(true), 150)));
    inject(DestroyRef).onDestroy(() => clearTimeout(ritardo.id));
  }
}
