import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { altezzePalline } from './feste';
import { scendiQuandoVisibile } from './scende';

/*
 * Misure per la card del saldo di Insieme (alta circa 150px): le palline stanno sotto il centro della filigrana
 * (54px dal bordo destro, come la moneta del logo), una accanto all'altra. Alla pari il centro è a ALTO px dal bordo
 * alto della card; chi deve scende di SALTO px, l'altra sale di altrettanto. Con R = SALTO non si sovrappongono mai,
 * e alla pari i centri distano 2R: si toccano.
 */
const R = 22;
const FORO = 16;
const ALTO = 84;
const SALTO = 22;
/** Da quanto in alto scendono: abbastanza perché partano fuori dalla card. */
const SU = 200;

/**
 * Le due palline delle feste nella card del saldo di Insieme: una mia (colore del tema) e una dell'altra persona.
 * Scendono appese a un filo; chi deve dei soldi pende più in basso. Quando il saldo torna a zero si portano
 * alla stessa altezza e si toccano, con un piccolo bagliore dorato. Dondolano insieme, come appese allo stesso ramo.
 * Va messa dentro la card dopo `.aurora`, e la card deve avere `overflow:hidden` e `isolation:isolate` come `.eroe`.
 */
@Component({
  selector: 'app-palline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.pari]': 'altezze().mia === 0' },
  template: `
    <!-- Un div scende (scendiQuandoVisibile) e uno dentro dondola: su iPhone Safari due animazioni sulla
         stessa trasformazione dello stesso elemento lasciano le palline ferme alla partenza, sopra la card.
         L'elemento del componente resta fermo al suo posto: è quello che si guarda per sapere se è visibile -->
    <div class="scende"><div class="dondola">
    @for (p of palline(); track p.chi) {
      <div class="pallina" [class]="p.chi" [style.transform]="'translateY(' + p.altezza * salto + 'px)'">
        <svg width="60" [attr.height]="alto + r + 4" [attr.viewBox]="'0 0 60 ' + (alto + r + 4)" aria-hidden="true">
          <!-- Il filo parte ben sopra la card, così salendo e scendendo non se ne vede la fine -->
          <line class="filo" x1="30" y1="-240" x2="30" [attr.y2]="alto - r - 6" />
          <rect class="attacco" x="23" [attr.y]="alto - r - 8" width="14" height="10" rx="2.5" />
          <circle class="moneta" cx="30" [attr.cy]="alto" [attr.r]="r" />
          <rect class="foro" [attr.x]="30 - foro / 2" [attr.y]="alto - foro / 2" [attr.width]="foro" [attr.height]="foro"
                rx="2.5" [attr.transform]="'rotate(-12 30 ' + alto + ')'" />
          <ellipse class="riflesso" [attr.cx]="30 - r * 0.45" [attr.cy]="alto - r * 0.5" [attr.rx]="r * 0.2" [attr.ry]="r * 0.34"
                   [attr.transform]="'rotate(30 ' + (30 - r * 0.45) + ' ' + (alto - r * 0.5) + ')'" />
        </svg>
      </div>
    }
    <!-- Il bagliore dove si toccano, solo quando il saldo è a zero -->
    <svg class="tin" width="36" height="36" viewBox="0 0 36 36" [style.top.px]="alto - 18" aria-hidden="true">
      <path d="M18 2 L20.4 15.6 L34 18 L20.4 20.4 L18 34 L15.6 20.4 L2 18 L15.6 15.6 Z" />
    </svg>
    </div></div>`,
  styles: [`
    /* Il perno è sul bordo alto della card, fra le due palline (54px dal bordo destro); opacità media.
       Stanno dietro i testi senza z-index negativo, che Safari su iPhone non disegna: vedi .aurora in styles.scss */
    :host{position:absolute;z-index:0;top:0;right:2px;width:104px;height:132px;opacity:.55;pointer-events:none}
    /* Prima della discesa restano sopra la card, fuori vista (la discesa la fa scendiQuandoVisibile) */
    .scende{position:absolute;inset:0}
    :host(.in-alto) .scende{transform:translateY(-200px)}   /* = SU */
    .dondola{position:absolute;inset:0;transform-origin:52px 0;animation:dondola 4.2s ease-in-out 1.4s infinite}
    .pallina{position:absolute;top:0;width:60px;height:110px;transition:transform 1.2s cubic-bezier(.3,1.35,.5,1)}
    /* Centri a 52 ± R (30 e 74px): alla pari distano 2R e si toccano */
    .mia{left:0}
    .sua{left:44px}
    svg{position:absolute;left:0;top:0;overflow:visible;display:block}
    .filo{stroke:var(--muted);stroke-width:1.2}
    .attacco{fill:var(--oro)}
    .mia .moneta{fill:var(--accento)}
    .sua .moneta{fill:var(--aurora-3)}
    .foro{fill:var(--card)}
    .riflesso{fill:#fff;animation:riflesso 3.4s ease-in-out infinite}
    .tin{left:34px;width:36px;height:36px;fill:var(--oro);opacity:0;transform-origin:center}
    /* Parte quando le palline si sono incontrate (anche all'apertura, quando sono già scese) */
    :host(.pari) .tin{animation:tin 1.4s ease-out 1.5s both}
    /* Come la filigrana: spente durante la schermata di avvio, così scendono quando la pagina diventa visibile */
    :host-context(html.in-avvio){display:none}
    @keyframes dondola{0%,100%{transform:rotate(0)}25%{transform:rotate(2.5deg)}75%{transform:rotate(-2.5deg)}}
    @keyframes riflesso{0%,100%{opacity:.15}50%{opacity:.6}}
    @keyframes tin{0%{opacity:0;transform:scale(.3)}30%{opacity:1;transform:scale(1.2)}100%{opacity:0;transform:scale(1.6)}}
    @media (prefers-reduced-motion: reduce){
      .dondola,.riflesso,:host(.pari) .tin{animation:none}
      .pallina{transition:none}
      .riflesso{opacity:.35}
    }
  `],
})
export class PallineComponent {
  constructor() { scendiQuandoVisibile(SU); }

  /** Saldo con l'altra persona: positivo se mi deve, negativo se le devo. */
  readonly saldo = input.required<number>();

  protected readonly r = R;
  protected readonly foro = FORO;
  protected readonly alto = ALTO;
  protected readonly salto = SALTO;
  protected readonly altezze = computed(() => altezzePalline(this.saldo()));
  protected readonly palline = computed(() => [
    { chi: 'mia', altezza: this.altezze().mia },
    { chi: 'sua', altezza: this.altezze().sua },
  ]);
}
