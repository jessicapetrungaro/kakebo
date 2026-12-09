import { Component, computed, input, model, signal } from '@angular/core';
import { Categoria } from './models';
import { FILTRO_VUOTO, FiltroSpese, TipoFiltro, filtriAttivi } from './filtro-spese';

/** Bottone del filtro (in alto a destra sulla riga "Spese del mese") con il pannello che si apre sotto. */
@Component({
  selector: 'app-filtro-spese',
  standalone: true,
  template: `
    <button type="button" class="apri" [class.attivo]="quanti() > 0" [attr.aria-expanded]="aperto()"
            [attr.aria-label]="quanti() ? 'Filtra le spese, ' + quanti() + ' filtri attivi' : 'Filtra le spese'"
            (click)="aperto.set(!aperto())">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
      Filtra
      @if (quanti()) { <b class="num">{{ quanti() }}</b> }
    </button>

    @if (aperto()) {
      <div class="velo" (click)="aperto.set(false)"></div>
      <div class="pannello" role="dialog" aria-label="Filtra le spese" (keydown.escape)="aperto.set(false)">
        <input type="search" placeholder="Cerca nella nota o categoria" [value]="filtro().testo"
               (input)="cambia({ testo: $any($event.target).value })" />

        @if (tipi().length > 2) {
          <span class="label">Tipo</span>
          <div class="chips">
            @for (t of tipi(); track t.id) {
              <button type="button" class="chip" [class.scelto]="filtro().tipo === t.id" [attr.aria-pressed]="filtro().tipo === t.id"
                      (click)="cambia({ tipo: t.id })">{{ t.nome }}</button>
            }
          </div>
        }

        @if (categorie().length) {
          <span class="label">Categorie</span>
          <div class="chips">
            @for (c of categorie(); track c.id) {
              <button type="button" class="chip" [class.scelto]="filtro().categorie.includes(c.id)" [style.--c]="c.colore"
                      [attr.aria-pressed]="filtro().categorie.includes(c.id)" (click)="alterna(c.id)">
                <i class="dot"></i>{{ c.nome }}
              </button>
            }
          </div>
        }

        <div class="fondo">
          <button type="button" class="azzera" [disabled]="!quanti()" (click)="filtro.set(vuoto)">Azzera</button>
          <button type="button" class="fatto" (click)="aperto.set(false)">Fatto</button>
        </div>
      </div>
    }
  `,
  styles: [`
    :host{position:relative;display:block}
    svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}
    .apri{display:flex;align-items:center;gap:5px;height:28px;padding:0 11px;border:none;border-radius:999px;font:inherit;font-size:0.75rem;
          font-weight:600;color:var(--ink);cursor:pointer;background:var(--card);box-shadow:inset 0 0 0 1px var(--line);
          -webkit-tap-highlight-color:transparent;transition:transform .12s,background .2s}
    .apri:active{transform:scale(.95)}
    .apri.attivo{color:var(--su-accento);background:var(--accento);box-shadow:none}
    .apri b{display:grid;place-items:center;min-width:16px;height:16px;border-radius:999px;font-size:0.6563rem;
            color:var(--accento);background:var(--su-accento)}
    .velo{position:fixed;inset:0;z-index:20}
    .pannello{position:absolute;right:0;top:calc(100% + 8px);z-index:21;width:min(340px,calc(100vw - 32px));box-sizing:border-box;
              display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:20px;background:var(--card);
              box-shadow:0 0 0 1px var(--line),0 16px 36px -12px var(--ombra);animation:fade .2s ease-out}
    input{font:inherit;font-size:1rem;color:var(--ink);background:var(--field);border:none;border-radius:12px;padding:10px 12px;
          box-shadow:inset 0 0 0 1px var(--line);margin-bottom:4px}
    input:focus{outline:none;box-shadow:inset 0 0 0 1.5px var(--ink)}
    .chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px}
    .chip{display:flex;align-items:center;gap:6px;padding:6px 11px;border:none;border-radius:999px;font:inherit;font-size:0.8125rem;
          color:var(--ink);background:var(--field);box-shadow:inset 0 0 0 1px var(--line);cursor:pointer;transition:background .15s}
    .chip.scelto{background:color-mix(in srgb,var(--accento) 26%,transparent);box-shadow:inset 0 0 0 1.5px var(--accento)}
    .dot{width:8px;height:8px;border-radius:50%;background:var(--c)}
    .fondo{display:flex;justify-content:space-between;margin-top:4px}
    .fondo button{border:none;border-radius:999px;padding:8px 16px;font:inherit;font-size:0.8125rem;font-weight:600;cursor:pointer}
    .azzera{color:var(--muted);background:none}
    .azzera:disabled{opacity:.4;cursor:default}
    .fatto{color:var(--su-accento);background:var(--accento)}
    @media (prefers-reduced-motion:reduce){.pannello{animation:none}.apri{transition:none}}
  `],
})
export class FiltroSpeseComponent {
  filtro = model.required<FiltroSpese>();
  /** Categorie da proporre (quelle usate nel mese). */
  categorie = input<Categoria[]>([]);
  /** Se false (modalità Solo Mese) non si propongono "Personali" e "In comune". */
  comune = input(true);
  /** Tipi da proporre al posto di quelli del Mese (in Insieme: chi ha pagato, rimborsi). */
  tipiPropri = input<{ id: TipoFiltro; nome: string }[] | null>(null, { alias: 'tipi' });

  aperto = signal(false);
  vuoto = FILTRO_VUOTO;
  quanti = computed(() => filtriAttivi(this.filtro()));
  tipi = computed(() => {
    const propri = this.tipiPropri();
    if (propri) return propri;
    const tutti: { id: TipoFiltro; nome: string }[] = [
      { id: 'tutte', nome: 'Tutte' }, { id: 'personali', nome: 'Personali' }, { id: 'comune', nome: 'In comune' }, { id: 'rate', nome: 'A rate' },
    ];
    return this.comune() ? tutti : tutti.filter(t => t.id === 'tutte' || t.id === 'rate');
  });

  cambia(parte: Partial<FiltroSpese>) { this.filtro.set({ ...this.filtro(), ...parte }); }
  alterna(id: string) {
    const scelte = this.filtro().categorie;
    this.cambia({ categorie: scelte.includes(id) ? scelte.filter(c => c !== id) : [...scelte, id] });
  }
}
