import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

let contatore = 0;

/** Il tratto dell'ensō (viewBox 14 14 72 72). */
export const ENSO = 'M35.7 76.9 L33.5 76.4 L31.3 75.6 L29.2 74.7 L27.1 73.6 L25.5 72.0 L23.9 70.2 L22.6 68.4 L21.3 66.4 L20.2 64.4 L19.3 62.3 L18.5 60.1 L17.8 57.8 L17.4 55.6 L17.1 53.3 L16.9 50.9 L17.0 48.6 L17.2 46.3 L17.6 44.0 L18.1 41.8 L18.8 39.6 L19.7 37.4 L20.7 35.4 L21.9 33.4 L23.2 31.5 L24.6 29.7 L26.2 28.0 L27.8 26.5 L29.6 25.1 L31.5 23.8 L33.4 22.7 L35.4 21.7 L37.5 20.8 L39.6 20.2 L41.8 19.6 L44.0 19.2 L46.1 19.0 L48.3 19.0 L50.5 19.1 L52.7 19.3 L54.8 19.7 L56.9 20.2 L58.9 20.9 L60.9 21.7 L62.8 22.7 L64.6 23.7 L66.4 24.9 L68.0 26.2 L69.6 27.6 L71.0 29.1 L72.4 30.7 L73.6 32.4 L74.7 34.1 L75.7 35.9 L76.6 37.8 L77.4 39.7 L78.0 41.7 L78.4 43.7 L78.8 45.7 L79.0 47.7 L79.1 49.7 L79.0 51.8 L78.8 53.8 L78.4 55.8 L78.0 57.8 L77.4 59.8 L76.6 61.7 L75.7 63.5 L74.7 65.3 L73.6 67.0 L72.4 68.6 L71.0 70.2 L69.6 71.6 L68.0 72.9 L66.4 74.1 L64.6 75.2 L62.8 76.2 L61.0 77.0 L59.0 77.7 L57.1 78.3 L55.1 78.6 L54.7 76.9 L56.6 76.3 L58.3 75.5 L60.0 74.7 L61.7 73.8 L63.2 72.8 L64.7 71.6 L66.1 70.4 L67.3 69.1 L68.5 67.7 L69.6 66.3 L70.5 64.8 L71.4 63.2 L72.1 61.6 L72.8 60.0 L73.3 58.3 L73.7 56.6 L73.9 54.9 L74.1 53.2 L74.1 51.5 L74.1 49.8 L73.9 48.1 L73.6 46.5 L73.2 44.8 L72.7 43.2 L72.1 41.7 L71.4 40.2 L70.6 38.7 L69.7 37.3 L68.7 36.0 L67.7 34.8 L66.5 33.6 L65.3 32.5 L64.1 31.5 L62.7 30.5 L61.3 29.7 L59.9 28.9 L58.4 28.3 L56.8 27.7 L55.2 27.3 L53.6 27.0 L52.0 26.8 L50.4 26.7 L48.7 26.7 L47.1 26.8 L45.5 27.0 L43.9 27.4 L42.3 27.8 L40.7 28.4 L39.2 29.1 L37.8 29.9 L36.4 30.8 L35.1 31.8 L33.9 32.9 L32.7 34.1 L31.6 35.3 L30.6 36.6 L29.8 38.1 L29.0 39.5 L28.4 41.0 L27.8 42.6 L27.4 44.2 L27.1 45.8 L26.9 47.4 L26.9 49.0 L26.9 50.7 L27.1 52.3 L27.4 53.8 L27.9 55.4 L28.4 56.9 L29.0 58.4 L29.8 59.8 L30.6 61.1 L31.5 62.4 L32.6 63.6 L33.7 64.7 L34.8 65.7 L35.7 67.0 L36.7 68.3 L37.7 69.6 L38.9 70.8Z';

/**
 * Il marchio di Quadra: un ensō (cerchio a pennello) con al centro una moneta col foro quadrato.
 * Dentro l'app segue il tema: il cerchio ha il colore del testo, la moneta quello della palette scelta.
 * La dimensione si regola con width/height dall'esterno (di base 1em).
 * Con `animato` l'ensō si disegna come una pennellata, poi entra la moneta e il foro ruota al suo posto
 * (la velocità si regola con la variabile CSS --marchio-tempo: 1 normale, 0.5 il doppio più veloce).
 * Con `attesa` fa da indicatore di caricamento: l'ensō gira e la moneta pulsa.
 * Con `senzaMoneta` resta solo l'ensō.
 */
@Component({
  selector: 'app-marchio',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.animato]': 'animato()', '[class.attesa]': 'attesa()', '[class.oro]': 'oro()' },
  template: `
    <svg viewBox="14 14 72 72" aria-hidden="true">
      @if (animato()) {
        <!-- Maschera per la pennellata: un anello che si "srotola" partendo dall'inizio del tratto (in basso a sinistra) -->
        <defs>
          <mask [attr.id]="idMaschera" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            <circle class="pennellata" cx="48" cy="49" r="26.5" pathLength="1" transform="rotate(112 48 49)" />
          </mask>
          @if (oro()) {
            <linearGradient [attr.id]="idOro" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#e9c766" /><stop offset=".5" stop-color="#c49a3c" /><stop offset="1" stop-color="#9a6f1e" />
            </linearGradient>
          }
        </defs>
      }
      <!-- Con oro un secondo ensō, dorato, si dipinge sopra quello normale e poi si spegne -->
      <g [attr.mask]="animato() ? 'url(#' + idMaschera + ')' : null">
        <path class="enso" [attr.d]="enso" />
        @if (oro() && animato()) { <path class="enso-oro" [attr.d]="enso" [attr.fill]="'url(#' + idOro + ')'" /> }
      </g>
      @if (!senzaMoneta()) {
        <circle class="moneta" cx="50" cy="50" r="10.5" />
        <rect class="foro" x="46.2" y="46.2" width="7.6" height="7.6" rx="1" />
      }
    </svg>`,
  styles: [`
    :host{display:inline-block;width:1em;height:1em;flex:none;line-height:0}
    svg{width:100%;height:100%;display:block;overflow:visible}
    .enso{fill:var(--marchio-enso,var(--ink))}
    .moneta{fill:var(--marchio-moneta,var(--accento))}
    .foro{fill:var(--marchio-foro,var(--card))}

    .pennellata{fill:none;stroke:#fff;stroke-width:15;stroke-dasharray:1 1;stroke-dashoffset:1}
    :host{--t:var(--marchio-tempo,1)}
    .enso-oro{animation:spegni-oro calc(1.6s * var(--t)) ease-in-out calc(2.4s * var(--t)) both}
    @keyframes spegni-oro{to{opacity:0}}
    :host(.animato) .pennellata{animation:pennellata calc(1.3s * var(--t)) cubic-bezier(.55,.1,.3,1) calc(.2s * var(--t)) forwards}
    :host(.animato) .moneta,:host(.animato) .foro{transform-box:fill-box;transform-origin:center}
    :host(.animato) .moneta{animation:moneta calc(.7s * var(--t)) cubic-bezier(.34,1.6,.5,1) calc(1.25s * var(--t)) backwards}
    :host(.animato) .foro{animation:foro calc(.9s * var(--t)) cubic-bezier(.34,1.4,.5,1) calc(1.35s * var(--t)) backwards}
    :host(.attesa) .enso{transform-box:view-box;transform-origin:48px 49px;animation:gira .9s linear infinite}
    :host(.attesa) .moneta{transform-box:fill-box;transform-origin:center;animation:pulsa .9s ease-in-out infinite alternate}
    :host(.attesa) .foro{opacity:0}
    @keyframes gira{to{transform:rotate(360deg)}}
    @keyframes pulsa{from{transform:scale(.55);opacity:.45}}
    @keyframes pennellata{to{stroke-dashoffset:0}}
    @keyframes moneta{from{transform:scale(0);opacity:0}}
    @keyframes foro{from{transform:scale(0) rotate(-135deg)}}
    @media (prefers-reduced-motion: reduce){
      :host(.animato) .pennellata{animation:none;stroke-dashoffset:0}
      :host(.animato) .moneta,:host(.animato) .foro{animation:none}
      .enso-oro{display:none}
      :host(.attesa) .enso{animation-duration:2.4s}
      :host(.attesa) .moneta{animation:none}
    }
  `],
})
export class MarchioComponent {
  /** Se vero, il marchio entra con l'animazione (pennellata dell'ensō, poi la moneta). */
  readonly animato = input(false, { transform: booleanAttribute });
  /** Se vero, il marchio fa da indicatore di caricamento (l'ensō gira finché resta così). */
  readonly attesa = input(false, { transform: booleanAttribute });
  /** Se vero, solo l'ensō: al posto della moneta c'è altro (es. la pallina delle feste nella Home). */
  readonly senzaMoneta = input(false, { transform: booleanAttribute });
  /** Se vero (con animato), l'ensō si dipinge d'oro e poi torna del suo colore: per le feste. */
  readonly oro = input(false, { transform: booleanAttribute });
  protected readonly enso = ENSO;
  protected readonly idMaschera = `marchio-pennellata-${++contatore}`;
  protected readonly idOro = `marchio-oro-${contatore}`;
}
