import { Component, computed, effect, inject, linkedSignal, output, signal } from '@angular/core';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { eliminaConRate } from './elimina-rata.component';
import { chiediSaldo } from './salda.component';
import { saldiDelMese, speseDelMese, statoInsieme } from './dati';
import { Condivisa, Saldo, Spesa, aggiungiMesi, nomeMese, quotaMia } from './models';
import { Giorno, dataNumerica, raggruppaPerGiorno, vistaGiorni } from './giorni';
import { CategorieService } from './categorie.service';
import { PeriodoService } from './periodo.service';
import { modalita, nomePartner, salvaNomePartner } from './utente';
import { numeroAnimato } from './anima';
import { MarchioComponent } from './marchio.component';
import { PallineComponent } from './palline.component';
import { CaliciComponent } from './calici.component';
import { StellineComponent } from './stelline.component';
import { NeveComponent } from './neve.component';
import { faseFeste } from './feste';
import { evidenziate } from './novita-insieme';
import { accedi, account, messaggioErroreAccesso } from './account';
import { accettaInvito, condivisione, coppia, dimenticaInvito, eliminaComune, invitoNascosto, invitoRicevuto, leggiInvito, linkInviato, mandaInvito, nascondiInvito, salvaComune } from './coppia';
import { FiltroSpeseComponent } from './filtro-spese.component';
import { FILTRO_VUOTO, FiltroSpese, TipoFiltro, VoceInsieme, filtraInsieme, filtriAttivi, vociInsieme } from './filtro-spese';

/** Una riga dell'elenco del mese: spesa in comune, acquisto per l'altra persona o rimborso. */
type Voce = VoceInsieme;

/**
 * Spese in comune, divise sempre a metà. Ogni spesa entra nel mese come una spesa normale
 * ma con la sola propria quota; il saldo dice chi deve quanto all'altro.
 * I rimborsi (bottone "Salda", anche solo per una parte) azzerano il saldo senza contare come spese.
 */
@Component({
  selector: 'app-insieme',
  standalone: true,
  imports: [DecimalPipe, NgTemplateOutlet, MatSnackBarModule, MarchioComponent, PallineComponent, CaliciComponent, FiltroSpeseComponent, StellineComponent, NeveComponent],
  template: `
    <div class="page">

      <!-- SALDO: chi deve quanto, da tutte le spese in comune non ancora saldate -->
      <section class="card eroe fade" [style.--c]="saldo() > 0 ? 'var(--pos)' : saldo() < 0 ? 'var(--neg)' : 'var(--accento)'">
        <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
        <app-neve />
        <!-- In Solo Insieme questa è la prima pagina: marchio in filigrana come nella Home.
             Durante le feste la moneta lascia il posto a due segni che seguono il saldo, uno per ciascuno: a Natale
             le due palline, a Capodanno due flûte (chi deve ha il calice più vuoto) che brindano quando si è in pari. -->
        @if (soloInsieme()) { <app-marchio class="filigrana" animato [senzaMoneta]="feste()" aria-hidden="true" /> }
        @if (fase() === 'natale') { <app-palline [saldo]="saldo()" /> }
        @if (fase() === 'capodanno') { <app-calici [saldo]="saldo()" /> }
        <div class="testa-saldo">
          <span class="label">Saldo con {{ altro() }}</span>
          @if (saldo() !== 0) {
            <button type="button" class="saldato" (click)="salda()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
              Salda
            </button>
          }
        </div>
        @if (saldo() === 0) {
          <span class="big">Siete in pari</span>
          <span class="sub">I conti quadrano</span>
        } @else {
          <span class="sub forte">{{ saldo() > 0 ? altro() + ' ti deve' : 'Devi a ' + altro() }}</span>
          <span class="big num">€ {{ saldoAnimato() | number: '1.2-2' }}</span>
        }
      </section>

      <!-- CONDIVISIONE: le spese in comune su entrambi i telefoni (account + invito).
           Da collegati non si mostra niente: lo stato del collegamento è in Impostazioni → Insieme -->
      @if (account() !== undefined && !condivisione()) {
        @if (!account()) {
          <section class="card collega fade">
            <span class="testo">
              <b>{{ invito() ? 'Hai ricevuto un invito' : 'Condividi con ' + altro() }}</b>
              <small>{{ invito() ? 'Accedi per accettarlo' : 'Accedi per vedere entrambi le stesse spese in comune' }}</small>
            </span>
            <button type="button" class="pieno" [disabled]="lavoro()" (click)="accedi()">Accedi</button>
          </section>
        } @else if (invito()) {
          <section class="card collega fade">
            <span class="testo">
              <b>{{ invitoDa() ? invitoDa() + ' ti invita a dividere le spese' : 'Invito a dividere le spese' }}</b>
              <small>Le spese in comune, comprese quelle già segnate, saranno su entrambi i telefoni</small>
            </span>
            <span class="bottoni">
              <button type="button" class="vuoto-btn" [disabled]="lavoro()" (click)="rifiuta()">No</button>
              <button type="button" class="pieno" [disabled]="lavoro()" (click)="accetta()">Accetta</button>
            </span>
          </section>
        } @else if (coppia() !== undefined && !invitoNascosto()) {
          <!-- "Non ora" la nasconde: l'invito resta in Impostazioni → Insieme -->
          <section class="card collega a-capo fade">
            <span class="testo">
              <b>Condividi con {{ altro() }}</b>
              <small>{{ linkInviato() ? 'Quando ' + altro() + ' apre il link e accede, siete collegati' : 'Manda un link: vedrete entrambi le stesse spese in comune' }}</small>
            </span>
            <span class="bottoni">
              <button type="button" class="vuoto-btn" [disabled]="lavoro()" (click)="nonOra()">Non ora</button>
              <button type="button" class="pieno" [disabled]="lavoro()" (click)="invita()">{{ linkInviato() ? 'Rimanda' : 'Invita' }}</button>
            </span>
          </section>
        }
      }

      <!-- NOME: chiesto qui la prima volta, poi si cambia da Impostazioni -->
      @if (!nome()) {
        <label class="card chiedi-nome fade">
          <span class="testo"><b>Con chi dividi le spese?</b><small>Il nome compare nel saldo e in "chi ha pagato"</small></span>
          <input #n placeholder="Il suo nome" autocomplete="off" (change)="salvaNome(n)" (keydown.enter)="n.blur()" />
        </label>
      }

      <!-- NUOVA SPESA IN COMUNE: si apre la pagina Aggiungi, già con la spesa in comune -->
      <button class="aggiungi fade" style="animation-delay:.05s" type="button" (click)="aggiungi.emit()">
        <span class="piu" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12" /></svg></span>
        Aggiungi spesa
        <app-stelline />
      </button>

      <!-- ELENCO DEL MESE -->
      <section class="blocco fade" style="animation-delay:.1s">
        <div class="nav">
          <button type="button" class="freccia" aria-label="Mese precedente" (click)="vai(-1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" /></svg>
          </button>
          <span class="mese"><app-marchio class="segno-mese" animato aria-hidden="true" />{{ nomeMese(mese()) }}</span>
          <button type="button" class="freccia" aria-label="Mese successivo" [disabled]="mese() >= periodo.meseCorrente()" (click)="vai(1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
          </button>
        </div>

        @if (voci().length) {
          <div class="testa">
            <!-- Info: la spiegazione della lista si apre e si chiude toccando l'icona -->
            <button type="button" class="info" aria-label="Come funziona la lista" aria-controls="nota-insieme"
                    [attr.aria-expanded]="info()" (click)="info.set(!info())">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.6v.1" /></svg>
            </button>
            <app-filtro-spese [(filtro)]="filtro" [categorie]="categorieFiltro()" [tipi]="tipiFiltro()" />
          </div>
          @if (info()) {
            <p class="nota-info" id="nota-insieme">Tocca una spesa per modificarla: le modifiche valgono anche per {{ altro() }}, tranne la categoria. Gli acquisti fatti tutti per {{ altro() }} contano solo nel saldo.</p>
          }
        }

        <!-- Come nel Mese: in evidenza oggi (o ieri), gli altri giorni compattati (i primi due giorni aperti), solo gli ultimi 7 giorni; col filtro tutti aperti -->
        @for (g of vista().evidenza; track g.data) {
          <div class="card lista">
            <div class="giornata"><span>{{ g.etichetta }}</span><span class="num">{{ soloRimborsi(g) ? 'Rimborso ' : '' }}€ {{ totaleGiorno(g) | number: '1.2-2' }}</span></div>
            <ng-container *ngTemplateOutlet="elenco; context: { $implicit: g }" />
          </div>
        }
        @if (vista().compatti.length) {
          <div class="card lista compatti">
            @for (g of vista().compatti; track g.data) {
              <button type="button" class="giorno" [class.aperto]="aperto(g.data)" [attr.aria-expanded]="aperto(g.data)"
                      (click)="alternaGiorno(g.data)">
                <span class="quando">{{ g.etichetta }}</span>
                <span class="pallini" aria-hidden="true">
                  @for (c of g.categorie; track c) { <i [style.--c]="cat.colore(c)"></i> }
                </span>
                @if (conNuove(g)) { <i class="nuova-tag">nuove</i> }
                <small>{{ g.voci.length }} {{ g.voci.length === 1 ? 'voce' : 'voci' }}</small>
                <span class="num imp">{{ soloRimborsi(g) ? 'Rimborso ' : '' }}€ {{ totaleGiorno(g) | number: '1.2-2' }}</span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
              </button>
              @if (aperto(g.data)) {
                <div class="dentro"><ng-container *ngTemplateOutlet="elenco; context: { $implicit: g }" /></div>
              }
            }
          </div>
        }
        @if (vista().nascosti) {
          <button type="button" class="tutto" (click)="tuttoIlMese.set(true)">
            Mostra tutto il mese · altri {{ vista().nascosti }} {{ vista().nascosti === 1 ? 'giorno' : 'giorni' }}
          </button>
        }
        @if (!voci().length) {
          <div class="card lista">
            <p class="vuoto"><app-marchio class="segno-vuoto" aria-hidden="true" />Nessuna spesa con {{ altro() }} in questo mese.</p>
          </div>
        } @else if (!filtrate().length) {
          <div class="card lista">
            <p class="vuoto"><app-marchio class="segno-vuoto" aria-hidden="true" />Nessuna voce con questi filtri.
              <button type="button" class="azzera" (click)="filtro.set(filtroVuoto)">Azzera i filtri</button></p>
          </div>
        }

        <!-- Righe di un giorno: spese in comune, acquisti per l'altra persona e rimborsi -->
        <ng-template #elenco let-g>
          @for (v of g.voci; track v.tipo + (v.tipo === 'spesa' ? v.s.id : v.r.id)) {
            @if (v.tipo === 'spesa') {
              <!-- Toccando la riga si apre la modifica, come nel Mese; il cestino elimina subito (con "Annulla" nel messaggio) -->
              <div class="voce" [class.nuova]="nuova(v.s)" [style.--c]="cat.colore(v.s.categoria)">
                <button type="button" class="apri" [attr.aria-expanded]="bozza()?.id === v.s.id" (click)="apriSpesa(v.s)">
                  <i class="pallino"></i>
                  <span class="testo">
                    <span class="titolo">{{ v.s.nota || cat.get(v.s.categoria)?.nome || 'Spesa' }}</span>
                    <small>@if (nuova(v.s)) { <i class="nuova-tag">nuova</i> }@if (v.s.rata) { <i class="rata">Rata {{ v.s.rata.n }}/{{ v.s.rata.di }}</i> }pagato da {{ v.s.condivisa!.pagatoDa === 'io' ? 'te' : altro() }}</small>
                  </span>
                  <span class="importi num">
                    <b>€ {{ v.s.condivisa!.totale | number: '1.2-2' }}</b>
                    <!-- Effetto sul saldo: quanto mi deve l'altra persona (ho pagato io) o quanto devo io -->
                    @let e = effetto(v.s);
                    <small [class.pos]="e > 0" [class.neg]="e < 0">{{ e > 0 ? 'ti deve' : 'devi' }} € {{ (e < 0 ? -e : e) | number: '1.2-2' }}</small>
                  </span>
                </button>
                <button type="button" class="x" aria-label="Elimina spesa" (click)="eliminaSpesa(v.s)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9 7V4.5h6V7" /></svg></button>
              </div>

              @if (bozza(); as b) {
                @if (b.id === v.s.id) {
                  <div class="modifica">
                    <div class="campi">
                      <label><span class="label">Totale scontrino</span>
                        <input type="number" inputmode="decimal" min="0" step="0.01" class="num" [value]="b.condivisa!.totale"
                               (input)="aggiornaComune('totale', +$any($event.target).value)" /></label>
                      <label><span class="label">Data</span>
                        <input type="date" [value]="b.data" [max]="b.rata ? null : periodo.oggi()" (input)="aggiorna('data', $any($event.target).value)" /></label>
                      <div class="largo" role="radiogroup" aria-label="Pagato da"><span class="label">Pagato da</span>
                        <div class="chips">
                          @for (p of chiPaga; track p) {
                            <button type="button" class="chip" role="radio" [class.scelto]="b.condivisa!.pagatoDa === p" [attr.aria-checked]="b.condivisa!.pagatoDa === p"
                                    (click)="aggiornaComune('pagatoDa', p)">{{ p === 'io' ? 'Io' : altro() }}</button>
                          }
                        </div></div>
                      <!-- "Tutta per me" solo se ha pagato l'altra persona (pagata da me e tutta per l'altra è un acquisto, non una spesa mia) -->
                      @if (b.condivisa!.pagatoDa === 'altro') {
                        <div class="largo" role="radiogroup" aria-label="Divisione"><span class="label">Divisione</span>
                          <div class="chips">
                            <button type="button" class="chip" role="radio" [class.scelto]="b.condivisa!.divisione !== 'tutta'" [attr.aria-checked]="b.condivisa!.divisione !== 'tutta'"
                                    (click)="aggiornaComune('divisione', 'meta')">A metà</button>
                            <button type="button" class="chip" role="radio" [class.scelto]="b.condivisa!.divisione === 'tutta'" [attr.aria-checked]="b.condivisa!.divisione === 'tutta'"
                                    (click)="aggiornaComune('divisione', 'tutta')">Tutta per me</button>
                          </div></div>
                      }
                      <div class="largo" role="radiogroup" aria-label="Categoria"><span class="label">Categoria</span>
                        <div class="chips">
                          @for (c of categorieScelta(b.categoria); track c.id) {
                            <button type="button" class="chip" role="radio" [class.scelto]="c.id === b.categoria" [attr.aria-checked]="c.id === b.categoria"
                                    [style.--c]="c.colore" (click)="aggiorna('categoria', c.id)"><i></i>{{ c.nome }}</button>
                          }
                        </div></div>
                      <label class="largo"><span class="label">Descrizione</span>
                        <input type="text" [value]="b.nota ?? ''" placeholder="es. spesa al supermercato" (input)="aggiorna('nota', $any($event.target).value)" /></label>
                      <label class="largo"><span class="label">Nota</span>
                        <input type="text" [value]="b.appunti ?? ''" placeholder="Facoltativa" (input)="aggiorna('appunti', $any($event.target).value)" /></label>
                    </div>
                    <p class="parte">La tua parte <b class="num">€ {{ quotaBozza(b) | number: '1.2-2' }}</b></p>
                    <div class="azioni">
                      <button type="button" class="elimina" (click)="eliminaSpesa(v.s)">Elimina</button>
                      <span class="spazio"></span>
                      <button type="button" class="annulla" (click)="bozza.set(null)">Annulla</button>
                      <button type="button" class="salva" [disabled]="!valida(b)" (click)="salvaSpesa(b)">Salva</button>
                    </div>
                  </div>
                }
              }
            } @else {
              @if (v.r.tipo === 'acquisto') {
                <!-- Acquisto fatto tutto per l'altra persona (borsa della spesa): sposta il saldo, non è una mia spesa -->
                <div class="voce acquisto" [class.nuova]="nuova(v.r)">
                  <svg class="icona-acq" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8h13l-1 12.5h-11zM9 8V6.5a3 3 0 0 1 6 0V8" /></svg>
                  <span class="testo">
                    <span class="titolo">{{ v.r.nota || 'Acquisto per ' + (v.r.da === 'io' ? altro() : 'te') }}</span>
                    <small>@if (nuova(v.r)) { <i class="nuova-tag">nuova</i> }@if (v.r.rata) { <i class="rata">Rata {{ v.r.rata.n }}/{{ v.r.rata.di }}</i> }{{ v.r.da === 'io' ? 'per ' + altro() : 'da ' + altro() }}</small>
                  </span>
                  <span class="importi num"><b>€ {{ v.r.importo | number: '1.2-2' }}</b><small [class.pos]="v.r.da === 'io'" [class.neg]="v.r.da !== 'io'">{{ v.r.da === 'io' ? 'ti deve' : 'devi' }} € {{ v.r.importo | number: '1.2-2' }}</small></span>
                  <button type="button" class="x" aria-label="Elimina acquisto" (click)="eliminaSaldo(v.r)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9 7V4.5h6V7" /></svg></button>
                </div>
              } @else {
              <div class="voce rimborso" [class.nuova]="nuova(v.r)">
                <i class="icona-rimb" aria-hidden="true">⇄</i>
                <span class="testo">
                  <span class="titolo">Rimborso</span>
                  <small>@if (nuova(v.r)) { <i class="nuova-tag">nuova</i> }{{ v.r.da === 'io' ? 'hai dato a ' + altro() : altro() + ' ti ha dato' }}</small>
                </span>
                <span class="importi num"><b>€ {{ v.r.importo | number: '1.2-2' }}</b></span>
                <button type="button" class="x" aria-label="Elimina rimborso" (click)="eliminaSaldo(v.r)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9 7V4.5h6V7" /></svg></button>
              </div>
              }
            }
          }
        </ng-template>
      </section>
    </div>`,
  styles: [`
    .page{gap:18px}
    .card{background:var(--card);border-radius:22px;box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .blocco{display:flex;flex-direction:column;gap:10px}
    svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}

    /* ---------- Saldo ---------- */
    /* Come la card del Mese: stessi spazi e cifra della stessa grandezza; aurora coi colori del tema e contorno neutro */
    .eroe{position:relative;overflow:hidden;isolation:isolate;padding:14px 18px 18px;display:flex;flex-direction:column;gap:8px;
          background:var(--card);
          box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra);
          transition:background .45s,box-shadow .45s}
    .big{font-size:2.5rem;font-weight:650;letter-spacing:-.04em;line-height:1.05}
    /* Sopra palline e calici (anche senza la regola dell'aurora) */
    .testa-saldo{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:32px;margin:0 -4px 0 0}
    .segno-vuoto{display:block;margin:0 auto 10px;font-size:40px;opacity:.35}
    /* Marchio in filigrana (Solo Insieme), come nella Home; spento durante la schermata di avvio */
    .filigrana{position:absolute;z-index:0;right:-56px;top:12px;font-size:220px;opacity:.11;transform:rotate(-12deg);pointer-events:none}
    :host-context(html.in-avvio) .filigrana{display:none}
    .sub{font-size:0.875rem;color:var(--muted)}
    .sub.forte{font-size:1rem;font-weight:600;color:var(--ink)}
    .saldato{flex:none;display:flex;align-items:center;gap:4px;border:none;border-radius:999px;padding:6px 11px;
             font:inherit;font-size:0.7813rem;font-weight:600;cursor:pointer;color:var(--ink);
             background:color-mix(in srgb,var(--c) 18%,var(--card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 35%,transparent);
             transition:transform .12s;-webkit-tap-highlight-color:transparent}
    .saldato:active{transform:scale(.95)}
    .saldato svg{width:14px;height:14px;stroke-width:2.4}
    .pieno{background:var(--accento);color:var(--su-accento);box-shadow:var(--accento-ombra)}
    .vuoto-btn{background:color-mix(in srgb,var(--card) 70%,transparent);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}

    /* ---------- Condivisione ---------- */
    .collega{display:flex;align-items:center;gap:12px;padding:14px 16px}
    .collega button,.bottoni button{flex:none;border:none;border-radius:14px;padding:10px 16px;font:inherit;font-size:0.8438rem;font-weight:600;cursor:pointer}
    .collega button:disabled{opacity:.5;cursor:default}
    .bottoni{display:flex;gap:6px;flex:none}
    /* Testo sopra e bottoni sotto a destra: con due bottoni accanto il testo resterebbe troppo stretto */
    .collega.a-capo{flex-wrap:wrap}
    .collega.a-capo .testo{flex:1 1 100%}
    .collega.a-capo .bottoni{margin-left:auto}

    /* ---------- Nome ---------- */
    .chiedi-nome{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;
                 box-shadow:0 0 0 1.5px var(--accento),0 4px 14px -10px var(--ombra)}
    .testo{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
    .testo b{font-weight:600}
    .testo small{font-size:0.75rem;color:var(--muted)}
    .chiedi-nome input{width:40%;min-width:0;text-align:right;border:none;outline:none;background:transparent;font:inherit;font-size:1rem;color:var(--ink);padding:6px 0}

    /* ---------- Aggiungi (come il bottone della Home) ---------- */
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

    /* ---------- Elenco ---------- */
    .nav{display:flex;align-items:center;justify-content:space-between}
    .mese{display:inline-flex;align-items:center;gap:7px;font-size:1rem;font-weight:650;text-transform:capitalize}
    .segno-mese{font-size:22px;flex:none}
    .freccia{display:grid;place-items:center;width:34px;height:34px;border:none;border-radius:50%;cursor:pointer;color:var(--ink);
             background:var(--card);box-shadow:inset 0 0 0 1px var(--line)}
    .freccia svg{width:17px;height:17px;stroke-width:2.2}
    .freccia:disabled{opacity:.3;cursor:default}
    /* Info a sinistra, filtro a destra */
    .testa{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:28px}
    .info{display:grid;place-items:center;width:30px;height:30px;padding:0;border:none;border-radius:50%;cursor:pointer;
          color:var(--muted);background:none;-webkit-tap-highlight-color:transparent}
    .info[aria-expanded=true]{color:var(--ink);background:var(--track)}
    .info svg{width:19px;height:19px}
    .azzera{display:block;margin:8px auto 0;padding:6px 12px;border:none;border-radius:999px;font:inherit;font-size:0.8125rem;font-weight:600;
            color:var(--ink);background:var(--track);cursor:pointer}
    .lista{padding:0 6px 0 16px}
    .voce{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line)}
    .voce:first-child,.giornata + .voce{border-top:none}
    /* Giorni come nel Mese: intestazione del giorno, righe compatte da aprire, "Mostra tutto il mese" */
    .giornata{display:flex;justify-content:space-between;padding:10px 10px 2px 0;font-size:0.75rem;font-weight:600;color:var(--muted);letter-spacing:.02em}
    .compatti{padding:2px 16px}
    .giorno{display:flex;align-items:center;gap:10px;width:100%;padding:9px 0;border:none;border-top:1px solid var(--line);background:none;
            font:inherit;font-size:0.875rem;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .giorno:first-child{border-top:none}
    .giorno:active{opacity:.6}
    /* Su Android (anche con i caratteri di sistema ingranditi) la riga non deve andare a capo:
       si accorcia la data, mentre importo e "voci" restano interi e a destra */
    .quando{flex:0 1 auto;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pallini{display:flex;flex:1 1 0;gap:3px;min-width:0;overflow:hidden}
    .pallini i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--c)}
    .giorno small{flex:none;margin-left:auto;color:var(--muted);font-size:0.75rem;white-space:nowrap}
    .giorno .imp{flex:none;font-weight:600;white-space:nowrap}
    .giorno .nuova-tag{flex:none;margin:0}
    .giorno svg{flex:none;width:14px;height:14px;color:var(--muted);stroke-width:2.2;transition:transform .2s}
    .giorno.aperto svg{transform:rotate(90deg)}
    .dentro{margin-right:-10px;padding-left:4px;animation:fade .25s ease-out}
    .dentro > .voce:first-child{border-top:1px solid var(--line)}
    .tutto{align-self:center;padding:8px 16px;border:none;border-radius:999px;font:inherit;font-size:0.8125rem;font-weight:600;cursor:pointer;
           color:var(--ink);background:var(--track);-webkit-tap-highlight-color:transparent}
    .tutto:active{opacity:.6}
    .pallino{flex:none;width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 18%,transparent)}
    .icona-rimb{flex:none;width:10px;text-align:center;font-style:normal;color:var(--muted)}
    .icona-acq{flex:none;width:16px;height:16px;margin:0 -3px;color:var(--muted)}
    /* Voci su due righe: titolo e totale sopra, "pagato da" e "tua metà" sotto */
    .voce .testo small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .titolo{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:550}
    .importi{display:flex;flex-direction:column;align-items:flex-end;gap:2px;flex:none;white-space:nowrap}
    .importi b{font-weight:650}
    .importi small{font-size:0.7188rem;color:var(--muted)}
    .importi small.pos{color:color-mix(in srgb,var(--pos) 70%,var(--muted))}
    .importi small.neg{color:color-mix(in srgb,var(--neg) 70%,var(--muted))}
    .rimborso .titolo{color:var(--muted)}
    /* Aggiunta dall'altra persona e non ancora vista */
    .nuova-tag{font-style:normal;font-weight:700;font-size:0.6563rem;padding:1px 6px;border-radius:999px;margin-right:6px;
               color:var(--su-accento);background:var(--accento);animation:spunta .5s cubic-bezier(.34,1.5,.5,1) both}
    .rimborso.nuova .titolo{color:var(--ink)}
    @keyframes spunta{from{opacity:0;transform:scale(.6)}}
    @media (prefers-reduced-motion:reduce){.nuova-tag{animation:none}}
    .rata{font-style:normal;font-weight:600;font-size:0.6563rem;padding:1px 6px;border-radius:999px;margin-right:6px;color:var(--ink);background:var(--track)}
    /* Modifica in linea, come nel Mese */
    .apri{display:flex;flex:1;align-items:center;gap:12px;min-width:0;padding:0;border:none;background:none;font:inherit;color:inherit;
          text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .apri:active{opacity:.6}
    .modifica{margin:0 10px 12px -8px;padding:14px 12px;border-radius:16px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line);
              display:flex;flex-direction:column;gap:14px;animation:fade .25s ease-out}
    .campi{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .campi label,.campi .largo{display:flex;flex-direction:column;gap:5px;min-width:0}
    .campi .largo{grid-column:1/-1}
    .campi input{font:inherit;font-size:1rem;color:var(--ink);background:var(--card);border:none;border-radius:12px;padding:10px 12px;
                 box-shadow:0 0 0 1px var(--line);min-width:0;width:100%;box-sizing:border-box}
    .campi input:focus{outline:none;box-shadow:0 0 0 1.5px var(--ink)}
    /* iPhone: senza appearance:none il campo data non si restringe e sfora dalla colonna */
    .campi input[type=date]{-webkit-appearance:none;appearance:none;display:block;min-height:calc(1.45em + 20px)}
    .campi input[type=date]::-webkit-date-and-time-value{text-align:left;margin:0}
    .chips{display:flex;flex-wrap:wrap;gap:6px}
    .chip{display:flex;align-items:center;gap:6px;padding:6px 11px;border:none;border-radius:999px;font:inherit;font-size:0.8125rem;color:var(--ink);
          background:var(--card);box-shadow:inset 0 0 0 1px var(--line);cursor:pointer}
    .chip i{width:8px;height:8px;border-radius:50%;background:var(--c)}
    .chip.scelto{background:color-mix(in srgb,var(--c,var(--accento)) 22%,var(--card));box-shadow:inset 0 0 0 1.5px var(--c,var(--accento))}
    .parte{margin:-4px 0 0;font-size:0.8125rem;color:var(--muted)}
    .parte b{color:var(--ink);font-weight:650}
    .azioni{display:flex;align-items:center;gap:8px}
    .spazio{flex:1}
    .azioni button{border:none;border-radius:999px;padding:9px 14px;font:inherit;font-size:0.8125rem;font-weight:600;cursor:pointer}
    .elimina{color:var(--neg);background:color-mix(in srgb,var(--neg) 10%,transparent)}
    .annulla{color:var(--muted);background:none}
    .salva{color:var(--su-accento);background:var(--accento);padding:9px 20px !important}
    .salva:disabled{opacity:.3;cursor:default}
    .x{display:grid;place-items:center;flex:none;width:32px;height:32px;padding:0;border:none;border-radius:50%;background:none;color:var(--muted);cursor:pointer}
    .x svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .x:hover{background:color-mix(in srgb,var(--neg) 10%,transparent);color:var(--neg)}
    .vuoto{margin:0;padding:18px 10px 18px 0;font-size:0.8125rem;color:var(--muted);text-align:center}
    .nota-info{margin:0 4px;font-size:0.75rem;color:var(--muted);line-height:1.45;animation:fade .25s ease-out}

    @media (prefers-reduced-motion:reduce){.eroe,.aggiungi,.giorno svg,.saldato{transition:none}.dentro,.modifica,.nota-info{animation:none}}
  `],
})
export class InsiemeComponent {
  /** Apre la pagina Aggiungi spesa con la spesa già in comune. */
  aggiungi = output<void>();
  periodo = inject(PeriodoService);
  cat = inject(CategorieService);
  private snack = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  nomeMese = nomeMese;
  /** Aggiunta dall'altra persona e non ancora vista (vedi novita-insieme.ts). */
  nuova = (v: Spesa | Saldo) => !!v.cloud && evidenziate().has(v.cloud);

  nome = nomePartner;
  /** In Solo Insieme manca la Home: il marchio va anche in filigrana sulla card del saldo. */
  soloInsieme = computed(() => modalita() === 'insieme');
  /** Natale o Capodanno (8 dicembre – 6 gennaio): palline o calici nella card del saldo. */
  fase = computed(() => faseFeste(this.periodo.oggiFeste()));
  feste = computed(() => this.fase() !== null);
  /** Nome da mostrare anche se non è ancora stato impostato. */
  altro = computed(() => this.nome() || 'Partner');

  salvaNome(input: HTMLInputElement) {
    const n = input.value.trim();
    if (n) salvaNomePartner(n);
  }

  // ---- Condivisione con l'altra persona ----
  account = account;
  coppia = coppia;
  condivisione = condivisione;
  invito = invitoRicevuto;
  /** Nome di chi ha mandato l'invito, letto dal cloud dopo l'accesso. */
  invitoDa = signal('');
  linkInviato = linkInviato;
  invitoNascosto = invitoNascosto;
  /** Accesso, invito o accettazione in corso. */
  lavoro = signal(false);

  private leggiChiInvita = effect(async () => {
    const token = this.invito();
    if (!token || !this.account()) { this.invitoDa.set(''); return; }
    try {
      const inv = await leggiInvito(token);
      if (inv) this.invitoDa.set(inv.nome.split(' ')[0]);
      else { dimenticaInvito(); this.snack.open('L\'invito non è più valido: chiedine uno nuovo.', 'OK', { duration: 5000 }); }
    } catch { /* offline: si riprova al prossimo accesso */ }
  });

  private async inLavoro(azione: () => Promise<void>) {
    this.lavoro.set(true);
    try { await azione(); }
    catch (e) {
      // Errori di Firebase (con un codice) tradotti; i nostri hanno già un messaggio leggibile. null = finestra chiusa.
      const msg = (e as { code?: string }).code ? messaggioErroreAccesso(e) : (e as Error).message;
      if (msg) { this.snack.open(msg, 'OK', { duration: 5000 }); console.error(e); }
    } finally { this.lavoro.set(false); }
  }

  accedi() { return this.inLavoro(() => accedi()); }

  invita() {
    return this.inLavoro(async () => {
      if (await mandaInvito() === 'copiato') this.snack.open('Link copiato: mandalo a ' + this.altro(), undefined, { duration: 3000 });
    });
  }

  nonOra() {
    nascondiInvito();
    this.snack.open('Puoi invitare ' + this.altro() + ' quando vuoi da Impostazioni', undefined, { duration: 3000 });
  }

  accetta() {
    const token = this.invito();
    if (!token) return;
    return this.inLavoro(async () => {
      await accettaInvito(token);
      this.snack.open('Siete collegati: le spese in comune ora sono condivise', undefined, { duration: 3000 });
    });
  }

  rifiuta() { dimenticaInvito(); }

  // ---- Saldo complessivo (tutti i mesi, meno i rimborsi già registrati) ----
  stato = computed(() => statoInsieme(this.periodo.oggi()));
  saldo = computed(() => this.stato().saldo);
  saldoAnimato = numeroAnimato(computed(() => Math.abs(this.saldo())));

  async salda() {
    const s = this.saldo();
    if (!s) return;
    // Conferma, con la cifra modificabile per saldarne solo una parte
    const importo = await chiediSaldo(this.dialog, { saldo: s, altro: this.altro() });
    if (!importo) return;
    // Se l'altro mi doveva dei soldi, è lui ad avermeli dati, e viceversa
    const r: Saldo = { data: this.periodo.oggi(), importo, da: s > 0 ? 'altro' : 'io' };
    const salvato = await salvaComune(r, 'saldi');
    const tutto = Math.round(importo * 100) === Math.round(Math.abs(s) * 100);
    const testo = tutto ? 'Saldo azzerato' : `Saldati € ${importo.toLocaleString('it-IT', { minimumFractionDigits: 2 })}`;
    const ref = this.snack.open(testo, 'Annulla', { duration: 6000 });
    ref.onAction().subscribe(() => eliminaComune(salvato, 'saldi'));
  }

  // ---- Elenco del mese ----
  mese = this.periodo.meseInsieme;

  private datiMese = computed(() => ({
    spese: speseDelMese(this.mese()).filter(s => !!s.condivisa), saldi: saldiDelMese(this.mese()),
  }));

  voci = computed<Voce[]>(() => {
    const { spese, saldi } = this.datiMese();
    return vociInsieme(spese, saldi);
  });
  /** Spiegazione della lista aperta dall'icona info. */
  info = signal(false);
  // ---- Filtro (come nel Mese, con chi ha pagato e i rimborsi al posto di personali/in comune) ----
  filtroVuoto = FILTRO_VUOTO;
  filtro = signal<FiltroSpese>(FILTRO_VUOTO);
  filtroAttivo = computed(() => filtriAttivi(this.filtro()) > 0);
  filtrate = computed(() => filtraInsieme(this.voci(), this.filtro(), id => this.cat.get(id)?.nome ?? ''));
  tipiFiltro = computed<{ id: TipoFiltro; nome: string }[]>(() => [
    { id: 'tutte', nome: 'Tutte' }, { id: 'io', nome: 'Pagate da te' }, { id: 'altro', nome: 'Pagate da ' + this.altro() },
    { id: 'rimborsi', nome: 'Rimborsi' }, { id: 'rate', nome: 'A rate' },
  ]);
  /** Categorie proposte nel filtro: quelle usate nel mese, più quelle già scelte. */
  categorieFiltro = computed(() => {
    const ids = new Set([...this.datiMese().spese.map(s => s.categoria), ...this.filtro().categorie]);
    return this.cat.tutte().filter(c => ids.has(c.id));
  });

  /** Voci per giorno; il totale del giorno conta gli scontrini interi e gli acquisti per l'altro (non i rimborsi). */
  giorni = computed(() => raggruppaPerGiorno(this.filtrate(), this.periodo.oggi(), v =>
    v.tipo === 'spesa' ? { data: v.data, importo: v.s.condivisa!.totale, categoria: v.s.categoria }
      : { data: v.data, importo: v.r.tipo === 'acquisto' ? v.r.importo : 0 }, dataNumerica));
  /** Con un filtro attivo si vedono tutti i giorni aperti. */
  vista = computed(() => vistaGiorni(this.giorni(), this.filtroAttivo(), this.tuttoIlMese()));
  /** "Mostra tutto il mese" e giorni compatti aperti o chiusi a mano: si azzerano cambiando mese. */
  tuttoIlMese = linkedSignal<string, boolean>({ source: this.mese, computation: () => false });
  alternati = linkedSignal<string, Set<string>>({ source: this.mese, computation: () => new Set() });
  /** I primi due giorni sono aperti finché non si chiudono a mano, gli altri chiusi finché non si aprono. */
  aperto = (data: string) => this.vista().apertiDiBase.has(data) !== this.alternati().has(data);
  alternaGiorno(data: string) {
    const chiude = this.aperto(data);
    const nuovi = new Set(this.alternati());
    if (!nuovi.delete(data)) nuovi.add(data);
    if (chiude && this.giorni().find(g => g.data === data)?.voci.some(v => v.tipo === 'spesa' && v.s.id === this.bozza()?.id)) {
      this.bozza.set(null);
    }
    this.alternati.set(nuovi);
  }

  // ---- Modifica di una spesa in comune (come nel Mese) ----
  /** Spesa che si sta modificando; si chiude cambiando mese. */
  bozza = linkedSignal<string, Spesa | null>({ source: this.mese, computation: () => null });
  chiPaga = ['io', 'altro'] as const;
  apriSpesa(s: Spesa) { this.bozza.set(this.bozza()?.id === s.id ? null : { ...s, condivisa: { ...s.condivisa! } }); }
  aggiorna<K extends keyof Spesa>(campo: K, valore: Spesa[K]) {
    const b = this.bozza();
    if (b) this.bozza.set({ ...b, [campo]: valore });
  }
  aggiornaComune<K extends keyof Condivisa>(campo: K, valore: Condivisa[K]) {
    const b = this.bozza();
    if (b) this.bozza.set({ ...b, condivisa: { ...b.condivisa!, [campo]: valore } });
  }
  /** Divisione valida: "tutta per me" solo se ha pagato l'altra persona; altrimenti a metà. */
  private divisione = (c: Condivisa) => (c.pagatoDa === 'altro' && c.divisione === 'tutta' ? 'tutta' : 'meta');
  /** Quanto la spesa sposta il saldo (come in calcolaSaldo): positivo = l'altra persona mi deve, negativo = devo io. */
  effetto = (s: Spesa) =>
    s.condivisa!.pagatoDa === 'io' ? Math.round((s.condivisa!.totale - s.importo) * 100) / 100 : -s.importo;
  quotaBozza = (b: Spesa) => quotaMia(Number(b.condivisa!.totale) || 0, b.condivisa!.pagatoDa, this.divisione(b.condivisa!));
  /** Le rate possono avere date future; le spese normali no. */
  valida = (b: Spesa) => b.condivisa!.totale > 0 && !!b.data && (!!b.rata || b.data <= this.periodo.oggi()) && !!b.categoria;
  /** Le categorie attive, più quella della spesa se nel frattempo è stata archiviata. */
  categorieScelta = (id: string) => {
    const attive = this.cat.attive();
    const propria = this.cat.get(id);
    return propria && !attive.includes(propria) ? [...attive, propria] : attive;
  };

  async salvaSpesa(b: Spesa) {
    if (!this.valida(b)) return;
    const c = b.condivisa!;
    const totale = Number(c.totale), divisione = this.divisione(c);
    const spesa: Spesa = {
      ...b, nota: b.nota?.trim() || undefined, appunti: b.appunti?.trim() || undefined, importo: quotaMia(totale, c.pagatoDa, divisione),
      condivisa: { totale, pagatoDa: c.pagatoDa, ...(divisione === 'tutta' ? { divisione } : {}) },
    };
    await salvaComune(spesa, 'spese');
    this.bozza.set(null);
    const altroMese = b.data.slice(0, 7) !== this.mese();
    this.snack.open(altroMese ? `Spesa spostata a ${nomeMese(b.data.slice(0, 7))}` : 'Spesa aggiornata', undefined, { duration: 2000 });
  }
  /** Giorno compatto con voci aggiunte dall'altra persona e non ancora viste. */
  conNuove = (g: Giorno<Voce>) => g.voci.some(v => this.nuova(v.tipo === 'spesa' ? v.s : v.r));
  /** Giorno con soli rimborsi: invece di "€ 0,00" si mostra "Rimborso € …" con quanto è stato reso. */
  soloRimborsi = (g: Giorno<Voce>) => g.voci.every(v => v.tipo === 'saldo' && v.r.tipo !== 'acquisto');
  totaleGiorno = (g: Giorno<Voce>) => this.soloRimborsi(g)
    ? g.voci.reduce((t, v) => t + (v.tipo === 'saldo' ? v.r.importo : 0), 0)
    : g.totale;

  vai(n: number) {
    const k = aggiungiMesi(this.mese(), n);
    if (k <= this.periodo.meseCorrente()) this.mese.set(k);
  }

  // Su una rata chiede se togliere solo questa o anche le successive (vedi eliminaConRate)
  async eliminaSpesa(s: Spesa) {
    const fatto = await eliminaConRate(this.dialog, s, 'spese');
    if (!fatto) return;
    this.bozza.set(null);
    const testo = fatto.quante > 1 ? `${fatto.quante} rate eliminate` : s.rata ? `Rata ${s.rata.n}/${s.rata.di} eliminata` : 'Spesa in comune eliminata';
    this.snack.open(testo, 'Annulla', { duration: 5000 }).onAction().subscribe(fatto.annulla);
  }

  async eliminaSaldo(r: Saldo) {
    const fatto = await eliminaConRate(this.dialog, r, 'saldi');
    if (!fatto) return;
    const testo = fatto.quante > 1 ? `${fatto.quante} rate eliminate` : r.rata ? `Rata ${r.rata.n}/${r.rata.di} eliminata`
      : r.tipo === 'acquisto' ? 'Acquisto eliminato' : 'Rimborso eliminato';
    this.snack.open(testo, 'Annulla', { duration: 5000 }).onAction().subscribe(fatto.annulla);
  }
}
