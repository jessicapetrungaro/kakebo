import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ENSO } from './marchio.component';

let contatore = 0;

/**
 * Avatar rotondo del profilo, come nelle impostazioni di iPhone.
 * Con la foto dell'account mostra la foto; senza, un omino fatto col marchio di Quadra:
 * l'ensō fa da cornice, la testa è la moneta col foro quadrato e le spalle sono nel colore della palette.
 * La dimensione si regola con font-size (di base 1em).
 */
@Component({
  selector: 'app-avatar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (foto()) {
      <img [src]="foto()" alt="" referrerpolicy="no-referrer" />
    } @else {
      <svg viewBox="14 14 72 72" aria-hidden="true">
        <defs>
          <clipPath [attr.id]="idTaglio"><circle cx="48" cy="49" r="22.6" /></clipPath>
        </defs>
        <circle class="fondo" cx="48" cy="49" r="23" />
        <g [attr.clip-path]="'url(#' + idTaglio + ')'">
          <path class="spalle" d="M30 76 C30 62 37.5 55.5 48 55.5 C58.5 55.5 66 62 66 76 Z" />
        </g>
        <circle class="testa" cx="48" cy="42.5" r="8" />
        <rect class="foro" x="45.4" y="39.9" width="5.2" height="5.2" rx=".8" />
        <path class="enso" [attr.d]="enso" />
      </svg>
    }`,
  styles: [`
    :host{display:inline-block;width:1em;height:1em;flex:none;line-height:0;border-radius:50%}
    img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
    svg{width:100%;height:100%;display:block;border-radius:50%;
        background:color-mix(in srgb,var(--accento) 10%,var(--card))}
    .fondo{fill:color-mix(in srgb,var(--accento) 16%,var(--card))}
    .spalle{fill:color-mix(in srgb,var(--accento) 55%,var(--card))}
    .testa{fill:var(--accento)}
    .foro{fill:color-mix(in srgb,var(--accento) 16%,var(--card))}
    .enso{fill:var(--ink)}
  `],
})
export class AvatarComponent {
  /** URL della foto dell'account; vuoto per l'omino. */
  foto = input('');
  protected readonly enso = ENSO;
  protected readonly idTaglio = 'avatar-' + ++contatore;
}
