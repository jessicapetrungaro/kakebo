import { Component, ElementRef, afterNextRender, inject, input } from '@angular/core';
import { Scena } from './intro';

/** Durata di un giro della scenetta: poi ricomincia. */
const GIRO = 6000;
const MORBIDO = 'cubic-bezier(.2,.8,.3,1)';

/**
 * Keyframe per un elemento con data-a="tipo p [q]" (p e q in percentuale del giro):
 * - in p: compare a p; out p: sparisce a p; vedi p q: c'è solo tra p e q
 * - cresce p: barra che si allunga fino a p
 * - scorre p: l'interruttore che passa ad acceso a p; vola p: il link che va da un telefono all'altro
 * - tocco p: il cerchio del dito a p; preme p: il bottone che si abbassa a p
 * Lo stile CSS dell'elemento è la scena finale: è quella che resta ferma con prefers-reduced-motion.
 */
function keyframe(tipo: string, p: number, q = 100): Keyframe[] {
  const k = (offset: number, f: Keyframe): Keyframe => ({ ...f, offset: Math.min(1, Math.max(0, offset / 100)), easing: MORBIDO });
  const su = { opacity: 0, transform: 'translateY(6px)' }, pieno = { opacity: 1, transform: 'none' };
  const via = { opacity: 0, transform: 'scale(.9)' };
  switch (tipo) {
    case 'in': return [k(0, su), k(p - 8, su), k(p, pieno), k(100, pieno)];
    case 'out': return [k(0, pieno), k(p - 6, pieno), k(p, via), k(100, via)];
    case 'vedi': return [k(0, su), k(p - 8, su), k(p, pieno), k(q - 6, pieno), k(q, via), k(100, via)];
    case 'cresce': return [k(0, { transform: 'scaleX(0)' }), k(p - 18, { transform: 'scaleX(0)' }), k(p, { transform: 'none' }), k(100, { transform: 'none' })];
    case 'scorre': return [k(0, { transform: 'none' }), k(p - 6, { transform: 'none' }), k(p, { transform: 'translateX(16px)' }), k(100, { transform: 'translateX(16px)' })];
    case 'vola': return [k(0, { opacity: 0, transform: 'none' }), k(p - 6, { opacity: 0, transform: 'none' }), k(p, { opacity: 1, transform: 'none' }),
      k(p + 18, { opacity: 1, transform: 'translateX(118px)' }), k(p + 24, { opacity: 0, transform: 'translateX(118px)' }), k(100, { opacity: 0, transform: 'translateX(118px)' })];
    case 'tocco': return [k(0, { opacity: 0, transform: 'scale(.3)' }), k(p - 9, { opacity: 0, transform: 'scale(.3)' }),
      k(p - 3, { opacity: .5, transform: 'none' }), k(p + 3, { opacity: 0, transform: 'scale(1.6)' }), k(100, { opacity: 0, transform: 'scale(1.6)' })];
    case 'preme': return [k(0, { transform: 'none' }), k(p - 4, { transform: 'none' }), k(p - 1, { transform: 'scale(.93)' }), k(p + 3, { transform: 'none' }), k(100, { transform: 'none' })];
    default: return [];
  }
}

/** Scenetta animata di un passo della guida: una piccola card finta che mostra il gesto (vedi intro.ts). */
@Component({
  selector: 'app-scena-intro',
  standalone: true,
  template: `
    <div class="schermo" data-a="scena">
      @switch (scena()) {
        @case ('mese') {
          <small class="tit">Dicembre</small>
          <div class="riga" data-a="in 14"><i class="pos"></i>Entrate<b class="pos num">+ 1.800</b></div>
          <div class="riga" data-a="in 28"><i class="neg"></i>Spese fisse<b class="num">− 700</b></div>
          <div class="riga" data-a="in 42"><i class="neg"></i>Risparmio<b class="num">− 200</b></div>
          <hr data-a="cresce 54" />
          <div class="riga tot" data-a="in 64">Budget del mese<b class="num acc">€ 900</b></div>
        }
        @case ('giorno') {
          <small class="tit">Oggi puoi spendere</small>
          <div class="pila cifra num"><span class="via" data-a="out 58">€ 30</span><span class="via" data-a="in 62">€ 18</span></div>
          <div class="binario"><span data-a="cresce 64" style="width:40%"></span></div>
          <div class="riga" data-a="in 22"><i style="background:var(--cat-1)"></i>Caffè<b class="num">− 2,50</b></div>
          <div class="riga" data-a="in 40"><i style="background:var(--cat-3)"></i>Pranzo<b class="num">− 9,50</b></div>
        }
        @case ('aggiungi') {
          <small class="tit">Nuova spesa</small>
          <div class="campo num">€ <span class="pila"><span class="segnaposto via" data-a="vedi 0 12">0,00</span>
            <span><span data-a="in 14">2</span><span data-a="in 20">4</span><span data-a="in 26">,50</span></span></span></div>
          <div class="chips">
            <span class="chip"><em data-a="in 44"></em><i style="background:var(--cat-1)"></i>Cibo</span>
            <span class="chip"><i style="background:var(--cat-5)"></i>Casa</span>
            <span class="chip"><i style="background:var(--cat-8)"></i>Svago</span>
            <i class="dito" style="left:22px;top:6px" data-a="tocco 44"></i>
          </div>
          <span class="btn" data-a="preme 70">Aggiungi spesa<i class="dito" data-a="tocco 70"></i></span>
          <span class="ok" data-a="in 80">✓ Salvata</span>
        }
        @case ('comune') {
          <small class="tit">Nuova spesa</small>
          <div class="campo num">€ 48,00</div>
          <div class="riga">In comune<span class="switch"><em data-a="in 26"></em><span data-a="scorre 26"></span>
            <i class="dito" style="left:4px;top:0" data-a="tocco 26"></i></span></div>
          <small class="tit">Chi ha pagato?</small>
          <div class="segmenti"><span><em data-a="in 46"></em>Io<i class="dito" data-a="tocco 46"></i></span><span>{{ altro() }}</span></div>
          <div class="nota pos" data-a="in 62">{{ altro() }} ti deve <b class="num">€ 24,00</b></div>
        }
        @case ('saldo') {
          <small class="tit">Saldo con {{ altro() }}</small>
          <div class="pila cifra num pos"><span class="via" data-a="vedi 14 44">€ 12</span><span class="via" data-a="in 48">€ 36</span></div>
          <small class="nota pos">{{ altro() }} ti deve</small>
          <div class="riga" data-a="in 12"><i style="background:var(--cat-1)"></i>Spesa<b class="num pos">+ 12</b></div>
          <div class="riga" data-a="in 36"><i style="background:var(--cat-8)"></i>Cena fuori<b class="num pos">+ 24</b></div>
        }
        @case ('salda') {
          <small class="tit">Saldo con {{ altro() }}</small>
          <div class="pila cifra num"><span class="pos via" data-a="out 74">€ 36</span><span class="via" data-a="in 78">In pari ✓</span></div>
          <span class="btn piccolo" data-a="preme 26">Salda<i class="dito" data-a="tocco 26"></i></span>
          <div class="foglio via" data-a="vedi 34 72">
            <b>Salda con {{ altro() }}</b>
            <div class="campo num">€ 36,00</div>
            <span class="btn" data-a="preme 62">Salda<i class="dito" data-a="tocco 62"></i></span>
          </div>
        }
        @case ('invito') {
          <div class="telefoni">
            <div class="tel"><span class="avatar">Tu</span><i class="linea" data-a="in 72"></i><i class="linea corta" data-a="in 78"></i></div>
            <div class="tel"><span class="avatar alt">{{ altro().charAt(0) }}</span><i class="linea" data-a="in 72"></i><i class="linea corta" data-a="in 78"></i></div>
            <span class="link via" data-a="vola 30">🔗 Invito</span>
          </div>
          <span class="btn piccolo" data-a="preme 22">Condividi con {{ altro() }}<i class="dito" data-a="tocco 22"></i></span>
          <span class="ok" data-a="in 84">Le stesse spese, su due telefoni</span>
        }
        @case ('storico') {
          <!-- Come la pagina vera: il ricavo di tutti i mesi, poi l'elenco dei mesi; toccandone uno si apre il dettaglio -->
          <small class="tit">Ricavo di tutti i mesi</small>
          <div class="cifra num pos" data-a="in 10">+ € 1.240</div>
          <div class="riga mese" data-a="in 22">Dicembre <small class="ora">in corso</small><b class="num pos">+ € 510</b></div>
          <div class="riga mese" data-a="preme 46"><span data-a="in 30">Novembre</span><b class="num pos" data-a="in 30">+ € 310</b>
            <i class="dito" data-a="tocco 46"></i></div>
          <div class="dettaglio" data-a="in 54">
            <span>Spese fisse<b class="num">€ 700</b></span>
            <span>Risparmio<b class="pos" data-a="in 64">✓ raggiunto</b></span>
          </div>
          <div class="riga mese" data-a="in 38">Ottobre<b class="num pos">+ € 420</b></div>
        }
      }
    </div>`,
  styles: [`
    :host{display:block}
    .schermo{position:relative;width:250px;min-height:196px;box-sizing:border-box;margin:0 auto;padding:16px;display:flex;flex-direction:column;gap:9px;
             background:var(--card);border:1px solid var(--line);border-radius:22px;box-shadow:0 18px 40px -26px var(--ombra);text-align:left;overflow:hidden}
    .tit{color:var(--muted);font-size:0.75rem;font-weight:600}
    .riga{display:flex;align-items:center;gap:8px;font-size:0.8125rem}
    .riga b{margin-left:auto;font-weight:650}
    .riga > i{width:8px;height:8px;border-radius:50%;flex:none}
    i.pos{background:var(--pos)} i.neg{background:var(--neg)}
    .pos{color:var(--pos)} .acc{color:var(--accento)}
    .tot{font-weight:650}
    hr{width:100%;margin:2px 0;border:0;border-top:1px solid var(--line);transform-origin:left}
    .pila{display:grid}
    .pila > *{grid-area:1/1}
    .via{opacity:0}
    .cifra{font-size:2rem;font-weight:700;letter-spacing:-.02em;line-height:1.1}
    .binario{height:6px;border-radius:3px;background:var(--line);overflow:hidden}
    .binario span{display:block;height:100%;background:var(--accento);transform-origin:left}
    .campo{padding:8px 12px;border-radius:12px;background:var(--field,var(--bg));font-size:1.25rem;font-weight:650}
    .campo .pila{display:inline-grid}
    .segnaposto{color:var(--muted)}
    .chips,.segmenti{position:relative;display:flex;gap:6px}
    .chip,.segmenti span{position:relative;display:flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;border:1px solid var(--line);font-size:0.75rem}
    .chip i{width:7px;height:7px;border-radius:50%}
    em{position:absolute;inset:-1px;border-radius:inherit;box-shadow:inset 0 0 0 2px var(--accento)}
    .segmenti span{flex:1;justify-content:center}
    .btn{position:relative;align-self:stretch;padding:9px;border-radius:999px;text-align:center;font-size:0.8125rem;font-weight:650;
         background:var(--accento);color:var(--su-accento)}
    .btn.piccolo{align-self:flex-start;padding:6px 16px}
    .dito{position:absolute;left:calc(50% - 14px);top:calc(50% - 14px);width:28px;height:28px;border-radius:50%;opacity:0;
          background:color-mix(in srgb,var(--ink) 40%,transparent);pointer-events:none}
    .ok{align-self:center;color:var(--pos);font-size:0.75rem;font-weight:650}
    .nota{font-size:0.8125rem}
    .switch{position:relative;margin-left:auto;width:36px;height:20px;border-radius:10px;background:var(--line)}
    .switch em{inset:0;box-shadow:none;background:var(--accento)}
    .switch > span{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transform:translateX(16px)}
    .foglio{position:absolute;inset:auto 0 0;padding:14px 16px 16px;display:flex;flex-direction:column;gap:8px;font-size:0.875rem;
            background:var(--card);border-top:1px solid var(--line);border-radius:18px 18px 0 0;box-shadow:0 -10px 24px -18px var(--ombra)}
    .telefoni{position:relative;display:flex;justify-content:space-between;padding:4px 6px}
    .tel{width:78px;height:104px;box-sizing:border-box;padding:10px 8px;display:flex;flex-direction:column;align-items:center;gap:7px;
         border:2px solid var(--line);border-radius:16px}
    .avatar{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:0.6875rem;font-weight:700;
            background:var(--accento);color:var(--su-accento)}
    .avatar.alt{background:var(--cat-4);color:#fff}
    .linea{width:100%;height:6px;border-radius:3px;background:var(--line)}
    .linea.corta{width:65%}
    .link{position:absolute;left:4px;top:40px;padding:4px 8px;border-radius:999px;font-size:0.6875rem;font-weight:650;white-space:nowrap;
          background:var(--card);border:1px solid var(--accento);color:var(--accento)}
    .mese{position:relative;padding-top:8px;border-top:1px solid var(--line);font-weight:600}
    .ora{padding:1px 6px;border-radius:999px;background:var(--line);color:var(--muted);font-size:0.625rem;font-weight:600}
    .dettaglio{display:flex;flex-direction:column;gap:4px;margin:-2px 0 2px;padding:8px 10px;border-radius:10px;
               background:var(--field,var(--bg));color:var(--muted);font-size:0.75rem}
    .dettaglio span{display:flex;justify-content:space-between}
    .dettaglio b{font-weight:650;color:var(--ink)}
    .dettaglio b.pos{color:var(--pos)}
  `],
})
export class ScenaIntroComponent {
  scena = input.required<Scena>();
  /** Nome dell'altra persona nelle scene di Insieme. */
  altro = input('Alex');


  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    // Ogni elemento con data-a parte insieme agli altri e gira all'infinito; il cambio di passo ricrea la scena
    afterNextRender(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      for (const el of this.host.nativeElement.querySelectorAll<HTMLElement>('[data-a]')) {
        const [tipo, p, q] = el.dataset['a']!.split(' ');
        // La scena intera si dissolve alla fine del giro, così il salto all'inizio non si vede
        const kf = tipo === 'scena'
          ? [{ opacity: 0 }, { opacity: 1, offset: .04 }, { opacity: 1, offset: .94 }, { opacity: 0 }]
          : keyframe(tipo, +p, q ? +q : undefined);
        el.animate(kf, { duration: GIRO, iterations: Infinity });
      }
    });
  }
}
