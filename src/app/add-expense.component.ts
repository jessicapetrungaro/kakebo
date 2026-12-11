import { Component, ElementRef, computed, effect, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { salvaSpese } from './dati';
import { Spesa, dataBreve, dividiInRate, nomeMese, quotaMia, stessoGiornoTraMesi } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService } from './periodo.service';
import { MarchioComponent } from './marchio.component';
import { periodoDelleFeste } from './feste';
import { stellineSalvataggio } from './stelline.component';
import { modalita, nomePartner } from './utente';
import { salvaComune } from './coppia';

@Component({
  selector: 'app-add-expense',
  standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe, MatSnackBarModule, MarchioComponent],
  template: `
    <form [formGroup]="form" (ngSubmit)="salva()" class="page">

      <!-- IMPORTO: card tinta col colore della categoria scelta -->
      <section class="card importo fade" [style.--c]="coloreScelto()">
        <span class="bagliore" aria-hidden="true"></span>
        <span class="label">{{ inComune() ? 'Quanto avete speso?' : 'Quanto hai speso?' }}</span>
        <label class="campo">
          <span class="eur">€</span>
          <input #imp type="text" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Importo in euro"
                 [value]="testoImporto()" (input)="scriviImporto(imp)" />
          @if (inComune()) { <small class="tot">totale</small> }
        </label>
        <div class="rapidi">
          @for (n of rapidi; track n) {
            <button type="button" (click)="aggiungiImporto(n)">+{{ n }}</button>
          }
          @if (importo()) {
            <button type="button" class="azzera" aria-label="Azzera importo" (click)="azzeraImporto()">×</button>
          }
        </div>
        <span class="riepilogo">
          @if (!perAltro() && cat.get(scelta()); as c) { <i class="dot"></i>{{ c.nome }} · }{{ etichettaData() }}
        </span>
      </section>

      <!-- DESCRIZIONE -->
      <section class="blocco fade" style="animation-delay:.04s">
        <span class="label">Descrizione</span>
        <label class="card nota">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17zM14 7l3 3" /></svg>
          <input formControlName="nota" placeholder="es. spesa al supermercato" autocomplete="off" />
        </label>

        <!-- NOTA in più: nascosta finché non si tocca il link, si vede solo nel dettaglio della spesa -->
        @if (conNota()) {
          <label class="card nota appunti">
            <input #campoNota formControlName="appunti" placeholder="Nota" aria-label="Nota" autocomplete="off" />
            <button type="button" class="togli" aria-label="Togli la nota" (click)="togliNota()">×</button>
          </label>
        } @else {
          <button type="button" class="aggiungi-nota" (click)="apriNota()">+ Aggiungi una nota</button>
        }
      </section>

      <!-- CATEGORIA: un acquisto fatto tutto per il partner non è una mia spesa, quindi niente categoria -->
      @if (!perAltro()) {
      <section class="blocco fade" style="animation-delay:.08s">
        <span class="label">Categoria</span>

        @if (!cat.attive().length) {
          <p class="vuoto">Nessuna categoria attiva: creane una con «+ Nuova».</p>
        }

        @if (cat.scorciatoie().length) {
          <div class="griglia">
            @for (c of cat.scorciatoie(); track c.id) {
              <button type="button" class="chip" [class.on]="scelta() === c.id" [style.--c]="c.colore"
                      [attr.aria-pressed]="scelta() === c.id" (click)="scegli(c.id)">
                <i class="pallino"></i><span class="nome">{{ c.nome }}</span>
                <span class="spunta" aria-hidden="true">✓</span>
              </button>
            }
          </div>

          <!-- Sempre presente (anche senza altre categorie), perché dentro c'è la casella "+ Nuova" -->
          <button type="button" class="altre" [attr.aria-expanded]="mostraAltre()" (click)="mostraAltre.set(!mostraAltre())">
            <span>Altre categorie
              @if (!mostraAltre() && sceltaTraAltre()) { · <b>{{ cat.get(scelta())?.nome }}</b> }
            </span>
            <svg class="freccia" [class.su]="mostraAltre()" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
        }

        @if (altreAperte()) {
          <div class="griglia">
            @for (c of cat.altre(); track c.id) {
              <button type="button" class="chip" [class.on]="scelta() === c.id" [style.--c]="c.colore"
                      [attr.aria-pressed]="scelta() === c.id" (click)="scegli(c.id)">
                <i class="pallino"></i><span class="nome">{{ c.nome }}</span>
                <span class="spunta" aria-hidden="true">✓</span>
              </button>
            }

            <!-- "+ NUOVA": ultima casella delle altre categorie. Toccata diventa il campo del nome;
                 la categoria creata resta scelta per la spesa -->
            @if (conNuovaCategoria()) {
              <div class="chip nuova scrivi">
                <input #campoCategoria placeholder="Nome" aria-label="Nome della nuova categoria" autocomplete="off" maxlength="30"
                       (keydown.enter)="$event.preventDefault(); creaCategoria(campoCategoria)"
                       (keydown.escape)="conNuovaCategoria.set(false)"
                       (blur)="!campoCategoria.value.trim() && conNuovaCategoria.set(false)" />
                <button type="button" class="conferma" aria-label="Crea la categoria" (click)="creaCategoria(campoCategoria)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                </button>
              </div>
            } @else {
              <button type="button" class="chip nuova" (click)="apriNuovaCategoria()">+ Nuova</button>
            }
          </div>
        }
      </section>
      }

      <!-- IN COMUNE: la spesa si divide con il partner (stessa struttura della card "a rate").
           In Solo Insieme è sempre in comune: niente interruttore, solo il corpo. In Solo Mese la card non c'è. -->
      @if (!maiInComune()) {
      <section class="card rate fade" style="animation-delay:.12s" [class.attivo]="inComune()">
        @if (!sempreInComune()) {
        <button type="button" class="rate-testa" role="switch" [attr.aria-checked]="inComune()" (click)="inComune.set(!inComune())">
          <span class="rate-icona" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6" /></svg>
          </span>
          <span class="testo">
            <span>Spesa in comune con {{ altro() }}</span>
            <small>{{ inComune() ? 'Nel tuo mese entra solo la tua parte' : 'Dividi la spesa e tieni il saldo' }}</small>
          </span>
          <span class="interruttore" aria-hidden="true"><i></i></span>
        </button>
        }

        @if (inComune()) {
          <div class="rate-corpo" [class.solo]="sempreInComune()">
            <span class="label">Chi ha pagato?</span>
            <div class="modo">
              <span class="thumb" [class.destra]="pagatoDa() === 'altro'"></span>
              <button type="button" [class.on]="pagatoDa() === 'io'" [attr.aria-pressed]="pagatoDa() === 'io'" (click)="pagatoDa.set('io')">Io</button>
              <button type="button" [class.on]="pagatoDa() === 'altro'" [attr.aria-pressed]="pagatoDa() === 'altro'" (click)="pagatoDa.set('altro')">{{ altro() }}</button>
            </div>

            <!-- A metà, oppure tutta per chi NON ha pagato -->
            <span class="label">Come si divide?</span>
            <div class="modo">
              <span class="thumb" [class.destra]="divisione() === 'tutta'"></span>
              <button type="button" [class.on]="divisione() === 'meta'" [attr.aria-pressed]="divisione() === 'meta'" (click)="divisione.set('meta')">A metà</button>
              <button type="button" [class.on]="divisione() === 'tutta'" [attr.aria-pressed]="divisione() === 'tutta'" (click)="divisione.set('tutta')">
                {{ pagatoDa() === 'io' ? 'Tutta per ' + altro() : 'Tutta per me' }}
              </button>
            </div>

            @if (importo()) {
              <div class="anteprima">
                <span>{{ sempreInComune() ? 'La tua parte' : aRate() ? 'Nei tuoi mesi, in tutto' : 'Nel tuo mese' }} <b class="num">{{ perAltro() ? 'niente' : '€ ' + (mia() | number: '1.2-2') }}</b></span>
                <span>{{ pagatoDa() === 'io' ? altro() + ' ti deve' : 'Devi a ' + altro() }} <b class="num">€ {{ debito() | number: '1.2-2' }}</b>{{ aRate() ? ', una rata al mese' : '' }}</span>
              </div>
            }
          </div>
        }
      </section>
      }

      <!-- QUANDO -->
      <section class="blocco fade" style="animation-delay:.15s">
        <span class="label">Quando</span>
        <div class="pillole">
          <button type="button" class="pill" [class.on]="data() === periodo.oggi()" (click)="impostaData(periodo.oggi())">Oggi</button>
          <button type="button" class="pill" [class.on]="data() === ieri()" (click)="impostaData(ieri())">Ieri</button>
          <!-- L'input data trasparente copre la pillola: toccandola si apre il calendario del telefono -->
          <label class="pill calendario" [class.on]="altroGiorno()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6.5A1.5 1.5 0 0 1 5 5zM3.5 10h17M8 3v4M16 3v4" /></svg>
            {{ altroGiorno() ? dataBreve(data()) : 'Altro giorno' }}
            <input type="date" formControlName="data" [max]="periodo.oggi()" aria-label="Scegli un altro giorno" />
          </label>
        </div>
      </section>

      <!-- A RATE: la spesa si ripete nei mesi successivi, stesso giorno (anche in comune: ogni rata si divide da sé) -->
      <section class="card rate fade" style="animation-delay:.18s" [class.attivo]="aRate()">
        <button type="button" class="rate-testa" role="switch" [attr.aria-checked]="aRate()" (click)="aRate.set(!aRate())">
          <span class="rate-icona" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" /></svg>
          </span>
          <span class="testo">
            <span>Pagamento a rate</span>
            <small>{{ aRate() ? 'Si ripete ogni mese, stesso giorno' : 'Ripeti la spesa nei prossimi mesi' }}</small>
          </span>
          <span class="interruttore" aria-hidden="true"><i></i></span>
        </button>

        @if (aRate()) {
          <div class="rate-corpo">
            <span class="label">Quante rate</span>
            <div class="numeri">
              @for (n of opzioniRate; track n) {
                <button type="button" [class.on]="numRate() === n" [attr.aria-pressed]="numRate() === n" (click)="numRate.set(n)">{{ n }}</button>
              }
            </div>

            <span class="label">L'importo scritto è</span>
            <div class="modo">
              <span class="thumb" [class.destra]="modoRate() === 'rata'"></span>
              <button type="button" [class.on]="modoRate() === 'totale'" (click)="modoRate.set('totale')">Il totale</button>
              <button type="button" [class.on]="modoRate() === 'rata'" (click)="modoRate.set('rata')">Una rata</button>
            </div>

            <div class="anteprima">
              @if (importo()) {
                <b class="num">{{ numRate() }} rate da € {{ importiRate()[importiRate().length - 1] | number: '1.2-2' }}</b>
                <span class="num">Totale € {{ totaleRate() | number: '1.2-2' }}</span>
              } @else {
                <b>{{ numRate() }} rate mensili</b>
                <span>Scrivi l'importo in alto</span>
              }
              <div class="mesi">
                @for (m of mesiRate(); track $index) { <span>{{ m }}</span> }
              </div>
            </div>
          </div>
        }
      </section>


      <button type="submit" class="invia fade" style="animation-delay:.24s" [class.fatto]="appenaAggiunta()"
              [disabled]="!valido() && !appenaAggiunta()">
        @if (appenaAggiunta()) {
          <app-marchio class="segno-fatto" animato aria-hidden="true" /> Spesa aggiunta
        } @else if (importo() && aRate()) {
          Aggiungi {{ numRate() }} rate · € {{ totaleRate() | number: '1.2-2' }} {{ inComune() ? perChi() : '' }}
        } @else if (importo() && inComune()) {
          Aggiungi € {{ importo() | number: '1.2-2' }} {{ perChi() }}
        } @else if (importo()) {
          Aggiungi € {{ importo() | number: '1.2-2' }}
        } @else {
          Aggiungi spesa
        }
      </button>
    </form>`,
  styles: [`
    .page{gap:16px}
    .card{background:var(--card);border-radius:22px;box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .blocco{display:flex;flex-direction:column;gap:10px}
    .blocco > .label{padding-left:4px}
    .vuoto{margin:0;font-size:0.8125rem;color:var(--muted)}

    /* ---------- Importo ---------- */
    .importo{position:relative;overflow:hidden;isolation:isolate;padding:18px 18px 16px;display:flex;flex-direction:column;gap:10px;
             background:color-mix(in srgb,var(--c) 8%,var(--card));
             box-shadow:0 0 0 1px color-mix(in srgb,var(--c) 22%,var(--line)),0 10px 28px -16px color-mix(in srgb,var(--c) 60%,transparent);
             transition:background .45s,box-shadow .45s}
    .bagliore{position:absolute;z-index:-1;width:220px;height:220px;right:-70px;top:-90px;border-radius:50%;
              background:var(--c);opacity:.16;filter:blur(40px);transition:background .45s}
    .campo{display:flex;align-items:baseline;gap:6px;cursor:text}
    .eur{font-size:1.875rem;font-weight:500;color:var(--muted)}
    .campo input{flex:1;min-width:0;border:none;outline:none;background:transparent;font:inherit;font-size:3.375rem;font-weight:650;
                 letter-spacing:-.04em;color:var(--ink);padding:0;line-height:1.1}
    .campo input::placeholder{color:var(--muted);opacity:.35}
    .tot{color:var(--muted);font-size:0.8125rem}
    .rapidi{display:flex;gap:8px;flex-wrap:wrap}
    .rapidi button{border:none;border-radius:999px;padding:7px 13px;font:inherit;font-size:0.8125rem;font-weight:600;cursor:pointer;
                   color:var(--ink);background:color-mix(in srgb,var(--card) 70%,transparent);
                   box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 25%,var(--line));transition:transform .12s,background .2s}
    .rapidi button:active{transform:scale(.93)}
    .rapidi .azzera{color:var(--muted);padding:7px 11px}
    .riepilogo{display:flex;align-items:center;font-size:0.75rem;color:var(--muted);min-height:18px}
    .riepilogo .dot{margin-right:7px}

    /* ---------- Categorie ---------- */
    .griglia{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .chip{position:relative;display:flex;align-items:center;gap:8px;min-width:0;padding:10px 12px;border:none;border-radius:14px;
          background:var(--card);box-shadow:0 0 0 1px var(--line),0 4px 14px -12px var(--ombra);
          font:inherit;font-size:0.8125rem;color:var(--ink);text-align:left;cursor:pointer;
          transition:background .25s,box-shadow .25s,transform .12s}
    .chip:active{transform:scale(.97)}
    .pallino{flex:none;width:9px;height:9px;border-radius:50%;background:var(--c);
             box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 18%,transparent);transition:box-shadow .25s}
    .nome{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .spunta{display:grid;place-items:center;width:15px;height:15px;border-radius:50%;font-size:0.5625rem;font-weight:700;
            background:var(--c);color:#fff;opacity:0;transform:scale(.4);transition:opacity .2s,transform .3s cubic-bezier(.34,1.5,.5,1)}
    .chip.on{background:color-mix(in srgb,var(--c) 12%,var(--card));box-shadow:0 0 0 1.5px var(--c),0 8px 18px -12px var(--c);font-weight:600}
    .chip.on .spunta{opacity:1;transform:none}
    .nuova{justify-content:center;padding:8.5px 10.5px;border:1.5px dashed color-mix(in srgb,var(--muted) 45%,transparent);
           background:none;box-shadow:none;color:var(--muted);font-weight:600}
    .scrivi{padding-right:5px;border-style:solid;border-color:var(--ink);cursor:text}
    .scrivi input{flex:1;min-width:0;border:none;outline:none;background:none;padding:0;font:inherit;font-weight:500;color:var(--ink)}
    .conferma{display:grid;place-items:center;flex:none;width:26px;height:26px;margin:-4px 0;border:none;border-radius:50%;
              background:var(--accento);color:var(--su-accento);cursor:pointer}
    .conferma svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}

    .altre{display:flex;justify-content:space-between;align-items:center;background:none;border:none;padding:4px;font:inherit;font-size:0.875rem;color:var(--muted);cursor:pointer}
    .altre b{color:var(--ink);font-weight:500}
    .freccia{flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transition:transform .2s}
    .freccia.su{transform:rotate(180deg)}

    /* ---------- Quando ---------- */
    .pillole{display:flex;gap:8px}
    .pill{position:relative;display:flex;align-items:center;justify-content:center;gap:6px;flex:1;padding:12px 10px;border:none;border-radius:16px;
          background:var(--card);box-shadow:0 0 0 1px var(--line);font:inherit;font-size:0.875rem;font-weight:550;color:var(--ink);
          cursor:pointer;white-space:nowrap;transition:background .25s,color .25s,box-shadow .25s}
    .pill.on{background:var(--accento);color:var(--su-accento);box-shadow:none}
    .calendario{flex:1.4}
    .calendario svg,.nota svg{width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .calendario input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:none;padding:0}
    .calendario input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;cursor:pointer}

    /* ---------- A rate ---------- */
    .rate{overflow:hidden;transition:box-shadow .25s}
    .rate.attivo{box-shadow:0 0 0 1.5px var(--ink),0 10px 24px -16px var(--ombra)}
    .rate-testa{display:flex;align-items:center;gap:12px;width:100%;padding:13px 16px;border:none;background:none;
                font:inherit;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .rate-testa .testo{flex:1;display:flex;flex-direction:column;min-width:0}
    .rate-testa .testo > span{font-weight:550}
    .rate-testa small{font-size:0.75rem;color:var(--muted)}
    .rate-icona{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:12px;background:var(--track);transition:background .25s,color .25s}
    .rate-icona svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .attivo .rate-icona{background:var(--accento);color:var(--su-accento)}
    .interruttore{position:relative;flex:none;width:44px;height:26px;border-radius:999px;background:var(--track);transition:background .25s}
    .interruttore i{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;
                    box-shadow:0 1px 4px rgba(0,0,0,.25);transition:transform .3s cubic-bezier(.34,1.45,.5,1)}
    .attivo .interruttore{background:var(--pos)}
    .attivo .interruttore i{transform:translateX(18px)}

    .rate-corpo{display:flex;flex-direction:column;gap:10px;padding:2px 16px 16px;animation:fade .25s ease-out}
    .rate-corpo .label{margin-top:4px}
    .rate-corpo.solo{padding-top:14px}
    .numeri{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
    .numeri button{height:40px;border:none;border-radius:12px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line);
                   font:inherit;font-size:0.9375rem;font-weight:600;color:var(--ink);cursor:pointer;transition:background .2s,color .2s,transform .12s}
    .numeri button:active{transform:scale(.93)}
    .numeri button.on{background:var(--accento);color:var(--su-accento);box-shadow:none}
    .modo{position:relative;display:grid;grid-template-columns:1fr 1fr;padding:3px;border-radius:14px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line)}
    .modo .thumb{position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:11px;background:var(--card);
                 box-shadow:0 1px 6px -1px var(--ombra),0 0 0 1px var(--line);transition:transform .35s cubic-bezier(.34,1.3,.5,1)}
    .modo .thumb.destra{transform:translateX(100%)}
    .modo button{position:relative;z-index:1;border:none;background:none;padding:9px 4px;font:inherit;font-size:0.8125rem;font-weight:600;color:var(--muted);cursor:pointer;
                 white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .modo button.on{color:var(--ink)}
    .anteprima{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 10px;margin-top:6px;padding:12px 14px;border-radius:14px;
               background:color-mix(in srgb,var(--pos) 9%,var(--card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--pos) 22%,var(--line))}
    .anteprima b{font-weight:650}
    .anteprima > span{font-size:0.75rem;color:var(--muted)}
    .anteprima span b{color:var(--ink)}
    .mesi{flex-basis:100%;display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
    .mesi span{font-size:0.7188rem;font-weight:600;padding:3px 8px;border-radius:999px;background:var(--card);box-shadow:inset 0 0 0 1px var(--line);text-transform:capitalize}

    /* ---------- Nota ---------- */
    .nota{display:flex;align-items:center;gap:10px;padding:2px 14px;color:var(--muted);cursor:text}
    .nota input{flex:1;min-width:0;border:none;outline:none;background:transparent;font:inherit;font-size:1rem;color:var(--ink);padding:8px 0}
    .nota input::placeholder{color:var(--muted)}
    .nota:focus-within{box-shadow:0 0 0 1.5px var(--ink)}
    .appunti{padding-right:6px;animation:fade .25s ease-out}
    .togli{flex:none;width:32px;height:32px;border:none;border-radius:50%;background:none;font:inherit;font-size:1.25rem;color:var(--muted);cursor:pointer}
    .aggiungi-nota{align-self:flex-start;border:none;background:none;padding:2px 4px;font:inherit;font-size:0.8125rem;font-weight:600;color:var(--muted);cursor:pointer}

    /* ---------- Invio ---------- */
    .invia{display:flex;align-items:center;justify-content:center;gap:8px;height:58px;margin-top:4px;border:none;border-radius:20px;
           background:var(--accento);color:var(--su-accento);font:inherit;font-size:1rem;font-weight:650;letter-spacing:-.01em;cursor:pointer;
           box-shadow:var(--accento-ombra);transition:background .35s,opacity .25s,transform .12s}
    .invia:active:not(:disabled){transform:scale(.98)}
    .invia:disabled{opacity:.3;cursor:default;box-shadow:none}
    /* Marchio veloce al posto della spunta: l'ensō si chiude e la moneta "cade" dentro */
    .segno-fatto{font-size:26px;--marchio-tempo:.45;--marchio-enso:#fff;--marchio-moneta:#fff;--marchio-foro:var(--pos)}
    .invia.fatto{background:var(--pos);color:#fff;opacity:1}

    @media (prefers-reduced-motion:reduce){.importo,.bagliore,.chip,.spunta,.pill,.invia{transition:none}}
  `],
})
export class AddExpenseComponent {
  /** Spesa salvata: la shell torna alla pagina da cui si era partiti. */
  salvata = output<void>();
  /** Aperta da Insieme: la spesa parte già "in comune". */
  comune = input(false);
  private fb = inject(FormBuilder);
  private snack = inject(MatSnackBar);
  cat = inject(CategorieService);
  periodo = inject(PeriodoService);
  mostraAltre = signal(false);
  dataBreve = dataBreve;
  rapidi = [5, 10, 20, 50];

  /** Niente date future: ISO AAAA-MM-GG si confronta come stringa. */
  private nonFutura = (c: AbstractControl) => c.value && c.value > this.periodo.oggi() ? { futura: true } : null;

  form = this.fb.nonNullable.group({
    importo: [null as number | null, [Validators.required, Validators.min(0.01)]],
    categoria: ['', Validators.required],
    data: [this.periodo.oggi(), [Validators.required, this.nonFutura]],
    nota: [''],
    appunti: [''],
  });

  // ---- Nota in più ----
  conNota = signal(false);
  private campoNota = viewChild<ElementRef<HTMLInputElement>>('campoNota');
  apriNota() {
    this.conNota.set(true);
    setTimeout(() => this.campoNota()?.nativeElement.focus());
  }
  togliNota() {
    this.form.controls.appunti.setValue('');
    this.conNota.set(false);
  }

  // ---- Nuova categoria creata dal form ----
  conNuovaCategoria = signal(false);
  private campoCategoria = viewChild<ElementRef<HTMLInputElement>>('campoCategoria');
  /** Id appena creato: finché non arriva nella lista, l'effetto del costruttore non deve cambiare la scelta. */
  private nuovaCategoria = '';
  apriNuovaCategoria() {
    this.conNuovaCategoria.set(true);
    setTimeout(() => this.campoCategoria()?.nativeElement.focus());
  }
  async creaCategoria(input: HTMLInputElement) {
    const nome = input.value.trim();
    if (!nome) return;
    if (this.cat.esiste(nome)) {
      this.snack.open('Esiste già una categoria con questo nome', undefined, { duration: 2000 });
      return;
    }
    this.conNuovaCategoria.set(false);
    this.nuovaCategoria = await this.cat.aggiungi(nome);
    this.form.controls.categoria.setValue(this.nuovaCategoria);
    this.mostraAltre.set(true);   // le nuove non sono scorciatoie: stanno in "Altre categorie"
  }

  scelta = toSignal(this.form.controls.categoria.valueChanges, { initialValue: '' });
  data = toSignal(this.form.controls.data.valueChanges, { initialValue: this.form.controls.data.value });
  importo = toSignal(this.form.controls.importo.valueChanges, { initialValue: null as number | null });
  sceltaTraAltre = computed(() => this.cat.altre().some(c => c.id === this.scelta()));
  /** Griglia delle "Altre categorie" (con "+ Nuova") in vista: aperta, o sempre se non ci sono scorciatoie. */
  altreAperte = computed(() => this.mostraAltre() || !this.cat.scorciatoie().length);
  coloreScelto = computed(() => (!this.perAltro() && this.cat.get(this.scelta())?.colore) || 'var(--muted)');

  ieri = computed(() => {
    const d = new Date(this.periodo.oggi() + 'T12:00');
    d.setDate(d.getDate() - 1);
    return d.toLocaleDateString('sv-SE');
  });
  altroGiorno = computed(() => this.data() !== this.periodo.oggi() && this.data() !== this.ieri());
  etichettaData = computed(() =>
    this.data() === this.periodo.oggi() ? 'Oggi' : this.data() === this.ieri() ? 'Ieri' : dataBreve(this.data()));

  constructor() {
    // Seleziona la prima scorciatoia, e riseleziona se la categoria scelta sparisce
    effect(() => {
      const attive = this.cat.attive();
      if (this.nuovaCategoria && this.scelta() === this.nuovaCategoria &&!this.cat.get(this.nuovaCategoria)) return;
      if (!attive.some(c => c.id === this.scelta())) {
        this.form.controls.categoria.setValue((this.cat.scorciatoie()[0] ?? attive[0])?.id ?? '');
      }
    });

    // Se cambia il giorno e il campo era su "oggi", passa al nuovo oggi
    let ieri = this.periodo.oggi();
    effect(() => {
      const nuovo = this.periodo.oggi();
      if (this.form.controls.data.value === ieri) this.form.controls.data.setValue(nuovo);
      ieri = nuovo;
    });  }

  scegli(id: string) { this.form.controls.categoria.setValue(id); }
  impostaData(d: string) { this.form.controls.data.setValue(d); }

  // ---- Importo: testo libero all'italiana (virgola), convertito in numero ----
  testoImporto = signal('');

  scriviImporto(input: HTMLInputElement) {
    let t = input.value.replace(/\./g, ',').replace(/[^\d,]/g, '');
    const v = t.indexOf(',');
    if (v >= 0) t = t.slice(0, v + 1) + t.slice(v + 1).replace(/,/g, '').slice(0, 2);   // una virgola, max 2 decimali
    t = t.replace(/^0+(?=\d)/, '').slice(0, 10);
    input.value = t;
    this.impostaImporto(t);
  }

  aggiungiImporto(n: number) {
    const tot = Math.round(((this.form.controls.importo.value ?? 0) + n) * 100) / 100;
    this.impostaImporto(Number.isInteger(tot) ? String(tot) : tot.toFixed(2).replace('.', ','));
  }

  azzeraImporto() { this.impostaImporto(''); }

  private impostaImporto(testo: string) {
    this.testoImporto.set(testo);
    const n = parseFloat(testo.replace(',', '.'));
    this.form.controls.importo.setValue(Number.isFinite(n) ? n : null);
  }

  // ---- A rate ----
  aRate = signal(false);
  opzioniRate = [2, 3, 4, 6, 10, 12];
  numRate = signal(3);
  modoRate = signal<'totale' | 'rata'>('totale');
  importiRate = computed(() => {
    const imp = this.importo() ?? 0;
    return this.modoRate() === 'totale' ? dividiInRate(imp, this.numRate()) : Array(this.numRate()).fill(imp) as number[];
  });
  totaleRate = computed(() => this.importiRate().reduce((s, x) => s + x, 0));
  /** Le date delle rate: la prima nel giorno scelto, le altre stesso giorno dei mesi successivi. */
  dateRate = computed(() => Array.from({ length: this.numRate() }, (_, i) => stessoGiornoTraMesi(this.data(), i)));
  mesiRate = computed(() => this.dateRate().map(d =>
    new Date(d + 'T12:00').toLocaleDateString('it-IT', { month: 'short', ...(d.slice(0, 4) !== this.data().slice(0, 4) ? { year: '2-digit' } : {}) })));

  // ---- In comune con il partner ----
  /** Solo Insieme: ogni spesa è in comune (la propria quota finisce comunque nel mese, come sempre). */
  sempreInComune = computed(() => modalita() === 'insieme');
  /** Solo Mese: nessuna spesa in comune. */
  maiInComune = computed(() => modalita() === 'mese');
  /** Parte dall'input (aperta da Insieme), ma si può accendere o spegnere a mano, tranne in Solo Insieme e Solo Mese. */
  inComune = linkedSignal(() => this.sempreInComune() || (!this.maiInComune() && this.comune()));
  /** Nome da mostrare anche se non è ancora stato impostato. */
  altro = computed(() => nomePartner() || 'Partner');
  pagatoDa = signal<'io' | 'altro'>('io');
  divisione = signal<'meta' | 'tutta'>('meta');
  /** Pagato da me, tutto per l'altro: non è una mia spesa, va tra gli acquisti (solo saldo). */
  perAltro = computed(() => this.inComune() && this.pagatoDa() === 'io' && this.divisione() === 'tutta');
  /** Lo scontrino intero: con le rate, la somma di tutte le rate. */
  private totaleComune = computed(() => this.aRate() ? this.totaleRate() : this.importo() ?? 0);
  mia = computed(() => this.perAltro() ? 0 : quotaMia(this.totaleComune(), this.pagatoDa(), this.divisione()));
  /** Quanto si sposta il saldo (in tutto, con le rate): la parte dell'altro se pago io, la mia se paga lui. */
  debito = computed(() => this.pagatoDa() === 'io' ? this.totaleComune() - this.mia() : this.mia());
  /** Fine del testo del bottone: "da dividere", "per Cristian", "per me". */
  perChi = computed(() => this.divisione() === 'meta' ? 'da dividere' : this.pagatoDa() === 'io' ? 'per ' + this.altro() : 'per me');

  /** Come form.valid, ma la categoria non serve per un acquisto fatto tutto per il partner. */
  valido() {
    const c = this.form.controls;
    return c.importo.valid && c.data.valid && (this.perAltro() || c.categoria.valid);
  }

  // ---- Salvataggio ----
  appenaAggiunta = signal(false);

  async salva() {
    if (!this.valido()) return;
    const v = this.form.getRawValue();
    const base = { categoria: v.categoria, nota: v.nota.trim() || undefined, appunti: v.appunti.trim() || undefined };

    if (this.inComune()) {
      // Una voce per rata (o una sola senza rate); ogni rata si divide da sé, come uno scontrino a parte.
      // Sempre da salvaComune: con la coppia collegata ogni voce va anche su Firestore.
      const gruppo = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const importi = this.aRate() ? this.importiRate() : [Number(v.importo)];
      const date = this.aRate() ? this.dateRate() : [v.data];
      const di = importi.length;
      const pagatoDa = this.pagatoDa(), divisione = this.divisione();
      for (const [i, totale] of importi.entries()) {
        const rata = di > 1 ? { rata: { gruppo, n: i + 1, di } } : {};
        if (this.perAltro()) {
          await salvaComune({ data: date[i], importo: totale, da: 'io', tipo: 'acquisto', nota: base.nota, appunti: base.appunti, ...rata }, 'saldi');
        } else {
          await salvaComune({
            ...base, data: date[i], importo: quotaMia(totale, pagatoDa, divisione), ...rata,
            condivisa: { totale, pagatoDa, ...(divisione === 'tutta' ? { divisione: 'tutta' as const } : {}) },
          } as Spesa, 'spese');
        }
      }
      this.snack.open(di > 1 ? `${di} rate in comune aggiunte, da ${nomeMese(date[0].slice(0, 7))} a ${nomeMese(date[di - 1].slice(0, 7))}`
        : v.data !== this.periodo.oggi() ? `Spesa in comune aggiunta al ${dataBreve(v.data)}` : 'Spesa in comune aggiunta',
        undefined, { duration: di > 1 ? 2800 : 2200 });
      this.aRate.set(false);
      // La scelta più comune; evita di registrare per sbaglio un altro acquisto "tutto per"
      this.divisione.set('meta');
      this.pagatoDa.set('io');
      // La prossima apertura riparte da come la chiede la shell (Home: spesa normale, Insieme: in comune)
      this.inComune.set(this.sempreInComune() || (!this.maiInComune() && this.comune()));
    } else if (this.aRate()) {
      const gruppo = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const importi = this.importiRate(), date = this.dateRate(), di = importi.length;
      await salvaSpese(importi.map((importo, i) => ({ ...base, data: date[i], importo, rata: { gruppo, n: i + 1, di } })));
      this.snack.open(`${di} rate aggiunte, da ${nomeMese(date[0].slice(0, 7))} a ${nomeMese(date[di - 1].slice(0, 7))}`, undefined, { duration: 2800 });
      this.aRate.set(false);
    } else {
      await salvaSpese([{ ...base, data: v.data, importo: Number(v.importo) }]);
      // Si torna subito alla Home: il messaggio conferma il salvataggio anche quando la spesa è di oggi
      this.snack.open(v.data !== this.periodo.oggi() ? `Spesa aggiunta al ${dataBreve(v.data)}` : 'Spesa aggiunta',
        undefined, { duration: 2200 });
    }

    // Torna sempre a oggi: evita di registrare per sbaglio altre spese nel giorno sbagliato
    this.form.patchValue({ nota: '', appunti: '', data: this.periodo.oggi() });
    this.conNota.set(false);
    this.impostaImporto('');
    this.appenaAggiunta.set(true);
    setTimeout(() => this.appenaAggiunta.set(false), 1600);
    // Durante le feste, tornati alla pagina, dal bottone "Aggiungi spesa" partono le stelline
    if (periodoDelleFeste(this.periodo.oggiFeste())) stellineSalvataggio.update(n => n + 1);
    this.salvata.emit();
  }
}
