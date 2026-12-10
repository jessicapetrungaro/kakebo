import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { altezzePalline } from './feste';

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

/**
 * Le due palline delle feste nella card del saldo di Insieme: una mia (colore del tema) e una dell'altra persona.
 * Appese a un filo; chi deve dei soldi pende più in basso. Quando il saldo torna a zero si portano
 * alla stessa altezza e si toccano, con un piccolo bagliore dorato. Dondolano insieme, come appese allo stesso ramo.
 * Va messa dentro la card dopo `.aurora`, e la card deve avere `overflow:hidden` e `isolation:isolate` come `.eroe`.
 */
@Component({
  selector: 'app-palline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.pari]': 'altezze().mia === 0' },
  template: `
    <!-- Già al suo posto, senza entrata: dondola soltanto (su iPhone Safari le animazioni di entrata davano problemi) -->
    <div class="dondola">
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
    <!-- Il bagliore dove si toccano, solo quando il saldo è a zero, e tre stelline che ne schizzano via -->
    <svg class="tin" width="36" height="36" viewBox="0 0 36 36" [style.top.px]="alto - 18" aria-hidden="true">
      <path d="M18 2 L20.4 15.6 L34 18 L20.4 20.4 L18 34 L15.6 20.4 L2 18 L15.6 15.6 Z" />
    </svg>
    @for (s of schizzi; track $index) {
      <svg class="schizzo" viewBox="0 0 36 36" [style.top.px]="alto - 4" [style.--dx]="s.dx + 'px'" [style.--dy]="s.dy + 'px'"
           [style.animation-delay.s]="s.ritardo" aria-hidden="true">
        <path d="M18 2 L20.4 15.6 L34 18 L20.4 20.4 L18 34 L15.6 20.4 L2 18 L15.6 15.6 Z" />
      </svg>
    }
    </div>`,
  styles: [`
    /* Il perno è sul bordo alto della card, fra le due palline (54px dal bordo destro); opacità media.
       Stanno dietro i testi senza z-index negativo, che Safari su iPhone non disegna: vedi .aurora in styles.scss */
    :host{position:absolute;z-index:0;top:0;right:2px;width:104px;height:132px;opacity:.55;pointer-events:none}
    .dondola{position:absolute;inset:0;transform-origin:52px 0;animation:dondola 4.2s ease-in-out infinite}
    .pallina{position:absolute;top:0;width:60px;height:110px;transition:transform 1.2s cubic-bezier(.3,1.35,.5,1)}
    /* Centri a 52 ± R (30 e 74px): alla pari distano 2R e si toccano */
    .mia{left:0}
    .sua{left:44px}
    svg{position:absolute;left:0;top:0;overflow:visible;display:block}
    .filo{stroke:var(--muted);stroke-width:1.2}
    .attacco{fill:var(--oro)}
    .mia .moneta{fill:var(--accento)}
    .sua .moneta{fill:var(--pallina-sua,var(--aurora-3))}
    .foro{fill:var(--foro-moneta,var(--card))}
    .riflesso{fill:#fff;animation:riflesso 3.4s ease-in-out infinite}
    .tin{left:34px;width:36px;height:36px;fill:var(--oro);opacity:0;transform-origin:center}
    .schizzo{position:absolute;left:47px;width:9px;height:9px;fill:var(--oro);opacity:0}
    /* Il brindisi: quando le palline si incontrano si urtano e rimbalzano appena, poi il lampo e le stelline
       (anche all'apertura, quando sono già alla pari) */
    :host(.pari) .mia svg{animation:urto-mia .5s ease-out 1.05s both}
    :host(.pari) .sua svg{animation:urto-sua .5s ease-out 1.05s both}
    :host(.pari) .tin{animation:tin 1.4s ease-out 1.1s both}
    :host(.pari) .schizzo{animation:schizzo .95s cubic-bezier(.2,.8,.3,1) both}
    /* Come la filigrana: spente durante la schermata di avvio */
    :host-context(html.in-avvio){display:none}
    @keyframes dondola{0%,100%{transform:rotate(0)}25%{transform:rotate(2.5deg)}75%{transform:rotate(-2.5deg)}}
    @keyframes riflesso{0%,100%{opacity:.15}50%{opacity:.6}}
    @keyframes urto-mia{35%{transform:translateX(-7px) rotate(-6deg)}}
    @keyframes urto-sua{35%{transform:translateX(7px) rotate(6deg)}}
    @keyframes schizzo{0%{opacity:1;transform:scale(.3)}60%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(120deg)}}
    @keyframes tin{0%{opacity:0;transform:scale(.3)}30%{opacity:1;transform:scale(1.2)}100%{opacity:0;transform:scale(1.6)}}
    @media (prefers-reduced-motion: reduce){
      .dondola,.riflesso,:host(.pari) :is(.tin,.schizzo,svg){animation:none}
      .pallina{transition:none}
      .riflesso{opacity:.35}
    }
  `],
})
export class PallineComponent {

  /** Saldo con l'altra persona: positivo se mi deve, negativo se le devo. */
  readonly saldo = input.required<number>();

  protected readonly r = R;
  protected readonly foro = FORO;
  protected readonly alto = ALTO;
  protected readonly salto = SALTO;
  /** Stelline del brindisi: dove volano e quando partono. */
  protected readonly schizzi = [{ dx: -30, dy: -34, ritardo: 1.15 }, { dx: 30, dy: -30, ritardo: 1.2 }, { dx: 0, dy: -44, ritardo: 1.25 }];
  protected readonly altezze = computed(() => altezzePalline(this.saldo()));
  protected readonly palline = computed(() => [
    { chi: 'mia', altezza: this.altezze().mia },
    { chi: 'sua', altezza: this.altezze().sua },
  ]);
}
