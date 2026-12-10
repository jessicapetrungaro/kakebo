import { ChangeDetectionStrategy, Component } from '@angular/core';

let contatore = 0;

/*
 * Stesso posto e stesse misure della pallina (pallina.component.ts): la moneta del logo in filigrana ha il centro
 * 54px dal bordo destro e 122px dall'alto, raggio 32px, foro 23px. Se cambia la filigrana, vanno aggiornate anche queste.
 */

/**
 * Moneta d'oro di Capodanno (31 dicembre – 6 gennaio): torna la moneta del logo al posto della pallina, d'oro.
 * All'apertura fa due giri su sé stessa, come lanciata per fortuna; poi ogni 8 secondi una lama di luce la attraversa.
 * Va messa dentro la card dopo `.aurora`, e la card deve avere `overflow:hidden` e `isolation:isolate` come `.hero`.
 */
@Component({
  selector: 'app-moneta-oro',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg class="lancio" width="80" height="80" viewBox="0 0 80 80">
      <defs>
        <radialGradient [attr.id]="id + '-oro'" cx=".35" cy=".3" r=".8">
          <stop offset="0" class="chiaro" /><stop offset=".55" class="medio" /><stop offset="1" class="scuro" />
        </radialGradient>
        <linearGradient [attr.id]="id + '-lama'" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" class="luce" stop-opacity="0" /><stop offset=".5" class="luce" stop-opacity=".85" />
          <stop offset="1" class="luce" stop-opacity="0" />
        </linearGradient>
        <clipPath [attr.id]="id + '-taglio'"><circle cx="40" cy="40" r="32.1" /></clipPath>
      </defs>
      <circle cx="40" cy="40" r="32.1" [attr.fill]="'url(#' + id + '-oro)'" />
      <circle class="bordo" cx="40" cy="40" r="28.5" />
      <g [attr.clip-path]="'url(#' + id + '-taglio)'">
        <g transform="rotate(25 40 40)"><rect class="lama" x="-40" y="-20" width="16" height="120" [attr.fill]="'url(#' + id + '-lama)'" /></g>
      </g>
      <rect class="foro" x="28.4" y="28.4" width="23.2" height="23.2" rx="3" transform="rotate(-12 40 40)" />
    </svg>`,
  styles: [`
    /* Dietro i testi senza z-index negativo, che Safari su iPhone non disegna: vedi .aurora in styles.scss */
    :host{position:absolute;z-index:0;top:82px;right:14px;width:80px;height:80px;opacity:.75;perspective:400px;pointer-events:none}
    svg{display:block}
    .chiaro{stop-color:#f6e4ad}
    .medio{stop-color:var(--oro)}
    .scuro{stop-color:#7d6534}
    .luce{stop-color:#fff}
    .bordo{fill:none;stroke:#f6e4ad;stroke-opacity:.45;stroke-width:1}
    .foro{fill:var(--foro-moneta,var(--card))}
    .lancio{animation:lancio 1.3s cubic-bezier(.2,.7,.3,1) .4s both}
    .lama{animation:lama 8s ease-in-out 2s infinite}
    @keyframes lancio{from{transform:rotateY(0)}to{transform:rotateY(720deg)}}
    @keyframes lama{0%{transform:translateX(0)}16%,100%{transform:translateX(120px)}}
    /* Come la filigrana: spenta durante la schermata di avvio (il lancio parte quando la Home diventa visibile) */
    :host-context(html.in-avvio){display:none}
    @media (prefers-reduced-motion: reduce){.lancio,.lama{animation:none}}
  `],
})
export class MonetaOroComponent {
  protected readonly id = `moneta-oro-${++contatore}`;
}
