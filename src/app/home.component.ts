import { Component, computed, inject, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { meseDi, speseDelMese, statoInsieme } from './dati';
import { PeriodoService } from './periodo.service';
import { numeroAnimato } from './anima';
import { MarchioComponent } from './marchio.component';
import { PallinaComponent } from './pallina.component';
import { StellineComponent } from './stelline.component';
import { NeveComponent } from './neve.component';
import { MonetaOroComponent } from './moneta-oro.component';
import { faseFeste, periodoDelleFeste, salutoDelGiorno } from './feste';
import { numeroNovita } from './novita-insieme';

import { modalita, nomePartner, nomeUtente, salvaNomeUtente } from './utente';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [DecimalPipe, MarchioComponent, PallinaComponent, StellineComponent, NeveComponent, MonetaOroComponent],
  template: `
    <div class="page">

      <!-- BENVENUTO: card chiara con bagliori colorati che si muovono lentamente -->
      <section class="card hero fade">
        <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
        <app-neve />
        <!-- Marchio in filigrana: grande, tenue, a destra accanto al numero, tagliato dal bordo.
             Durante le feste la sua moneta lascia il posto alla pallina appesa a un filo (Natale)
             e poi alla moneta d'oro che fa due giri all'apertura (Capodanno). -->
        <app-marchio class="filigrana" animato [senzaMoneta]="feste()" [oro]="feste()" aria-hidden="true" />
        @if (fase() === 'natale') { <app-pallina /> }
        @if (fase() === 'capodanno') { <app-moneta-oro /> }

        <div class="corpo">
          <!-- Data in prima riga, saluto sotto -->
          <div class="intesta">
            <span class="data">{{ dataOggi() }}</span>
            @if (nome()) { <span class="saluto">{{ saluto() }}, {{ nome() }}</span> }
          </div>

          @if (oggi().stato === 'senza-entrate') {
            <!-- Mese senza entrate: l'invito a impostarle apre la pagina Mese -->
            <button type="button" class="oggi senza-entrate" (click)="mostraMese.emit()">
              <h1 class="num">Imposta le entrate</h1>
              <span class="riga-oggi">{{ oggi().testo }}</span>
            </button>
          } @else {
            <!-- RESIDUO: al posto del saluto, quanto resta del budget del mese; sotto, la quota al giorno -->
            <div class="oggi" [class]="oggi().stato">
              <h1 class="num">
                @if (residuo() < 0) { − € {{ residuoAssAnim() | number: '1.0-0' }} }
                @else { € {{ residuoAssAnim() | number: '1.0-0' }}<small> disponibili</small> }
              </h1>
              <span class="riga-oggi">{{ oggi().testo }}</span>
              <!-- Quanto si è speso oggi: verde entro la quota del giorno, rosso se la si supera -->
              @if (oggi().stato === 'ok' || oggi().stato === 'veloce') {
                <span class="speso-oggi" [class.oltre]="spesoOggi() > quotaGiorno()">
                  @if (spesoOggi() > 0) { Oggi hai speso <b class="num">€ {{ spesoOggi() | number: '1.0-0' }}</b>
                    <!-- Se si sfora, si ricorda anche la quota del giorno -->
                    @if (spesoOggi() > quotaGiorno()) { su <b class="num quota">€ {{ quotaGiorno() | number: '1.0-0' }}</b> } }
                  @else { Oggi non hai ancora speso niente }
                </span>
              }
            </div>

            <!-- BUDGET DEL MESE: quanto se ne è usato. Toccando si apre il Mese. -->
            <button type="button" class="disponibile" (click)="mostraMese.emit()">
              <span class="disp-riga">
                <!-- Se si spende troppo in fretta, al posto del titolo compare l'avviso -->
                <span class="disp-etichetta" [class.avviso]="oggi().avviso">{{ oggi().avviso || 'Budget di ' + soloMese() }}</span>
                <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
              </span>
              <span class="barra" [class.attenzione]="livello() === 'attenzione'" [class.oltre]="livello() === 'oltre'" role="meter" [attr.aria-valuenow]="usato()" aria-valuemin="0" aria-valuemax="100"
                    [attr.aria-label]="'Budget usato al ' + (usato() | number: '1.0-0') + '%'">
                <span [style.width.%]="usato()"></span>
              </span>
              <span class="disp-nota">Hai speso € {{ variabili() | number: '1.0-0' }} su € {{ budget() | number: '1.0-0' }} di budget</span>
            </button>
          }
        </div>

        @if (!nome()) {
          <div class="chiedi-nome">
            <input #n placeholder="Come ti chiami?" aria-label="Il tuo nome" (keyup.enter)="salvaNome(n.value)" />
            <button type="button" (click)="salvaNome(n.value)">Continua</button>
          </div>
        }
      </section>

      <!-- INSIEME: chi deve quanto all'altra persona; compare solo se si usano le spese in comune -->
      <!-- In Solo Mese niente Insieme (le spese in comune restano nei dati) -->
      @if (insieme().usato && modalita() !== 'mese') {
        <button type="button" class="card insieme fade" style="animation-delay:.06s" (click)="apriInsieme.emit()"
                [style.--c]="insieme().saldo > 0 ? 'var(--pos)' : insieme().saldo < 0 ? 'var(--neg)' : 'var(--accento)'">
          <span class="ins-icona" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6" /></svg>
          </span>
          <span class="ins-testo">
            <small>Spese in comune@if (novita()) { <b class="ins-nuove">{{ novita() === 1 ? '1 nuova' : novita() + ' nuove' }}</b> }</small>
            <span>
              @if (insieme().saldo > 0) { {{ altro() }} ti deve }
              @else if (insieme().saldo < 0) { Devi a {{ altro() }} }
              @else { In pari con {{ altro() }} }
            </span>
          </span>
          @if (insieme().saldo !== 0) {
            <b class="num ins-cifra">€ {{ saldoInsiemeAnim() | number: '1.2-2' }}</b>
          } @else {
            <b class="ins-cifra ok" aria-hidden="true">✓</b>
          }
          <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
        </button>
      }

      <button class="aggiungi fade" style="animation-delay:.12s" type="button" (click)="aggiungi.emit()">
        <span class="piu" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12" /></svg></span>
        Aggiungi spesa
        <app-stelline />
      </button>

      <!-- Firma in fondo allo schermo: logo piccolo e motto scritto a pennello. Durante le feste, al posto del logo,
           un alberello di Natale (abete, stella d'oro, tre palline rosse) e poi, a Capodanno, due flûte che all'apertura
           si avvicinano e brindano con un piccolo lampo d'oro -->
      <footer class="firma fade" style="animation-delay:.18s">
        @if (fase() === 'capodanno') {
          <svg class="flute" viewBox="0 0 24 24" aria-hidden="true">
            <g class="sx"><path class="calice" d="M4.6 3h4.8l-.4 6.2a2 2 0 0 1-4 0z" /><path class="gambo" d="M7 11.2v7.3M4.8 19h4.4" /></g>
            <g class="dx"><path class="calice" d="M14.6 3h4.8l-.4 6.2a2 2 0 0 1-4 0z" /><path class="gambo" d="M17 11.2v7.3M14.8 19h4.4" /></g>
            <path class="tin" d="M12 -1.6l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z" />
          </svg>
        } @else if (fase() === 'natale') {
          <svg class="alberello" viewBox="0 0 24 24" aria-hidden="true">
            <path class="ramo" d="M12 4.6 7.4 10.8h2.1L6 15.8h2.4L5 20.8h14l-3.4-5h2.4l-3.5-5h2.1z" />
            <rect class="tronco" x="10.8" y="20.8" width="2.4" height="2.6" rx=".5" />
            <circle class="palla" cx="13.1" cy="12.4" r=".95" /><circle class="palla" cx="9.9" cy="16.9" r=".95" />
            <circle class="palla" cx="14.6" cy="18.6" r=".95" />
            <path class="stella" d="m12 .6 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2L8.8 2.9l2.2-.3z" />
          </svg>
        } @else {
          <app-marchio aria-hidden="true" />
        }
        <span>Se non quadra, Quadra</span>
      </footer>
    </div>`,
  styles: [`
    /* La pagina riempie lo schermo sotto il menu (~76px), così la firma resta in basso */
    .page{gap:16px;box-sizing:border-box;padding-bottom:20px;
          min-height:calc(100dvh - 76px - env(safe-area-inset-top) - env(safe-area-inset-bottom))}
    .firma{margin-top:auto;padding-top:12px;display:flex;align-items:center;justify-content:center;gap:8px;color:var(--muted)}
    .firma app-marchio{font-size:16px}
    .alberello{width:18px;height:18px;stroke:none;margin-top:-3px}
    .alberello .ramo{fill:light-dark(#1f4a35,#3f8a63)}
    .alberello .tronco{fill:light-dark(#7a4a2a,#a0683e)}
    .alberello .palla{fill:light-dark(#b0232f,#e0505c)}
    .alberello .stella{fill:var(--oro)}
    .flute{width:22px;height:22px;stroke:none;margin-top:-3px;overflow:visible}
    .flute .calice{fill:var(--oro)}
    .flute .gambo{fill:none;stroke:var(--argento,var(--muted));stroke-width:1.3}
    .flute g{transform-box:view-box;animation:1.1s cubic-bezier(.3,.8,.4,1) .8s both}
    .flute .sx{transform-origin:7px 19px;transform:rotate(9deg);animation-name:flute-sx}
    .flute .dx{transform-origin:17px 19px;transform:rotate(-9deg);animation-name:flute-dx}
    .flute .tin{fill:var(--oro);transform-box:fill-box;transform-origin:center;opacity:0;animation:tin-flute 1.2s ease-out 1.35s both}
    @keyframes flute-sx{0%{transform:translateX(-2.5px) rotate(0)}55%{transform:translateX(0) rotate(10.5deg)}72%{transform:rotate(8deg)}100%{transform:rotate(9deg)}}
    @keyframes flute-dx{0%{transform:translateX(2.5px) rotate(0)}55%{transform:translateX(0) rotate(-10.5deg)}72%{transform:rotate(-8deg)}100%{transform:rotate(-9deg)}}
    @keyframes tin-flute{0%{opacity:0;transform:scale(.2)}30%{opacity:1;transform:scale(1.25)}100%{opacity:0;transform:scale(1.7)}}
    .firma span{font-family:'Zen Kurenaido',cursive;font-size:0.9375rem;line-height:1.2}
    .card{background:var(--card);border-radius:22px;box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .neg{color:var(--neg)}
    svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}

    /* ---------- BENVENUTO ---------- */
    /* Più alta, in proporzione allo schermo: data in alto, budget in fondo, cifra a metà tra i due */
    .hero{position:relative;overflow:hidden;isolation:isolate;padding:18px;display:flex;flex-direction:column;gap:16px;
          min-height:clamp(280px,42svh,400px)}

    .filigrana{position:absolute;z-index:0;right:-56px;top:12px;font-size:220px;opacity:.11;transform:rotate(-12deg);pointer-events:none}
    /* Durante la schermata di avvio la filigrana resta spenta: si disegna quando la Home diventa visibile */
    :host-context(html.in-avvio) .filigrana{display:none}
    .intesta{display:flex;flex-direction:column;gap:2px;min-width:0}
    .saluto{font-size:1.0625rem;font-weight:600;letter-spacing:-.01em;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .data{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:0.75rem;font-weight:550;letter-spacing:.04em;text-transform:capitalize;color:var(--muted)}

    .corpo{flex:1;display:flex;flex-direction:column;gap:16px}
    /* Budget residuo: cifra grande, al posto del saluto */
    .oggi{display:flex;flex-direction:column;align-items:flex-start;gap:4px;margin-block:auto;color:var(--ink)}
    /* Cifra grande: riempie la card, un po' più piccola sui telefoni stretti */
    .oggi h1{margin:0;font-size:clamp(44px,14vw,56px);font-weight:700;letter-spacing:-.04em;line-height:1.05}
    .oggi h1 small{font-size:1.25rem;font-weight:550;letter-spacing:-.01em;color:var(--muted)}
    .riga-oggi{font-size:0.875rem;color:var(--muted)}
    .speso-oggi{font-size:0.875rem;color:var(--muted)}
    .speso-oggi b{font-weight:700;color:var(--pos)}
    .speso-oggi.oltre b{color:var(--neg)}
    /* La quota del giorno resta come il testo intorno: risalta solo quanto si è speso */
    .speso-oggi b.quota{color:inherit;font-weight:inherit}
    .oggi.sforato .riga-oggi,.oggi.sforato h1{color:var(--neg)}
    .oggi.senza-entrate h1{font-size:1.875rem}
    /* Senza entrate l'invito è un bottone che apre il Mese */
    button.oggi{padding:0;border:none;background:none;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .oggi.senza-entrate .riga-oggi::after{content:' →'}

    /* Budget disponibile: riquadro di vetro smerigliato, toccando si apre il Mese */
    .disponibile{display:flex;flex-direction:column;gap:8px;width:100%;padding:12px 14px;border:none;border-radius:16px;
                 font:inherit;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent;
                 background:color-mix(in srgb,var(--card) 60%,transparent);box-shadow:inset 0 0 0 1px var(--line);
                 backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:transform .12s}
    .disponibile:active{transform:scale(.985)}
    .disp-riga{display:flex;align-items:center;gap:10px}
    .disp-etichetta{flex:1;font-size:0.8125rem;color:var(--muted);min-width:0}
    .disp-etichetta.avviso{color:var(--neg)}
    .disponibile .chev{flex:none;width:16px;height:16px;margin-right:-4px;color:var(--muted);stroke-width:2.2}
    .barra{display:block;height:6px;border-radius:999px;background:color-mix(in srgb,var(--ink) 9%,transparent);overflow:hidden}
    .barra > span{display:block;height:100%;border-radius:inherit;background:var(--pos);transition:width .8s cubic-bezier(.2,.8,.3,1),background .45s}
    /* Barra verde sotto l'80% del budget, arancione dall'80%, rossa dal 90% */
    .barra.attenzione > span{background:var(--avviso)}
    .barra.oltre > span{background:var(--neg)}
    .disp-nota{font-size:0.75rem;color:var(--muted)}

    .chiedi-nome{display:flex;gap:8px;padding:5px;border-radius:16px;background:color-mix(in srgb,var(--card) 70%,transparent);box-shadow:inset 0 0 0 1px var(--line)}
    .chiedi-nome:focus-within{box-shadow:inset 0 0 0 1.5px var(--ink)}
    .chiedi-nome input{flex:1;min-width:0;border:none;outline:none;background:transparent;color:var(--ink);font:inherit;font-size:1rem;padding:8px 10px}
    .chiedi-nome input::placeholder{color:var(--muted)}
    .chiedi-nome button{border:none;border-radius:12px;background:var(--accento);color:var(--su-accento);font:inherit;font-weight:600;font-size:0.8125rem;padding:0 16px;cursor:pointer}

    /* ---------- AGGIUNGI ---------- */
    /* Riquadro tratteggiato con una velatura tenue del colore del tema; testo nell'inchiostro, leggibile con ogni tema */
    .aggiungi{position:relative;display:flex;align-items:center;justify-content:center;gap:10px;height:52px;border-radius:22px;cursor:pointer;
              border:1.5px dashed color-mix(in srgb,var(--accento) 65%,transparent);
              background:color-mix(in srgb,var(--accento) 24%,transparent);
              box-shadow:0 3px 6px -1px var(--ombra),0 12px 26px -5px var(--ombra);
              color:var(--ink);font:inherit;font-size:0.9375rem;font-weight:600;letter-spacing:-.01em;
              transition:transform .12s,border-color .2s,background .2s;-webkit-tap-highlight-color:transparent}
    .aggiungi:hover,.aggiungi:active{border-color:color-mix(in srgb,var(--accento) 90%,transparent);
                                     background:color-mix(in srgb,var(--accento) 30%,transparent)}
    .aggiungi:active{transform:scale(.985)}
    .piu{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:color-mix(in srgb,var(--accento) 34%,transparent)}
    .piu svg{width:15px;height:15px;stroke-width:2.4}

    /* ---------- INSIEME ---------- */
    .insieme{display:flex;align-items:center;gap:12px;width:100%;padding:13px 14px 13px 13px;border:none;font:inherit;color:var(--ink);
             text-align:left;cursor:pointer;background:color-mix(in srgb,var(--c) 6%,var(--card));
             box-shadow:0 0 0 1px color-mix(in srgb,var(--c) 20%,var(--line)),0 4px 14px -10px var(--ombra);
             transition:background .45s,box-shadow .45s,transform .12s;-webkit-tap-highlight-color:transparent}
    .insieme:active{transform:scale(.985)}
    .ins-icona{display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:13px;color:var(--c);
               background:color-mix(in srgb,var(--c) 14%,transparent)}
    .ins-icona svg{width:19px;height:19px}
    .ins-testo{flex:1;display:flex;flex-direction:column;min-width:0}
    .ins-testo small{font-size:0.6875rem;color:var(--muted)}
    .ins-nuove{margin-left:7px;font-weight:700;font-size:0.625rem;padding:0 6px;border-radius:999px;color:var(--su-accento);background:var(--accento)}
    .ins-testo span{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ins-cifra{flex:none;font-size:1.0625rem;font-weight:700;letter-spacing:-.02em;color:var(--c)}
    .ins-cifra.ok{font-size:1rem}
    .insieme .chev{flex:none;width:16px;height:16px;color:var(--muted);stroke-width:2.2}

    /* Feste: l'ensō si dipinge d'oro e più visibile, poi torna tenue come sempre */
    .filigrana.oro{animation:filigrana-oro 4.2s ease-in-out both}
    @keyframes filigrana-oro{0%,58%{opacity:.5}100%{opacity:.11}}

    @media (prefers-reduced-motion:reduce){
      .barra > span,.disponibile,.aggiungi{transition:none}
      .filigrana.oro,.flute g,.flute .tin{animation:none}
    }
  `],
})
export class HomeComponent {
  aggiungi = output<void>();
  periodo = inject(PeriodoService);
  mostraMese = output<void>();
  apriInsieme = output<void>();

  /** Saldo con l'altra persona, per la card "Spese in comune". */
  insieme = computed(() => statoInsieme(this.periodo.oggi()));
  saldoInsiemeAnim = numeroAnimato(computed(() => Math.abs(this.insieme().saldo)));
  altro = computed(() => nomePartner() || 'Partner');
  modalita = modalita;
  /** Spese in comune aggiunte dall'altra persona e non ancora viste. */
  novita = numeroNovita;
  private chiave = this.periodo.meseCorrente;

  /** Dall'8 dicembre al 6 gennaio la Home ha i decori delle feste. */
  feste = computed(() => periodoDelleFeste(this.periodo.oggiFeste()));
  /** Natale (pallina, alberello) fino al 30 dicembre, poi Capodanno (moneta d'oro, flûte). */
  fase = computed(() => faseFeste(this.periodo.oggiFeste()));
  /** "Buon anno" il 1° gennaio, altrimenti il saluto per l'ora. */
  saluto = computed(() => salutoDelGiorno(this.periodo.oggiFeste(), this.periodo.saluto()));

  dataOggi = computed(() => new Date(this.periodo.oggi() + 'T12:00')
    .toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));
  /** Solo il nome del mese corrente (es. "dicembre"), per il riquadro del budget. */
  soloMese = computed(() =>
    new Date(this.chiave() + '-01T12:00').toLocaleDateString('it-IT', { month: 'long' }));

  nome = nomeUtente;

  spese = computed(() => speseDelMese(this.chiave()));
  mese = computed(() => meseDi(this.chiave()));

  variabili = computed(() => this.spese().reduce((s, x) => s + x.importo, 0));
  entrate = computed(() => this.mese().entrate);
  budget = computed(() => this.entrate() - this.mese().speseFisse - this.mese().risparmio);
  residuo = computed(() => this.budget() - this.variabili());
  usato = computed(() => this.budget() > 0 ? Math.min(100, (this.variabili() / this.budget()) * 100) : (this.variabili() > 0 ? 100 : 0));
  /** Residuo in valore assoluto (il segno meno lo mette il template), animato. */
  residuoAssAnim = numeroAnimato(computed(() => Math.abs(this.residuo())), 900);
  /** Colore di barra e cifra del budget: arancione dall'80% usato, rosso dal 90% (o se si è sforato). */
  livello = computed<'ok' | 'attenzione' | 'oltre'>(() =>
    this.usato() >= 90 || this.residuo() < 0 ? 'oltre' : this.usato() >= 80 ? 'attenzione' : 'ok');

  /** Giorni del mese corrente: totali e rimasti (oggi compreso). */
  private giorni = computed(() => {
    const oggi = new Date(this.periodo.oggi() + 'T12:00');
    const totali = new Date(oggi.getFullYear(), oggi.getMonth() + 1, 0).getDate();
    return { totali, rimasti: totali - oggi.getDate() + 1, passati: oggi.getDate() };
  });

  /** Spese variabili di oggi. */
  spesoOggi = computed(() => {
    const oggi = this.periodo.oggi();
    return this.spese().reduce((s, x) => (x.data === oggi ? s + x.importo : s), 0);
  });
  /**
   * Quota al giorno calcolata a inizio giornata (le spese di oggi non la abbassano): così resta
   * ferma durante il giorno e si può confrontare con quanto si è speso oggi.
   */
  quotaGiorno = computed(() => (this.residuo() + this.spesoOggi()) / this.giorni().rimasti);

  /**
   * Cosa mostrare in cima alla Home: la cifra grande è il budget residuo del mese, la riga sotto
   * cambia secondo lo stato:
   * - senza-entrate: il mese non ha ancora le entrate, quindi non c'è un budget;
   * - sforato: il budget è finito (la cifra grande, in rosso, è quanto si è andati oltre);
   * - veloce: come ok, ma se ne è usato molto più di quanto è passato del mese: l'avviso va nel
   *   riquadro del budget, al posto del titolo;
   * - ok: in linea, con la quota che si può spendere al giorno.
   */
  oggi = computed(() => {
    const { totali, rimasti, passati } = this.giorni();
    const euro = (n: number) => '€ ' + Math.round(n).toLocaleString('it-IT');
    if (!this.entrate()) return { stato: 'senza-entrate', testo: 'per sapere quanto puoi spendere', avviso: '' };
    if (this.residuo() <= 0) return { stato: 'sforato', avviso: '',
      testo: this.residuo() < 0 ? `oltre il budget di ${this.soloMese()}` : 'Hai usato tutto il budget del mese' };
    const trascorso = (passati / totali) * 100;
    const veloce = this.usato() >= 30 && this.usato() > trascorso + 15;
    const alGiorno = euro(this.quotaGiorno());
    // Se oggi si è già superata la quota, si dice quanto resta al giorno da domani
    const superata = rimasti > 1 && this.spesoOggi() > this.quotaGiorno();
    const testo = rimasti === 1 ? 'da spendere oggi, ultimo giorno del mese'
      : superata ? `da domani circa ${euro(this.residuo() / (rimasti - 1))} al giorno`
      : `circa ${alGiorno} al giorno per i prossimi ${rimasti} giorni`;
    return { stato: veloce ? 'veloce' : 'ok', testo,
      avviso: veloce ? `Hai usato il ${Math.round(this.usato())}% del budget, siamo al ${Math.round(trascorso)}% del mese` : '' };
  });

  salvaNome(v: string) {
    const n = v.trim();
    if (n) salvaNomeUtente(n);
  }
}
