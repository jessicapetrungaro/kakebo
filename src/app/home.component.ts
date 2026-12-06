import { Component, computed, inject, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { db, speseDelMese, statoInsieme } from './db';
import { Spesa, dataBreve, meseVuoto, nomeMese } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService, liveSignal } from './periodo.service';
import { numeroAnimato } from './anima';
import { MarchioComponent } from './marchio.component';

import { CHIAVI_LOCALI, nomePartner, nomeUtente, salvaNomeUtente } from './utente';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [DecimalPipe, MarchioComponent],
  template: `
    <div class="page">

      <!-- BENVENUTO: card chiara con bagliori colorati che si muovono lentamente -->
      <section class="card hero fade">
        <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
        <!-- Marchio in filigrana: grande, tenue, a destra accanto al numero, tagliato dal bordo -->
        <app-marchio class="filigrana" animato aria-hidden="true" />

        <div class="riga-alta">
          <div class="sinistra">
            <button type="button" class="ingranaggio" aria-label="Impostazioni" title="Impostazioni" (click)="impostazioni.emit()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" /></svg>
            </button>
          </div>
          <div class="switch" role="group" aria-label="Periodo di entrate e uscite">
            <span class="thumb" [class.destra]="vista() === 'totale'"></span>
            <button type="button" [class.on]="vista() === 'mese'" [attr.aria-pressed]="vista() === 'mese'" (click)="scegliPeriodo('mese')">Mese</button>
            <button type="button" [class.on]="vista() === 'totale'" [attr.aria-pressed]="vista() === 'totale'" (click)="scegliPeriodo('totale')">Totale</button>
          </div>
        </div>

        <div class="corpo">
          <span class="data">{{ dataOggi() }}@if (nome()) { · {{ periodo.saluto() }}, {{ nome() }} }</span>

          <!-- OGGI: al posto del saluto, quanto si può spendere al giorno da qui a fine mese. Toccando si apre il Mese. -->
          <button type="button" class="oggi" [class]="oggi().stato" (click)="mostraMese.emit()">
            <h1 class="num">
              @switch (oggi().stato) {
                @case ('senza-entrate') { Imposta le entrate }
                @case ('sforato') { − € {{ alGiornoAnim() | number: '1.0-0' }} }
                @default { € {{ alGiornoAnim() | number: '1.0-0' }}<small> al giorno</small> }
              }
            </h1>
            <span class="riga-oggi">{{ oggi().testo }}</span>
          </button>

          <!-- Toccare le cifre alterna Mese/Totale; il @for rilancia l'animazione a ogni cambio -->
          <button type="button" class="cifre" (click)="scegliPeriodo(vista() === 'mese' ? 'totale' : 'mese')"
                  [attr.aria-label]="'Mostra ' + (vista() === 'mese' ? 'totale' : 'mese')">
            @for (v of [vista()]; track v) {
              <span class="blocco" [class.da-destra]="v === 'totale'">
                <span class="voce">
                  <span class="etichetta">Entrate
                    <i class="badge su"><svg viewBox="0 0 24 24"><path d="M12 18V6M7 11l5-5 5 5" /></svg></i>
                  </span>
                  <span class="val num">€ {{ entrateAnim() | number: '1.0-0' }}</span>
                </span>
                <span class="voce">
                  <span class="etichetta">Uscite
                    <i class="badge giu"><svg viewBox="0 0 24 24"><path d="M12 6v12M7 13l5 5 5-5" /></svg></i>
                  </span>
                  <span class="val num">€ {{ usciteAnim() | number: '1.0-0' }}</span>
                </span>
                <span class="voce">
                  <span class="etichetta">Ricavi
                    <i class="badge uguale" [class.meno]="ioRicavi() < 0"><svg viewBox="0 0 24 24"><path d="M6 9.5h12M6 14.5h12" /></svg></i>
                  </span>
                  <span class="val num" [class.neg]="ioRicavi() < 0">€ {{ ricaviAnim() | number: '1.0-0' }}</span>
                </span>
              </span>
            }
          </button>
        </div>

        @if (!nome()) {
          <div class="chiedi-nome">
            <input #n placeholder="Come ti chiami?" aria-label="Il tuo nome" (keyup.enter)="salvaNome(n.value)" />
            <button type="button" (click)="salvaNome(n.value)">Continua</button>
          </div>
        }
      </section>

      <button class="aggiungi fade" style="animation-delay:.06s" type="button" (click)="aggiungi.emit()">
        <span class="piu" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12" /></svg></span>
        Aggiungi spesa
      </button>

      <!-- BUDGET: card tinta di verde, o di rosso se si è sforato -->
      <section class="card budget fade" style="animation-delay:.12s" [style.--c]="residuo() < 0 ? 'var(--neg)' : 'var(--pos)'">
        <span class="bagliore" aria-hidden="true"></span>
        <div class="testa">
          <span class="label">Budget residuo</span>
          <span class="mese">{{ nomeMese() }}</span>
        </div>
        <span class="big num" [class.neg]="residuo() < 0">€ {{ residuoAnim() | number: '1.2-2' }}</span>
        <div class="meter" [class.oltre]="residuo() < 0" role="meter" [attr.aria-valuenow]="usato()" aria-valuemin="0" aria-valuemax="100"
             [attr.aria-label]="'Budget usato al ' + (usato() | number: '1.0-0') + '%'">
          <div [style.width.%]="usato()"></div>
        </div>
        <span class="sub">
          € {{ variabili() | number: '1.2-2' }} spesi
          @if (budget() > 0) { · {{ usato() | number: '1.0-0' }}% del budget }
        </span>

        <!-- Striscia compatta con le altre voci del mese -->
        <div class="striscia">
          <span><small>Fisse</small><b class="num">€ {{ mese().speseFisse | number: '1.0-0' }}</b></span>
          <span><small>Risparmio</small><b class="num">€ {{ mese().risparmio | number: '1.0-0' }}</b></span>
          <span><small>Budget</small><b class="num" [class.neg]="budget() < 0">€ {{ budget() | number: '1.0-0' }}</b></span>
        </div>
      </section>

      <!-- INSIEME: chi deve quanto all'altra persona; compare solo se si usano le spese in comune -->
      @if (insieme().usato) {
        <button type="button" class="card insieme fade" style="animation-delay:.18s" (click)="apriInsieme.emit()"
                [style.--c]="insieme().saldo > 0 ? 'var(--pos)' : insieme().saldo < 0 ? 'var(--neg)' : 'var(--accento)'">
          <span class="ins-icona" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6" /></svg>
          </span>
          <span class="ins-testo">
            <small>Spese in comune</small>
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

      <!-- ULTIME SPESE -->
      <section class="sezione fade" style="animation-delay:.24s">
        <div class="titolo-blocco">
          <span class="label">Ultime spese</span>
          @if (ultime().length) {
            <button type="button" class="link" (click)="vediTutte()">Vedi tutte</button>
          }
        </div>
        <div class="card lista">
          @for (s of ultime(); track s.id) {
            <div class="spesa" [style.--c]="cat.colore(s.categoria)">
              <i class="pallino"></i>
              <span class="testo">
                <span class="titolo">{{ s.nota || cat.get(s.categoria)?.nome || 'Spesa' }}</span>
                <small>@if (s.condivisa) { <i class="tag">{{ s.daAltro ? 'Aggiunta da ' + altro() : s.condivisa.divisione === 'tutta' ? 'Pagata da ' + altro() : 'In comune' }}</i> }{{ quando(s.data) }}@if (s.rata) { · rata {{ s.rata.n }}/{{ s.rata.di }} }@if (s.nota) { · {{ cat.get(s.categoria)?.nome }} }</small>
              </span>
              <span class="num imp">€ {{ s.importo | number: '1.2-2' }}</span>
            </div>
          } @empty {
            <div class="vuota"><app-marchio class="segno-vuoto" aria-hidden="true" />Ancora nessuna spesa: inizia da “Aggiungi spesa”.</div>
          }
        </div>
      </section>
    </div>`,
  styles: [`
    .page{gap:16px}
    .card{background:var(--card);border-radius:22px;box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .neg{color:var(--neg)}
    svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}

    /* ---------- BENVENUTO ---------- */
    .hero{position:relative;overflow:hidden;isolation:isolate;padding:18px;display:flex;flex-direction:column;gap:16px}
    .aurora{position:absolute;inset:0;z-index:-1;filter:blur(44px);opacity:.22}
    .aurora i{position:absolute;width:62%;aspect-ratio:1;border-radius:50%}
    .aurora i:nth-child(1){background:var(--aurora-1);top:-45%;left:-15%;animation:deriva1 18s ease-in-out infinite alternate}
    .aurora i:nth-child(2){background:var(--aurora-2);bottom:-55%;right:-12%;animation:deriva2 22s ease-in-out infinite alternate}
    .aurora i:nth-child(3){background:var(--aurora-3);top:15%;left:40%;width:42%;opacity:.7;animation:deriva3 26s ease-in-out infinite alternate}
    @keyframes deriva1{to{transform:translate(28%,18%) scale(1.15)}}
    @keyframes deriva2{to{transform:translate(-24%,-14%) scale(.9)}}
    @keyframes deriva3{to{transform:translate(-30%,22%) scale(1.25)}}

    .riga-alta{display:flex;justify-content:space-between;align-items:center;gap:12px}
    .sinistra{display:flex;align-items:center;gap:10px;min-width:0}
    /* Ingranaggio delle Impostazioni: stesso vetro smerigliato dello switch Mese/Totale */
    .ingranaggio{display:grid;place-items:center;flex:none;width:34px;height:34px;padding:0;border:none;border-radius:50%;cursor:pointer;
                 color:var(--ink);background:color-mix(in srgb,var(--card) 60%,transparent);box-shadow:inset 0 0 0 1px var(--line);
                 backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:transform .15s;-webkit-tap-highlight-color:transparent}
    .ingranaggio svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;
                     transition:transform .5s cubic-bezier(.34,1.3,.5,1)}
    .ingranaggio:active{transform:scale(.9)}
    .ingranaggio:active svg,.ingranaggio:hover svg{transform:rotate(60deg)}
    .filigrana{position:absolute;z-index:-1;right:-34px;top:52px;font-size:150px;opacity:.11;transform:rotate(-12deg);pointer-events:none}
    /* Durante la schermata di avvio la filigrana resta spenta: si disegna quando la Home diventa visibile */
    :host-context(html.in-avvio) .filigrana{display:none}
    .data{margin-bottom:-10px;font-size:12px;font-weight:550;letter-spacing:.04em;text-transform:capitalize;color:var(--muted)}

    .switch{position:relative;display:grid;grid-template-columns:1fr 1fr;padding:3px;border-radius:999px;
            background:color-mix(in srgb,var(--card) 60%,transparent);box-shadow:inset 0 0 0 1px var(--line);
            backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
    .thumb{position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:999px;background:var(--accento);
           transition:transform .4s cubic-bezier(.34,1.45,.5,1)}
    .thumb.destra{transform:translateX(100%)}
    .switch button{position:relative;z-index:1;border:none;background:transparent;font:inherit;font-size:11px;font-weight:650;
                   color:var(--muted);padding:5px 12px;cursor:pointer;transition:color .3s}
    .switch button.on{color:var(--su-accento)}
    .switch button:active{transform:scale(.94)}

    .corpo{display:flex;flex-direction:column;gap:16px}
    /* Cifra del giorno: grande, al posto del saluto */
    .oggi{display:flex;flex-direction:column;align-items:flex-start;gap:4px;margin-top:-4px;padding:0;border:none;background:none;
          font:inherit;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .oggi h1{margin:0;font-size:40px;font-weight:700;letter-spacing:-.04em;line-height:1.05}
    .oggi h1 small{font-size:18px;font-weight:550;letter-spacing:-.01em;color:var(--muted)}
    .riga-oggi{font-size:14px;color:var(--muted)}
    .oggi.veloce .riga-oggi,.oggi.sforato .riga-oggi,.oggi.sforato h1{color:var(--neg)}
    .oggi.senza-entrate h1{font-size:30px}
    .oggi.senza-entrate .riga-oggi::after{content:' →'}

    /* Le tre cifre in riga, in una striscia di vetro */
    .cifre{display:block;width:100%;padding:12px 4px;border:none;border-radius:16px;font:inherit;color:inherit;text-align:left;cursor:pointer;
           background:color-mix(in srgb,var(--card) 60%,transparent);box-shadow:inset 0 0 0 1px var(--line);
           backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);-webkit-tap-highlight-color:transparent;overflow:hidden}
    .cifre:active .blocco{opacity:.6}
    .blocco{display:grid;grid-template-columns:repeat(3,1fr);animation:entraSx .45s cubic-bezier(.2,.8,.3,1) both}
    .blocco.da-destra{animation-name:entraDx}
    .voce{display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0;padding:0 10px;border-left:1px solid var(--line)}
    .voce:first-child{border-left:none}
    .etichetta{display:flex;align-items:center;gap:5px;font-size:9.5px;font-weight:650;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
    .badge{display:grid;place-items:center;flex:none;width:16px;height:16px;border-radius:50%;order:-1}
    .badge svg{width:10px;height:10px;stroke-width:2.6}
    .badge.su{color:var(--pos);background:color-mix(in srgb,var(--pos) 16%,transparent)}
    .badge.giu{color:var(--neg);background:color-mix(in srgb,var(--neg) 16%,transparent)}
    .badge.uguale{color:var(--ink);background:var(--track)}
    .badge.uguale.meno{color:var(--neg);background:color-mix(in srgb,var(--neg) 16%,transparent)}
    .val{max-width:100%;font-size:clamp(14px,4.3vw,18px);font-weight:650;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    @keyframes entraDx{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}
    @keyframes entraSx{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:none}}

    .chiedi-nome{display:flex;gap:8px;padding:5px;border-radius:16px;background:color-mix(in srgb,var(--card) 70%,transparent);box-shadow:inset 0 0 0 1px var(--line)}
    .chiedi-nome:focus-within{box-shadow:inset 0 0 0 1.5px var(--ink)}
    .chiedi-nome input{flex:1;min-width:0;border:none;outline:none;background:transparent;color:var(--ink);font:inherit;padding:8px 10px}
    .chiedi-nome input::placeholder{color:var(--muted)}
    .chiedi-nome button{border:none;border-radius:12px;background:var(--accento);color:var(--su-accento);font:inherit;font-weight:600;font-size:13px;padding:0 16px;cursor:pointer}

    /* ---------- AGGIUNGI ---------- */
    .aggiungi{display:flex;align-items:center;justify-content:center;gap:10px;height:58px;border:none;border-radius:20px;cursor:pointer;
              background:var(--accento);color:var(--su-accento);font:inherit;font-size:16px;font-weight:650;letter-spacing:-.01em;
              box-shadow:var(--accento-ombra);transition:transform .12s}
    .aggiungi:active{transform:scale(.98)}
    .piu{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:color-mix(in srgb,var(--su-accento) 20%,transparent)}
    .piu svg{width:16px;height:16px;stroke-width:2.4}

    /* ---------- BUDGET ---------- */
    .budget{position:relative;overflow:hidden;isolation:isolate;padding:18px;display:flex;flex-direction:column;gap:8px;
            background:color-mix(in srgb,var(--c) 7%,var(--card));
            box-shadow:0 0 0 1px color-mix(in srgb,var(--c) 20%,var(--line)),0 10px 28px -18px color-mix(in srgb,var(--c) 60%,transparent);
            transition:background .45s,box-shadow .45s}
    .bagliore{position:absolute;z-index:-1;width:240px;height:240px;right:-80px;top:-100px;border-radius:50%;
              background:var(--c);opacity:.15;filter:blur(42px);transition:background .45s}
    .testa{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
    .mese{font-size:12px;font-weight:550;color:var(--muted);text-transform:capitalize}
    .big{font-size:46px;font-weight:650;letter-spacing:-.04em;line-height:1.05}
    .meter{height:8px;border-radius:999px;background:color-mix(in srgb,var(--ink) 9%,transparent);overflow:hidden;margin-top:6px}
    .meter > div{height:100%;border-radius:inherit;background:var(--ink);transition:width .8s cubic-bezier(.2,.8,.3,1)}
    .meter.oltre > div{background:var(--neg)}
    .sub{font-size:13px;color:var(--muted)}

    .striscia{display:grid;grid-template-columns:repeat(3,1fr);margin-top:8px;padding-top:12px;
              border-top:1px solid color-mix(in srgb,var(--c) 18%,var(--line))}
    .striscia span{display:flex;flex-direction:column;gap:1px;min-width:0;padding:0 10px;border-left:1px solid color-mix(in srgb,var(--c) 18%,var(--line))}
    .striscia span:first-child{padding-left:0;border-left:none}
    .striscia small{font-size:11px;color:var(--muted)}
    .striscia b{font-size:15px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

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
    .ins-testo small{font-size:11px;color:var(--muted)}
    .ins-testo span{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ins-cifra{flex:none;font-size:17px;font-weight:700;letter-spacing:-.02em;color:var(--c)}
    .ins-cifra.ok{font-size:16px}
    .insieme .chev{flex:none;width:16px;height:16px;color:var(--muted);stroke-width:2.2}

    /* ---------- ULTIME SPESE ---------- */
    .sezione{display:flex;flex-direction:column;gap:10px}
    .titolo-blocco{display:flex;justify-content:space-between;align-items:baseline;padding:0 4px}
    .link{border:none;background:none;padding:0;font:inherit;font-size:12px;font-weight:600;color:var(--ink);cursor:pointer}
    .lista{padding:2px 16px}
    .spesa{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line)}
    .spesa:first-child{border-top:none}
    .pallino{flex:none;width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 18%,transparent)}
    .testo{flex:1;display:flex;flex-direction:column;min-width:0}
    .titolo{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .testo small{color:var(--muted);font-size:12px}
    /* Etichetta "In comune", come nella pagina Mese */
    .tag{font-style:normal;font-weight:600;font-size:10.5px;padding:1px 6px;border-radius:999px;margin-right:6px;color:var(--ink);background:var(--track)}
    .imp{font-weight:600}
    .vuota{display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px 0;font-size:13px;color:var(--muted);text-align:center}
    .segno-vuoto{font-size:40px;opacity:.35}

    @media (prefers-reduced-motion:reduce){
      .aurora i,.blocco{animation:none}
      .thumb,.meter > div,.segmenti span,.budget,.bagliore{transition:none}
    }
  `],
})
export class HomeComponent {
  aggiungi = output<void>();
  mostraMese = output<void>();
  impostazioni = output<void>();
  apriInsieme = output<void>();

  /** Saldo con l'altra persona, per la card "Spese in comune". */
  insieme = toSignal(from(liveQuery(statoInsieme)), { initialValue: { saldo: 0, usato: false } });
  saldoInsiemeAnim = numeroAnimato(computed(() => Math.abs(this.insieme().saldo)));
  altro = computed(() => nomePartner() || 'Partner');
  cat = inject(CategorieService);
  periodo = inject(PeriodoService);
  private chiave = this.periodo.meseCorrente;

  dataOggi = computed(() => new Date(this.periodo.oggi() + 'T12:00')
    .toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));
  nomeMese = computed(() => nomeMese(this.chiave()));

  nome = nomeUtente;

  spese = liveSignal(this.chiave, speseDelMese, [] as Spesa[]);
  mese = liveSignal(this.chiave, async k => (await db.mesi.get(k)) ?? meseVuoto(k), meseVuoto(this.chiave()));

  variabili = computed(() => this.spese().reduce((s, x) => s + x.importo, 0));
  entrate = computed(() => this.mese().entrate);
  uscite = computed(() => this.mese().speseFisse + this.variabili());
  saldo = computed(() => this.entrate() - this.uscite());
  budget = computed(() => this.entrate() - this.mese().speseFisse - this.mese().risparmio);
  residuo = computed(() => this.budget() - this.variabili());
  usato = computed(() => this.budget() > 0 ? Math.min(100, (this.variabili() / this.budget()) * 100) : (this.variabili() > 0 ? 100 : 0));
  residuoAnim = numeroAnimato(this.residuo, 900);

  /** Giorni del mese corrente: totali e rimasti (oggi compreso). */
  private giorni = computed(() => {
    const oggi = new Date(this.periodo.oggi() + 'T12:00');
    const totali = new Date(oggi.getFullYear(), oggi.getMonth() + 1, 0).getDate();
    return { totali, rimasti: totali - oggi.getDate() + 1, passati: oggi.getDate() };
  });

  /**
   * Cosa mostrare in cima alla Home, al posto del saluto:
   * - senza-entrate: il mese non ha ancora le entrate, quindi non c'è un budget da dividere;
   * - sforato: il budget è finito (la cifra grande è quanto si è andati oltre);
   * - veloce: resta budget, ma se ne è usato molto più di quanto è passato del mese;
   * - ok: in linea.
   */
  oggi = computed(() => {
    const { totali, rimasti, passati } = this.giorni();
    const euro = (n: number) => '€ ' + Math.round(n).toLocaleString('it-IT');
    if (!this.entrate()) return { stato: 'senza-entrate', cifra: 0, testo: 'per sapere quanto puoi spendere al giorno' };
    if (this.residuo() <= 0) return { stato: 'sforato', cifra: -this.residuo(),
      testo: this.residuo() < 0 ? `Budget superato di ${euro(-this.residuo())}` : 'Hai usato tutto il budget del mese' };
    const cifra = this.residuo() / rimasti;
    const trascorso = (passati / totali) * 100;
    if (this.usato() >= 30 && this.usato() > trascorso + 15) {
      return { stato: 'veloce', cifra,
        testo: `Hai usato il ${Math.round(this.usato())}% del budget, siamo al ${Math.round(trascorso)}% del mese` };
    }
    return { stato: 'ok', cifra, testo: rimasti === 1 ? 'per oggi, ultimo giorno del mese' : `per i prossimi ${rimasti} giorni` };
  });
  alGiornoAnim = numeroAnimato(computed(() => this.oggi().cifra), 900);

  // ---- Ultime spese (di qualsiasi mese), dalla più recente ----
  // Fino a oggi: le rate dei mesi futuri non sono ancora "spese"
  ultime = liveSignal(this.periodo.oggi,
    oggi => db.spese.where('data').belowOrEqual(oggi).reverse().limit(3).toArray(), [] as Spesa[]);
  quando = (data: string) => {
    if (data === this.periodo.oggi()) return 'Oggi';
    const ieri = new Date(this.periodo.oggi() + 'T12:00');
    ieri.setDate(ieri.getDate() - 1);
    return data === ieri.toLocaleDateString('sv-SE') ? 'Ieri' : dataBreve(data);
  };
  /** Apre la pagina Mese sul mese corrente, dove c'è l'elenco completo. */
  vediTutte() {
    this.periodo.meseSelezionato.set(this.periodo.meseCorrente());
    this.mostraMese.emit();
  }

  // Switch Mese/Totale per entrate e uscite in alto; il totale somma tutti i mesi registrati
  vista = signal<'mese' | 'totale'>(localStorage.getItem(CHIAVI_LOCALI.vista) === 'totale' ? 'totale' : 'mese');
  // Fino al mese corrente compreso: le rate dei mesi futuri non contano ancora
  private totali = liveSignal(this.chiave, async corrente => {
    const fine = corrente + '-31';
    const [mesi, spese] = await Promise.all([
      db.mesi.where('chiave').belowOrEqual(corrente).toArray(),
      db.spese.where('data').belowOrEqual(fine).toArray(),
    ]);
    return {
      entrate: mesi.reduce((s, m) => s + m.entrate, 0),
      uscite: mesi.reduce((s, m) => s + m.speseFisse, 0) + spese.reduce((s, x) => s + x.importo, 0),
    };
  }, { entrate: 0, uscite: 0 });
  ioEntrate = computed(() => this.vista() === 'mese' ? this.entrate() : this.totali().entrate);
  ioUscite = computed(() => this.vista() === 'mese' ? this.uscite() : this.totali().uscite);
  entrateAnim = numeroAnimato(this.ioEntrate);
  usciteAnim = numeroAnimato(this.ioUscite);
  /** Ricavi = entrate − uscite (del mese o di tutti i mesi, secondo lo switch). */
  ioRicavi = computed(() => this.ioEntrate() - this.ioUscite());
  ricaviAnim = numeroAnimato(this.ioRicavi);

  scegliPeriodo(p: 'mese' | 'totale') {
    this.vista.set(p);
    localStorage.setItem(CHIAVI_LOCALI.vista, p);
  }

  salvaNome(v: string) {
    const n = v.trim();
    if (n) salvaNomeUtente(n);
  }
}
