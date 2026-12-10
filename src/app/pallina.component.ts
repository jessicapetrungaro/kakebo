import { ChangeDetectionStrategy, Component } from '@angular/core';
import { scendiQuandoVisibile } from './scende';

/*
 * Misure prese dalla filigrana della Home (`.filigrana` in home.component.ts): 220px, 56px oltre il bordo destro,
 * 12px dall'alto. La moneta del logo sta al centro: 54px dal bordo destro e 12 + 110 = 122px dall'alto.
 * Il logo ha viewBox di 72 unità su 220px: la moneta (r 10.5) diventa 32px di raggio, il foro (7.6) 23px.
 * Se cambia la filigrana, vanno aggiornate anche queste.
 */
const SCALA = 220 / 72;
const R = 10.5 * SCALA;
const FORO = 7.6 * SCALA;
const CENTRO = 122;
/** Da quanto in alto scende: abbastanza perché la pallina parta fuori dalla card. */
const SU = 170;

/**
 * Pallina delle feste: scende dal bordo alto della card della Home appesa a un filo e si ferma
 * esattamente dove sta la moneta del logo in filigrana (che in quei giorni si nasconde), poi dondola piano.
 * Va messa dentro la card dopo `.aurora`, e la card deve avere `overflow:hidden` e `isolation:isolate` come `.hero`.
 */
@Component({
  selector: 'app-pallina',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Un div scende (scendiQuandoVisibile) e uno dentro dondola: su iPhone Safari due animazioni sulla
         stessa trasformazione dello stesso elemento lasciano la pallina ferma alla partenza, sopra la card.
         L'elemento del componente resta fermo al suo posto: è quello che si guarda per sapere se è visibile -->
    <div class="scende"><div class="dondola">
    <svg width="80" [attr.height]="alto" [attr.viewBox]="'0 0 80 ' + alto" aria-hidden="true">
      <!-- Il filo parte ben sopra la card, così mentre la pallina scende non se ne vede la fine -->
      <line class="filo" x1="40" y1="-200" x2="40" [attr.y2]="centro - r - 8" />
      <rect class="attacco" x="31" [attr.y]="centro - r - 10" width="18" height="13" rx="3" />
      <circle class="moneta" cx="40" [attr.cy]="centro" [attr.r]="r" />
      <rect class="foro" [attr.x]="40 - foro / 2" [attr.y]="centro - foro / 2" [attr.width]="foro" [attr.height]="foro"
            rx="3" [attr.transform]="'rotate(-12 40 ' + centro + ')'" />
      <ellipse class="riflesso" [attr.cx]="40 - r * 0.45" [attr.cy]="centro - r * 0.5" [attr.rx]="r * 0.2" [attr.ry]="r * 0.34"
               [attr.transform]="'rotate(30 ' + (40 - r * 0.45) + ' ' + (centro - r * 0.5) + ')'" />
    </svg>
    </div></div>`,
  styles: [`
    /* Il perno è sul bordo alto della card, sopra il centro della moneta del logo (54px dal bordo destro); opacità media.
       Sta dietro i testi senza z-index negativo, che Safari su iPhone non disegna: vedi .aurora in styles.scss */
    :host{position:absolute;z-index:0;top:0;right:14px;width:80px;height:158px;opacity:.55;pointer-events:none}
    /* Prima della discesa resta sopra la card, fuori vista (la discesa la fa scendiQuandoVisibile) */
    .scende{position:absolute;inset:0}
    :host(.in-alto) .scende{transform:translateY(-170px)}   /* = SU */
    .dondola{position:absolute;inset:0;transform-origin:40px 0;animation:dondola 4.2s ease-in-out 1.4s infinite}
    svg{position:absolute;left:0;top:0;overflow:visible;display:block}
    .filo{stroke:var(--muted);stroke-width:1.2}
    .attacco{fill:var(--oro)}
    .moneta{fill:var(--accento)}
    .foro{fill:var(--card)}
    .riflesso{fill:#fff;animation:riflesso 3.4s ease-in-out infinite}
    /* Come la filigrana: spenta durante la schermata di avvio, così scende quando la Home diventa visibile */
    :host-context(html.in-avvio){display:none}
    @keyframes dondola{0%,100%{transform:rotate(0)}25%{transform:rotate(3deg)}75%{transform:rotate(-3deg)}}
    @keyframes riflesso{0%,100%{opacity:.15}50%{opacity:.6}}
    @media (prefers-reduced-motion: reduce){
      .dondola,.riflesso{animation:none}
      .riflesso{opacity:.35}
    }
  `],
})
export class PallinaComponent {
  constructor() { scendiQuandoVisibile(SU); }

  protected readonly r = R;
  protected readonly foro = FORO;
  protected readonly centro = CENTRO;
  protected readonly alto = CENTRO + R + 4;
}
