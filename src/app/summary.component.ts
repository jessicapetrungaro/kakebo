import { Component, computed, effect, inject, linkedSignal, output, signal, untracked } from '@angular/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { eliminaConRate } from './elimina-rata.component';
import { meseDi, meseSalvato, pronto, salvaMese, salvaSpese, spese, speseDelMese } from './dati';
import { salvaComune } from './coppia';
import { Spesa, aggiungiMesi, nomeMese, rateSuccessive } from './models';
import { raggruppaPerGiorno, vistaGiorni } from './giorni';
import { CategorieService } from './categorie.service';
import { PeriodoService } from './periodo.service';
import { MarchioComponent } from './marchio.component';
import { numeroAnimato } from './anima';
import { modalita, nomePartner } from './utente';
import { FiltroSpeseComponent } from './filtro-spese.component';
import { NeveComponent } from './neve.component';
import { FILTRO_VUOTO, FiltroSpese, filtraSpese, filtriAttivi } from './filtro-spese';

@Component({
  selector: 'app-summary',
  standalone: true,
  imports: [DecimalPipe, NgTemplateOutlet, MatSnackBarModule, MarchioComponent, FiltroSpeseComponent, NeveComponent],
  template: `
    <div class="page">

      <!-- RIEPILOGO: card tinta come la barra del budget (verde, arancione dall'80%, rossa dal 90%) -->
      <section class="card eroe fade" [style.--c]="coloreLivello()">
        <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
        <app-neve />
        <div class="nav">
          <button type="button" class="freccia" aria-label="Mese precedente" (click)="vai(-1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" /></svg>
          </button>
          <span class="mese"><app-marchio class="segno-mese" animato aria-hidden="true" />{{ nomeMese() }}</span>
          <button type="button" class="freccia" aria-label="Mese successivo" [disabled]="corrente()" (click)="vai(1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
          </button>
        </div>
        @if (!corrente()) {
          <button type="button" class="torna" (click)="periodo.meseSelezionato.set(periodo.meseCorrente())">
            Mese passato · torna al mese corrente
          </button>
        }

        <span class="label">{{ corrente() ? 'Disponibili' : 'Rimasti a fine mese' }}</span>
        <span class="big num" [class.neg]="residuo() < 0">€ {{ residuoAnimato() | number: '1.0-0' }}<span class="di">/ € {{ budget() | number: '1.0-0' }}</span></span>
        <div class="meter" [class.attenzione]="livello() === 'attenzione'" [class.oltre]="livello() === 'oltre'" role="meter"
             [attr.aria-valuenow]="usato()" aria-valuemin="0" aria-valuemax="100"
             [attr.aria-label]="'Budget usato al ' + (usato() | number: '1.0-0') + '%'"><div [style.width.%]="usato()"></div></div>

        <!-- Bilancio del mese: entrate, uscite (fisse + spese) e ricavo. Si tocca per modificare entrate e budget -->
        @if (mancaEntrate()) {
          <button type="button" class="bilancio invito" [class.aperta]="impAperte()" [attr.aria-expanded]="impAperte()" (click)="impAperte.set(!impAperte())">
            <span class="piu" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12" /></svg></span>
            Imposta le entrate del mese
          </button>
        } @else {
          <button type="button" class="bilancio" [class.aperta]="impAperte()" [attr.aria-expanded]="impAperte()" (click)="impAperte.set(!impAperte())">
            <span class="col">
              <span class="t">
                <svg class="ic-pos" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
                Entrate
              </span>
              <span class="v num">€ {{ mese().entrate | number: '1.0-0' }}</span>
            </span>
            <span class="col">
              <span class="t">
                <svg class="ic-neg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V9M7 14l5-5 5 5M5 4h14" /></svg>
                Uscite
              </span>
              <span class="v num">€ {{ uscite() | number: '1.0-0' }}</span>
            </span>
            <span class="col">
              <span class="t">
                <svg class="ic-acc" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16 5-5 4 4 7-7M15 8h5v5" /></svg>
                Ricavo
              </span>
              <span class="v num" [class.neg]="ricavo() < 0" [class.pos]="ricavo() > 0">
                {{ ricavo() < 0 ? '−' : '' }}€ {{ ricavoAssoluto() | number: '1.0-0' }}
              </span>
            </span>
            <svg class="matita" viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5.5 4 4M4 20l1-4.5L15.5 5a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L8.5 19z" /></svg>
          </button>
        }

        @if (impAperte()) {
          <div class="imp-corpo">
            @for (f of campi; track f.k) {
              <label class="voce" [style.--c]="f.colore">
                <span class="segno" aria-hidden="true">{{ f.segno }}</span>
                <span class="testo">
                  <span>{{ f.label }}</span>
                  <small>{{ f.aiuto }}</small>
                </span>
                <span class="euro">
                  <span>€</span>
                  <input type="number" inputmode="decimal" min="0" step="0.01" class="num" placeholder="0"
                         [value]="mese()[f.k] || ''" (change)="imposta(f.k, $event)" />
                </span>
              </label>
            }
            <div class="risultato">
              <span class="segno" aria-hidden="true">=</span>
              <span class="testo">
                <span>Budget per le spese</span>
                <small>Da spendere nel mese</small>
              </span>
              <b class="num" [class.neg]="budget() < 0">€ {{ budget() | number: '1.2-2' }}</b>
            </div>
          </div>
        }

      </section>

      <!-- SPESE DEL MESE: in evidenza oggi (o ieri), gli altri giorni compattati (i primi due giorni aperti); col filtro si vedono tutti aperti.
           Senza titolo: sopra la lista il "+" per aggiungere (a sinistra) e il bottone del filtro (a destra; pieno, col numero,
           quando è attivo), che non c'è se nel mese non ci sono spese -->
      <section class="blocco fade" style="animation-delay:.08s">
        <div class="testa-spese">
          <!-- "+ Spesa" per aggiungere una spesa senza tornare in Home (apre la stessa pagina Aggiungi) -->
          <button type="button" class="piu-spesa" aria-label="Aggiungi spesa" (click)="aggiungi.emit()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg>
            Spesa
          </button>
          @if (spese().length) {
            <app-filtro-spese [(filtro)]="filtro" [categorie]="categorieFiltro()" [comune]="modalita() !== 'mese'" />
          }
        </div>
        @for (g of vista().evidenza; track g.data) {
          <div class="card lista spese">
            <div class="giornata"><span>{{ g.etichetta }}</span><span class="num">€ {{ g.totale | number: '1.2-2' }}</span></div>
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
                <small>{{ g.voci.length }} {{ g.voci.length === 1 ? 'spesa' : 'spese' }}</small>
                <span class="num imp">€ {{ g.totale | number: '1.2-2' }}</span>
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
        @if (!giorni().length) {
          <div class="card vuoto">
            <app-marchio class="segno-vuoto" aria-hidden="true" />
            @if (filtroAttivo()) {
              Nessuna spesa con questi filtri.
              <button type="button" class="annulla" (click)="filtro.set(filtroVuoto)">Azzera i filtri</button>
            } @else {
              Nessuna spesa registrata in questo mese.
            }
          </div>
        }

        <!-- Righe delle spese di un giorno, con la modifica in linea -->
        <ng-template #elenco let-g>
            @for (s of g.voci; track s.id) {
              <!-- Riga: toccando si apre la modifica; il cestino accanto elimina subito (con "Annulla" nel messaggio) -->
              <div class="riga-spesa">
              <button type="button" class="spesa" [class.aperta]="bozza()?.id === s.id" [style.--c]="cat.colore(s.categoria)"
                      [attr.aria-expanded]="bozza()?.id === s.id" (click)="apriSpesa(s)">
                <i class="pallino"></i>
                <span class="testo">
                  <span class="titolo">{{ s.nota || cat.get(s.categoria)?.nome || 'Spesa' }}</span>
                  <!-- Su due righe, come in Insieme: sotto il titolo le etichette (rata, in comune) e la categoria se il titolo è la nota -->
                  @if (s.rata || s.condivisa || s.nota) {
                    <span class="sotto">
                      @if (s.rata) { <i class="rata">Rata {{ s.rata.n }}/{{ s.rata.di }}</i> }
                      @if (s.condivisa) { <i class="rata">{{ s.daAltro ? 'Aggiunta da ' + altro() : s.condivisa.divisione === 'tutta' ? 'Pagata da ' + altro() : 'In comune' }}</i> }
                      @if (s.nota) { <small class="cat">{{ cat.get(s.categoria)?.nome }}</small> }
                    </span>
                  }
                </span>
                <span class="num imp">€ {{ s.importo | number: '1.2-2' }}</span>
              </button>
              <button type="button" class="x" [attr.aria-label]="'Elimina ' + (s.nota || cat.get(s.categoria)?.nome || 'spesa')"
                      title="Elimina" (click)="eliminaSpesa(s)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9 7V4.5h6V7" /></svg>
              </button>
              </div>

              @if (bozza(); as b) {
                @if (b.id === s.id) {
                  <div class="modifica">
                    <div class="campi">
                      <label><span class="label">{{ b.condivisa ? 'La tua parte' : 'Importo' }}</span>
                        <!-- Per le spese in comune la quota deriva dallo scontrino: si cambia dalla sezione Insieme -->
                        <input type="number" inputmode="decimal" step="0.01" class="num" [value]="b.importo" [readOnly]="!!b.condivisa"
                               [title]="b.condivisa ? 'Spesa in comune: modifica l’importo dalla sezione Insieme' : ''"
                               (input)="aggiorna('importo', +$any($event.target).value)" /></label>
                      <label><span class="label">Data</span>
                        <input type="date" [value]="b.data" [max]="b.rata ? null : periodo.oggi()" (input)="aggiorna('data', $any($event.target).value)" /></label>
                      <!-- Categorie come chip col pallino colorato (una select non può mostrare i colori) -->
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
                    <div class="azioni">
                      <button type="button" class="elimina" (click)="eliminaSpesa(s)">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9 7V4.5h6V7" /></svg>
                        Elimina
                      </button>
                      <span class="spazio"></span>
                      <button type="button" class="annulla" (click)="bozza.set(null)">Annulla</button>
                      <button type="button" class="salva" [disabled]="!valida(b)" (click)="salvaSpesa(b)">Salva</button>
                    </div>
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
    .testa-spese{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:28px}
    .testa-spese app-filtro-spese{margin-left:auto}
    /* Stessi colori di "Aggiungi spesa" nella Home: bordo tratteggiato e velatura del colore del tema */
    .piu-spesa{display:flex;align-items:center;gap:5px;height:28px;padding:0 11px 0 9px;box-sizing:border-box;font:inherit;font-size:0.75rem;font-weight:600;border-radius:999px;cursor:pointer;
               border:1.5px dashed color-mix(in srgb,var(--accento) 65%,transparent);
               background:color-mix(in srgb,var(--accento) 24%,transparent);color:var(--ink);
               -webkit-tap-highlight-color:transparent;transition:transform .12s,border-color .2s,background .2s}
    .piu-spesa:hover,.piu-spesa:active{border-color:color-mix(in srgb,var(--accento) 90%,transparent);
                                       background:color-mix(in srgb,var(--accento) 30%,transparent)}
    .piu-spesa:active{transform:scale(.95)}
    .piu-spesa svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
    .neg{color:var(--neg)}
    svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}

    /* ---------- Riepilogo ---------- */
    /* Come la card della Home: aurora coi colori del tema e contorno neutro */
    .eroe{position:relative;overflow:hidden;isolation:isolate;padding:14px 18px 18px;display:flex;flex-direction:column;gap:8px;
          background:var(--card);
          box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra);
          transition:background .45s,box-shadow .45s}
    .nav{display:flex;align-items:center;justify-content:space-between;margin:0 -4px 0}
    .mese{display:inline-flex;align-items:center;gap:7px;font-size:1.0625rem;font-weight:650;letter-spacing:-.01em;text-transform:capitalize}
    .segno-mese{font-size:22px;flex:none}
    .freccia{display:grid;place-items:center;width:32px;height:32px;border:none;border-radius:50%;cursor:pointer;color:var(--ink);
             background:color-mix(in srgb,var(--card) 70%,transparent);box-shadow:inset 0 0 0 1px var(--line);transition:transform .12s,opacity .2s}
    .freccia svg{width:16px;height:16px;stroke-width:2.2}
    .freccia:active:not(:disabled){transform:scale(.9)}
    .freccia:disabled{opacity:.25;cursor:default}
    .torna{align-self:flex-start;margin:-4px 0 4px;border:none;border-radius:999px;padding:5px 11px;font:inherit;font-size:0.75rem;font-weight:550;
           cursor:pointer;color:var(--ink);background:color-mix(in srgb,var(--c) 14%,transparent)}
    .big{font-size:2.5rem;font-weight:650;letter-spacing:-.04em;line-height:1.05}
    .di{margin-left:6px;font-size:1rem;font-weight:550;letter-spacing:-.01em;color:var(--muted)}
    .meter{height:8px;border-radius:999px;background:color-mix(in srgb,var(--ink) 9%,transparent);overflow:hidden;margin-top:4px}
    /* Come nella Home: verde sotto l'80% del budget, arancione dall'80%, rossa dal 90% */
    .meter > div{height:100%;border-radius:inherit;background:var(--pos);transition:width .8s cubic-bezier(.2,.8,.3,1),background .45s}
    .meter.attenzione > div{background:var(--avviso)}
    .meter.oltre > div{background:var(--neg)}
    .bilancio{position:relative;display:grid;grid-template-columns:repeat(3,1fr);width:100%;margin:6px 0 0;padding:10px 0;border:none;
              border-radius:14px;font:inherit;color:var(--ink);cursor:pointer;-webkit-tap-highlight-color:transparent;
              background:color-mix(in srgb,var(--card) 65%,transparent);box-shadow:inset 0 0 0 1px var(--line);transition:box-shadow .2s}
    .bilancio.aperta{box-shadow:inset 0 0 0 1.5px var(--ink)}
    .bilancio .col{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:0 6px}
    .bilancio .col + .col{border-left:1px solid var(--line)}
    .bilancio .t{display:flex;align-items:center;gap:4px;font-size:0.8125rem;color:var(--muted)}
    .bilancio .t svg{width:14px;height:14px;flex:none;stroke-width:2.2}
    .bilancio .v{font-size:1rem;font-weight:650;white-space:nowrap}
    .bilancio .pos{color:var(--pos)}
    .matita{position:absolute;right:5px;top:5px;width:11px;height:11px;color:var(--muted)}
    /* Stesso stile di "Aggiungi spesa" nella Home */
    .bilancio.invito{display:flex;align-items:center;justify-content:center;gap:10px;height:46px;padding:0;border-radius:18px;
                     border:1.5px dashed color-mix(in srgb,var(--accento) 65%,transparent);box-shadow:none;
                     background:color-mix(in srgb,var(--accento) 24%,transparent);font-size:0.9375rem;font-weight:600;letter-spacing:-.01em;
                     transition:transform .12s,border-color .2s,background .2s}
    .bilancio.invito:hover,.bilancio.invito:active,.bilancio.invito.aperta{border-color:color-mix(in srgb,var(--accento) 90%,transparent);
                     background:color-mix(in srgb,var(--accento) 30%,transparent)}
    .bilancio.invito:active{transform:scale(.985)}
    .piu{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:color-mix(in srgb,var(--accento) 34%,transparent)}
    .piu svg{width:15px;height:15px;stroke-width:2.4}
    .ic-pos{color:var(--pos)}
    .ic-neg{color:var(--neg)}
    .ic-acc{color:var(--accento)}

    /* ---------- Liste ---------- */
    .lista{padding:4px 16px}
    .pallino{flex:none;width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 18%,transparent)}
    .n{display:flex;align-items:center;gap:12px;flex:1;min-width:0}
    .imp{font-weight:600}

    /* ---------- Spese ---------- */
    .spese{padding-top:2px}
    .giornata{display:flex;justify-content:space-between;padding:10px 0 4px;font-size:0.75rem;font-weight:600;color:var(--muted);letter-spacing:.02em}
    .riga-spesa{display:flex;align-items:center;gap:6px;border-top:1px solid var(--line)}
    .giornata + .riga-spesa{border-top:none}
    .spesa{display:flex;flex:1;align-items:center;gap:12px;min-width:0;padding:10px 0;border:none;
           background:none;font:inherit;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    /* Cestino per eliminare al volo: discreta, rossa solo quando la si tocca */
    .x{display:grid;place-items:center;flex:none;width:32px;height:32px;margin-right:-6px;padding:0;border:none;border-radius:50%;
       background:none;color:var(--muted);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .15s,color .15s,transform .12s}
    .x svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .x:hover,.x:active{color:var(--neg);background:color-mix(in srgb,var(--neg) 12%,transparent)}
    .x:active{transform:scale(.9)}
    .spesa:active{opacity:.6}
    .spesa .testo{flex:1;gap:2px}
    .spesa .titolo{font-weight:550}
    .sotto{display:flex;align-items:center;gap:6px;min-width:0}
    .testo{display:flex;flex-direction:column;min-width:0}
    .titolo{flex:0 1 auto;min-width:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .testo .cat{flex:0 2 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .testo small{color:var(--muted);font-size:0.75rem;line-height:1.3}
    .modifica{margin:0 -8px 12px;padding:14px 12px;border-radius:16px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line);
              display:flex;flex-direction:column;gap:14px;animation:fade .25s ease-out}
    .campi{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .campi label{display:flex;flex-direction:column;gap:5px;min-width:0}
    .campi .largo{grid-column:1/-1}
    .campi .largo{display:flex;flex-direction:column;gap:5px}
    .chips{display:flex;flex-wrap:wrap;gap:6px}
    .chip{display:flex;align-items:center;gap:6px;padding:6px 11px;border:none;border-radius:999px;font:inherit;font-size:0.8125rem;color:var(--ink);
          background:var(--card);box-shadow:inset 0 0 0 1px var(--line);cursor:pointer}
    .chip i{width:8px;height:8px;border-radius:50%;background:var(--c)}
    .chip.scelto{background:color-mix(in srgb,var(--c) 22%,var(--card));box-shadow:inset 0 0 0 1.5px var(--c)}
    .campi input,.campi select{font:inherit;font-size:1rem;color:var(--ink);background:var(--card);border:none;border-radius:12px;padding:10px 12px;
                               box-shadow:0 0 0 1px var(--line);min-width:0;width:100%;box-sizing:border-box;transition:box-shadow .2s}
    .campi input:focus,.campi select:focus{outline:none;box-shadow:0 0 0 1.5px var(--ink)}
    /* iPhone: senza appearance:none il campo data non si restringe e sfora dalla colonna */
    .campi input[type=date]{-webkit-appearance:none;appearance:none;display:block;min-height:calc(1.45em + 20px)}
    .campi input[type=date]::-webkit-date-and-time-value{text-align:left;margin:0}
    .azioni{display:flex;align-items:center;gap:8px}
    .spazio{flex:1}
    .azioni button{border:none;border-radius:999px;padding:9px 14px;font:inherit;font-size:0.8125rem;font-weight:600;cursor:pointer;transition:transform .12s,opacity .2s}
    .azioni button:active:not(:disabled){transform:scale(.95)}
    .elimina{display:flex;align-items:center;gap:6px;color:var(--neg);background:color-mix(in srgb,var(--neg) 10%,transparent)}
    .elimina svg{width:15px;height:15px}
    .annulla{color:var(--muted);background:none}
    .rata{font-style:normal;font-weight:600;font-size:0.6563rem;padding:1px 6px;border-radius:999px;flex:none;white-space:nowrap;
          color:var(--ink);background:var(--track)}
    .salva{color:var(--su-accento);background:var(--accento);padding:9px 20px !important}
    .salva:disabled{opacity:.3;cursor:default}
    /* Giorni compattati: una riga per giorno, si apre toccandola */
    .compatti{padding:2px 16px}
    .tutto{align-self:center;padding:8px 16px;border:none;border-radius:999px;font:inherit;font-size:0.8125rem;font-weight:600;cursor:pointer;
           color:var(--ink);background:var(--track);-webkit-tap-highlight-color:transparent}
    .tutto:active{opacity:.6}
    .giorno{display:flex;align-items:center;gap:10px;width:100%;padding:9px 0;border:none;border-top:1px solid var(--line);background:none;
            font:inherit;font-size:0.875rem;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .giorno:first-child{border-top:none}
    .giorno:active{opacity:.6}
    .quando{font-weight:600;white-space:nowrap}
    .pallini{display:flex;flex:1;gap:3px;min-width:0;overflow:hidden}
    .pallini i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--c)}
    .giorno small{color:var(--muted);font-size:0.75rem;white-space:nowrap}
    .giorno svg{flex:none;width:14px;height:14px;color:var(--muted);stroke-width:2.2;transition:transform .2s}
    .giorno.aperto svg{transform:rotate(90deg)}
    .dentro{padding-left:4px;animation:fade .25s ease-out}
    .dentro > .riga-spesa:first-child{border-top:none}
    .vuoto{display:flex;flex-direction:column;align-items:center;gap:10px;padding:28px 16px;font-size:0.875rem;color:var(--muted);text-align:center}
    .segno-vuoto{font-size:40px;opacity:.35}

    /* ---------- Entrate e budget del mese ---------- */
    .imp-corpo{margin-top:4px;padding:2px 12px;border-radius:16px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line);
               animation:fade .25s ease-out}
    .voce,.risultato{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line)}
    .voce{cursor:text}
    .voce:first-child{border-top:none}
    .voce .testo,.risultato .testo{flex:1}
    .segno{display:grid;place-items:center;flex:none;width:24px;height:24px;border-radius:50%;font-size:0.875rem;font-weight:700;line-height:1;
           color:var(--c,var(--ink));background:color-mix(in srgb,var(--c,var(--ink)) 13%,transparent)}
    .risultato{border-top:1.5px dashed var(--line)}
    .risultato .segno{color:var(--on-ink);background:var(--ink)}
    .risultato b{font-size:1.0625rem;font-weight:700;letter-spacing:-.02em}
    .euro{display:flex;align-items:center;gap:6px;flex:none;padding:8px 12px;border-radius:12px;background:var(--card);
          box-shadow:0 0 0 1px var(--line);color:var(--muted);transition:box-shadow .2s}
    .euro:focus-within{box-shadow:0 0 0 1.5px var(--ink)}
    .euro input{width:72px;border:none;outline:none;background:transparent;font:inherit;font-size:1rem;font-weight:600;color:var(--ink);text-align:right;padding:0}
    .euro input::placeholder{color:var(--muted)}

    @media (prefers-reduced-motion:reduce){.eroe,.bilancio,.meter > div,.barra > div{transition:none}.modifica,.dentro{animation:none}.giorno svg,.piu-spesa{transition:none}}
  `],
})
export class SummaryComponent {
  /** Apre la pagina Aggiungi spesa (dal "+" accanto a Filtra). */
  aggiungi = output<void>();
  periodo = inject(PeriodoService);
  cat = inject(CategorieService);
  private snack = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  chiave = this.periodo.meseSelezionato;
  altro = computed(() => nomePartner() || 'Partner');
  corrente = computed(() => this.chiave() >= this.periodo.meseCorrente());
  nomeMese = computed(() => nomeMese(this.chiave()));

  campi = [
    { k: 'entrate', label: 'Entrate', aiuto: 'Stipendio e altro', segno: '+', colore: 'var(--pos)' },
    { k: 'speseFisse', label: 'Spese fisse', aiuto: 'Affitto, bollette…', segno: '−', colore: 'var(--neg)' },
    { k: 'risparmio', label: 'Risparmio', aiuto: 'Da mettere da parte', segno: '−', colore: 'var(--neg)' },
  ] as const;

  spese = computed(() => speseDelMese(this.chiave()));
  mese = computed(() => meseDi(this.chiave()));

  totale = computed(() => this.spese().reduce((s, x) => s + x.importo, 0));
  budget = computed(() => this.mese().entrate - this.mese().speseFisse - this.mese().risparmio);
  residuo = computed(() => this.budget() - this.totale());
  residuoAnimato = numeroAnimato(this.residuo);

  /** I campi di entrate e budget (sotto la striscia del bilancio) si aprono da soli se il mese non ha ancora le entrate (non si richiude da solo). */
  mancaEntrate = computed(() => pronto() && !meseSalvato(this.chiave())?.entrate);
  impAperte = signal(false);
  private chiudiCambiandoMese = effect(() => { this.chiave(); untracked(() => this.impAperte.set(false)); });
  private apriSeVuoto = effect(() => { if (this.mancaEntrate()) this.impAperte.set(true); });
  /** Colore della barra del budget, come nella Home: arancione dall'80% usato, rosso dal 90% (o se si è sforato). */
  livello = computed<'ok' | 'attenzione' | 'oltre'>(() =>
    this.usato() >= 90 || this.residuo() < 0 ? 'oltre' : this.usato() >= 80 ? 'attenzione' : 'ok');
  coloreLivello = computed(() => ({ ok: 'var(--pos)', attenzione: 'var(--avviso)', oltre: 'var(--neg)' })[this.livello()]);
  usato = computed(() => this.budget() > 0 ? Math.min(100, (this.totale() / this.budget()) * 100) : (this.totale() > 0 ? 100 : 0));

  /** Uscite del mese: spese fisse più le spese registrate. */
  uscite = computed(() => this.mese().speseFisse + this.totale());
  /** Ricavo: entrate meno uscite (il risparmio messo da parte ne fa parte). */
  ricavo = computed(() => this.mese().entrate - this.uscite());
  ricavoAssoluto = computed(() => Math.abs(this.ricavo()));

  // ---- Elenco e modifica delle singole spese ----
  giorni = computed(() => {
    const ordinate = [...this.filtrate()].sort((a, b) => b.data.localeCompare(a.data) || (b.creata ?? 0) - (a.creata ?? 0));
    return raggruppaPerGiorno(ordinate, this.periodo.oggi(), s => s);
  });

  // ---- Filtro e giorni compattati ----
  modalita = modalita;
  filtroVuoto = FILTRO_VUOTO;
  filtro = signal<FiltroSpese>(FILTRO_VUOTO);
  filtroAttivo = computed(() => filtriAttivi(this.filtro()) > 0);
  filtrate = computed(() => filtraSpese(this.spese(), this.filtro(), id => this.cat.get(id)?.nome ?? ''));
  /** Categorie proposte nel filtro: quelle usate nel mese, più quelle già scelte. */
  categorieFiltro = computed(() => {
    const ids = new Set([...this.spese().map(s => s.categoria), ...this.filtro().categorie]);
    return this.cat.tutte().filter(c => ids.has(c.id));
  });
  /**
   * In evidenza le spese di oggi o, se oggi non ce ne sono, quelle di ieri; gli altri giorni
   * sono righe compatte da aprire (le prime aperte, così i primi due giorni si vedono interi).
   * Si vedono solo gli ultimi 7 giorni con spese, gli altri
   * con "Mostra tutto il mese". Con un filtro attivo si vedono tutti i giorni aperti.
   */
  vista = computed(() => vistaGiorni(this.giorni(), this.filtroAttivo(), this.tuttoIlMese()));
  /** "Mostra tutto il mese": si richiude cambiando mese. */
  tuttoIlMese = linkedSignal<string, boolean>({ source: this.chiave, computation: () => false });
  /** Giorni compatti aperti o chiusi a mano: si azzerano cambiando mese. */
  alternati = linkedSignal<string, Set<string>>({ source: this.chiave, computation: () => new Set() });
  /** I primi due giorni sono aperti finché non si chiudono a mano, gli altri chiusi finché non si aprono. */
  aperto = (data: string) => this.vista().apertiDiBase.has(data) !== this.alternati().has(data);
  alternaGiorno(data: string) {
    const chiude = this.aperto(data);
    const nuovi = new Set(this.alternati());
    if (!nuovi.delete(data)) nuovi.add(data);
    if (chiude && this.giorni().find(g => g.data === data)?.voci.some(s => s.id === this.bozza()?.id)) this.bozza.set(null);
    this.alternati.set(nuovi);
  }

  bozza = signal<Spesa | null>(null);

  apriSpesa(s: Spesa) { this.bozza.set(this.bozza()?.id === s.id ? null : { ...s }); }
  aggiorna<K extends keyof Spesa>(campo: K, valore: Spesa[K]) {
    const b = this.bozza();
    if (b) this.bozza.set({ ...b, [campo]: valore });
  }
  /** Le rate possono avere date future; le spese normali no. */
  valida = (b: Spesa) => b.importo > 0 && !!b.data && (!!b.rata || b.data <= this.periodo.oggi()) && !!b.categoria;
  /** Le categorie attive, più quella della spesa se nel frattempo è stata archiviata. */
  categorieScelta = (id: string) => {
    const attive = this.cat.attive();
    const propria = this.cat.get(id);
    return propria && !attive.includes(propria) ? [...attive, propria] : attive;
  };

  async salvaSpesa(b: Spesa) {
    if (!this.valida(b)) return;
    const spesa = { ...b, importo: Number(b.importo), nota: b.nota?.trim() || undefined, appunti: b.appunti?.trim() || undefined };
    // Su una rata categoria, nota e appunti valgono anche per le rate successive dello stesso acquisto
    const successive = rateSuccessive(spese(), spesa);
    // Spesa in comune: passa dalla condivisione (data e nota cambiano anche per l'altra persona, la categoria solo per me)
    for (const v of [spesa, ...successive]) {
      if (v.condivisa) await salvaComune(v, 'spese');
    }
    const personali = [spesa, ...successive].filter(v => !v.condivisa);
    if (personali.length) await salvaSpese(personali);
    this.bozza.set(null);
    const altroMese = b.data.slice(0, 7) !== this.chiave();
    const testo = altroMese ? `Spesa spostata a ${nomeMese(b.data.slice(0, 7))}` : 'Spesa aggiornata';
    const anche = successive.length === 1 ? ', anche nella rata successiva' : successive.length ? `, anche nelle ${successive.length} rate successive` : '';
    this.snack.open(testo + anche, undefined, { duration: successive.length ? 2800 : 2000 });
  }

  /** Su una rata chiede se togliere solo questa o anche le successive (vedi eliminaConRate). */
  async eliminaSpesa(s: Spesa) {
    const fatto = await eliminaConRate(this.dialog, s, 'spese');
    if (!fatto) return;
    this.bozza.set(null);
    const testo = fatto.quante > 1 ? `${fatto.quante} rate eliminate` : s.rata ? `Rata ${s.rata.n}/${s.rata.di} eliminata` : 'Spesa eliminata';
    this.snack.open(testo, 'Annulla', { duration: 5000 }).onAction().subscribe(fatto.annulla);
  }

  vai(n: number) {
    this.bozza.set(null);
    const k = aggiungiMesi(this.chiave(), n);
    if (k <= this.periodo.meseCorrente()) this.chiave.set(k);
  }

  async imposta(campo: 'entrate' | 'speseFisse' | 'risparmio', ev: Event) {
    const n = Math.max(0, Number((ev.target as HTMLInputElement).value) || 0);
    await salvaMese({ ...meseDi(this.chiave()), [campo]: n });
  }
}
