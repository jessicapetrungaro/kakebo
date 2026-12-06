import { Component, computed, effect, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { db, speseDelMese, statoInsieme } from './db';
import { Saldo, Spesa, aggiungiMesi, dataBreve, nomeMese, quotaMia } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService, liveSignal } from './periodo.service';
import { nomePartner, salvaNomePartner } from './utente';
import { numeroAnimato } from './anima';
import { MarchioComponent } from './marchio.component';
import { accedi, account, messaggioErroreAccesso } from './account';
import { accettaInvito, condivisione, coppia, creaInvito, dimenticaInvito, eliminaComune, invitoRicevuto, leggiInvito, salvaComune } from './coppia';

/** Una riga dell'elenco del mese: spesa in comune o rimborso. */
type Voce = { tipo: 'spesa'; data: string; s: Spesa } | { tipo: 'saldo'; data: string; r: Saldo };

/**
 * Spese in comune, divise sempre a metà. Ogni spesa entra nel mese come una spesa normale
 * ma con la sola propria quota; il saldo dice chi deve quanto all'altro.
 * I rimborsi ("Segna come saldato") azzerano il saldo senza contare come spese.
 */
@Component({
  selector: 'app-insieme',
  standalone: true,
  imports: [DecimalPipe, MatSnackBarModule, MarchioComponent],
  template: `
    <div class="page">

      <!-- SALDO: chi deve quanto, da tutte le spese in comune non ancora saldate -->
      <section class="card eroe fade" [style.--c]="saldo() > 0 ? 'var(--pos)' : saldo() < 0 ? 'var(--neg)' : 'var(--accento)'">
        <span class="bagliore" aria-hidden="true"></span>
        <span class="label">Saldo con {{ altro() }}</span>
        @if (saldo() === 0) {
          <span class="big">Siete in pari</span>
          <span class="sub">I conti quadrano</span>
          <!-- In pari: il marchio si disegna ogni volta che il saldo torna a zero (o si apre la pagina) -->
          <app-marchio class="segno-pari" animato aria-hidden="true" />
        } @else {
          <span class="sub forte">{{ saldo() > 0 ? altro() + ' ti deve' : 'Devi a ' + altro() }}</span>
          <span class="big num">€ {{ saldoAnimato() | number: '1.2-2' }}</span>
          <div class="azioni-saldo">
            <button type="button" class="pieno" (click)="salda()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
              Segna come saldato
            </button>
            <button type="button" class="vuoto-btn" (click)="condividi()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13" /></svg>
              Condividi
            </button>
          </div>
        }
      </section>

      <!-- CONDIVISIONE: le spese in comune su entrambi i telefoni (account Google + invito) -->
      @if (account() !== undefined) {
        @if (condivisione()) {
          <p class="collegati fade">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
            Condivise con {{ altro() }}: ognuno vede le stesse spese in comune
          </p>
        } @else if (!account()) {
          <section class="card collega fade">
            <span class="testo">
              <b>{{ invito() ? 'Hai ricevuto un invito' : 'Condividi con ' + altro() }}</b>
              <small>{{ invito() ? 'Accedi con Google per accettarlo' : 'Accedi con Google per vedere entrambi le stesse spese in comune' }}</small>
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
        } @else if (coppia() !== undefined) {
          <section class="card collega fade">
            <span class="testo">
              <b>Condividi con {{ altro() }}</b>
              <small>{{ linkInviato() ? 'Quando ' + altro() + ' apre il link e accede con Google, siete collegati' : 'Manda un link: vedrete entrambi le stesse spese in comune' }}</small>
            </span>
            <button type="button" class="pieno" [disabled]="lavoro()" (click)="invita()">{{ linkInviato() ? 'Rimanda' : 'Invita' }}</button>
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

      <!-- NUOVA SPESA IN COMUNE -->
      <section class="card nuova fade" style="animation-delay:.05s">
        <span class="label">Nuova spesa con {{ altro() }}</span>

        <label class="campo">
          <span class="eur">€</span>
          <input #imp type="text" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Importo totale in euro"
                 [value]="testoImporto()" (input)="scriviImporto(imp)" />
          <small>totale</small>
        </label>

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

        <!-- Un acquisto fatto tutto per l'altro non è una mia spesa: niente categoria -->
        @if (!perAltro()) {
        <span class="label">Categoria</span>
        <div class="chips">
          @for (c of cat.attive(); track c.id) {
            <button type="button" class="chip" [class.on]="categoria() === c.id" [style.--c]="c.colore"
                    [attr.aria-pressed]="categoria() === c.id" (click)="categoria.set(c.id)">
              <i class="dot"></i>{{ c.nome }}
            </button>
          }
        </div>
        }

        <div class="riga2">
          <label class="mini"><span class="label">Giorno</span>
            <input type="date" [value]="data()" [max]="periodo.oggi()" (input)="data.set($any($event.target).value)" /></label>
          <label class="mini largo"><span class="label">Nota</span>
            <input type="text" [value]="nota()" [placeholder]="perAltro() ? 'Es. scarpe' : 'Es. supermercato'" autocomplete="off" (input)="nota.set($any($event.target).value)" /></label>
        </div>

        @if (importo()) {
          <div class="anteprima">
            <span>Nel tuo mese <b class="num">{{ perAltro() ? 'niente' : '€ ' + (mia() | number: '1.2-2') }}</b></span>
            <span>{{ pagatoDa() === 'io' ? altro() + ' ti deve' : 'Devi a ' + altro() }} <b class="num">€ {{ debito() | number: '1.2-2' }}</b></span>
          </div>
        }

        <button type="button" class="invia" [class.fatto]="appenaAggiunta()" [disabled]="!valida() && !appenaAggiunta()" (click)="aggiungi()">
          @if (appenaAggiunta()) { ✓ Spesa aggiunta }
          @else if (importo() && divisione() === 'meta') { Aggiungi € {{ importo() | number: '1.2-2' }} da dividere }
          @else if (importo()) { Aggiungi € {{ importo() | number: '1.2-2' }} {{ pagatoDa() === 'io' ? 'per ' + altro() : 'per me' }} }
          @else { Aggiungi spesa }
        </button>
      </section>

      <!-- ELENCO DEL MESE -->
      <section class="blocco fade" style="animation-delay:.1s">
        <div class="nav">
          <button type="button" class="freccia" aria-label="Mese precedente" (click)="vai(-1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" /></svg>
          </button>
          <span class="mese">{{ nomeMese(mese()) }}</span>
          <button type="button" class="freccia" aria-label="Mese successivo" [disabled]="mese() >= periodo.meseCorrente()" (click)="vai(1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
          </button>
        </div>

        @if (voci().length) {
          <div class="totali num">
            <span>Spese con {{ altro() }} <b>€ {{ totaleMese() | number: '1.2-2' }}</b></span>
            <span>La tua parte <b>€ {{ tuaMetaMese() | number: '1.2-2' }}</b></span>
          </div>
        }

        <div class="card lista">
          @for (v of voci(); track v.tipo + (v.tipo === 'spesa' ? v.s.id : v.r.id)) {
            @if (v.tipo === 'spesa') {
              <div class="voce" [style.--c]="cat.colore(v.s.categoria)">
                <i class="pallino"></i>
                <span class="testo">
                  <span class="titolo">{{ v.s.nota || cat.get(v.s.categoria)?.nome || 'Spesa' }}</span>
                  <small>{{ dataBreve(v.s.data) }} · pagato da {{ v.s.condivisa!.pagatoDa === 'io' ? 'te' : altro() }}</small>
                </span>
                <span class="importi num">
                  <b>€ {{ v.s.condivisa!.totale | number: '1.2-2' }}</b>
                  <small>{{ v.s.condivisa!.divisione === 'tutta' ? 'tutta tua' : 'tua metà € ' + (v.s.importo | number: '1.2-2') }}</small>
                </span>
                <button type="button" class="x" aria-label="Elimina spesa" (click)="eliminaSpesa(v.s)">×</button>
              </div>
            } @else {
              @if (v.r.tipo === 'acquisto') {
                <!-- Acquisto fatto tutto per l'altra persona (borsa della spesa): sposta il saldo, non è una mia spesa -->
                <div class="voce acquisto">
                  <svg class="icona-acq" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8h13l-1 12.5h-11zM9 8V6.5a3 3 0 0 1 6 0V8" /></svg>
                  <span class="testo">
                    <span class="titolo">{{ v.r.nota || 'Acquisto per ' + (v.r.da === 'io' ? altro() : 'te') }}</span>
                    <small>{{ dataBreve(v.r.data) }} · {{ v.r.da === 'io' ? 'per ' + altro() : 'da ' + altro() }}</small>
                  </span>
                  <span class="importi num"><b>€ {{ v.r.importo | number: '1.2-2' }}</b><small>non nel tuo mese</small></span>
                  <button type="button" class="x" aria-label="Elimina acquisto" (click)="eliminaSaldo(v.r)">×</button>
                </div>
              } @else {
              <div class="voce rimborso">
                <i class="icona-rimb" aria-hidden="true">⇄</i>
                <span class="testo">
                  <span class="titolo">Rimborso</span>
                  <small>{{ dataBreve(v.r.data) }} · {{ v.r.da === 'io' ? 'hai dato a ' + altro() : altro() + ' ti ha dato' }}</small>
                </span>
                <span class="importi num"><b>€ {{ v.r.importo | number: '1.2-2' }}</b></span>
                <button type="button" class="x" aria-label="Elimina rimborso" (click)="eliminaSaldo(v.r)">×</button>
              </div>
              }
            }
          } @empty {
            <p class="vuoto"><app-marchio class="segno-vuoto" aria-hidden="true" />Nessuna spesa con {{ altro() }} in questo mese.</p>
          }
        </div>
        <p class="nota-info">Le spese compaiono anche nel Mese con la sola tua parte (data, categoria e nota si cambiano da lì). Gli acquisti fatti tutti per {{ altro() }} contano solo nel saldo.</p>
      </section>
    </div>`,
  styles: [`
    .page{gap:18px}
    .card{background:var(--card);border-radius:22px;box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .blocco{display:flex;flex-direction:column;gap:10px}
    svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}

    /* ---------- Saldo ---------- */
    .eroe{position:relative;overflow:hidden;isolation:isolate;padding:18px;display:flex;flex-direction:column;gap:6px;
          background:color-mix(in srgb,var(--c) 8%,var(--card));
          box-shadow:0 0 0 1px color-mix(in srgb,var(--c) 22%,var(--line)),0 10px 28px -18px color-mix(in srgb,var(--c) 60%,transparent);
          transition:background .45s,box-shadow .45s}
    .bagliore{position:absolute;z-index:-1;width:240px;height:240px;right:-80px;top:-100px;border-radius:50%;
              background:var(--c);opacity:.15;filter:blur(42px)}
    .big{font-size:38px;font-weight:700;letter-spacing:-.04em;line-height:1.1}
    .segno-pari{position:absolute;right:20px;top:50%;margin-top:-30px;font-size:60px}
    .segno-vuoto{display:block;margin:0 auto 10px;font-size:40px;opacity:.35}
    .sub{font-size:13px;color:var(--muted)}
    .sub.forte{font-size:15px;font-weight:600;color:var(--ink)}
    .azioni-saldo{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
    .azioni-saldo button{display:flex;align-items:center;gap:6px;border:none;border-radius:14px;padding:10px 14px;
                         font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;transition:transform .12s}
    .azioni-saldo button:active{transform:scale(.96)}
    .azioni-saldo svg{width:16px;height:16px;stroke-width:2.2}
    .pieno{background:var(--accento);color:var(--su-accento);box-shadow:var(--accento-ombra)}
    .vuoto-btn{background:color-mix(in srgb,var(--card) 70%,transparent);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}

    /* ---------- Condivisione ---------- */
    .collega{display:flex;align-items:center;gap:12px;padding:14px 16px}
    .collega button,.bottoni button{flex:none;border:none;border-radius:14px;padding:10px 16px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}
    .collega button:disabled{opacity:.5;cursor:default}
    .bottoni{display:flex;gap:6px;flex:none}
    .collegati{display:flex;align-items:center;gap:6px;margin:-4px 4px 0;font-size:12.5px;color:var(--muted)}
    .collegati svg{width:15px;height:15px;flex:none;fill:none;stroke:var(--pos);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}

    /* ---------- Nome ---------- */
    .chiedi-nome{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;
                 box-shadow:0 0 0 1.5px var(--accento),0 4px 14px -10px var(--ombra)}
    .testo{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
    .testo b{font-weight:600}
    .testo small{font-size:12px;color:var(--muted)}
    .chiedi-nome input{width:40%;min-width:0;text-align:right;border:none;outline:none;background:transparent;font:inherit;color:var(--ink);padding:6px 0}

    /* ---------- Nuova spesa ---------- */
    .nuova{display:flex;flex-direction:column;gap:10px;padding:18px}
    .campo{display:flex;align-items:baseline;gap:6px;cursor:text;margin-bottom:4px}
    .eur{font-size:26px;font-weight:500;color:var(--muted)}
    .campo input{flex:1;min-width:0;border:none;outline:none;background:transparent;font:inherit;font-size:44px;font-weight:650;
                 letter-spacing:-.04em;color:var(--ink);padding:0;line-height:1.1}
    .campo input::placeholder{color:var(--muted);opacity:.35}
    .campo small{color:var(--muted);font-size:13px}

    .modo{position:relative;display:grid;grid-template-columns:1fr 1fr;padding:3px;border-radius:14px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line)}
    .modo .thumb{position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:11px;background:var(--accento);
                 transition:transform .35s cubic-bezier(.34,1.3,.5,1)}
    .modo .thumb.destra{transform:translateX(100%)}
    .modo button{position:relative;z-index:1;border:none;background:none;padding:10px 4px;font:inherit;font-size:14px;font-weight:600;
                 color:var(--muted);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:color .25s}
    .modo button.on{color:var(--su-accento)}

    .chips{display:flex;flex-wrap:wrap;gap:8px}
    .chip{display:flex;align-items:center;border:none;border-radius:999px;padding:8px 13px;font:inherit;font-size:13px;color:var(--ink);
          background:var(--field);box-shadow:inset 0 0 0 1px var(--line);cursor:pointer;transition:background .2s,box-shadow .2s}
    .chip .dot{margin-right:7px}
    .chip.on{background:color-mix(in srgb,var(--c) 14%,var(--card));box-shadow:inset 0 0 0 1.5px var(--c);font-weight:600}

    .riga2{display:grid;grid-template-columns:auto 1fr;gap:10px;margin-top:2px}
    .mini{display:flex;flex-direction:column;gap:6px;min-width:0}
    .mini input{font:inherit;font-size:14px;padding:10px 12px;border-radius:12px;border:none;background:var(--field);
                box-shadow:inset 0 0 0 1px var(--line);color:var(--ink);min-width:0}
    .mini input:focus{outline:none;box-shadow:inset 0 0 0 1.5px var(--ink)}

    .anteprima{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;padding:11px 14px;border-radius:14px;font-size:13px;
               background:color-mix(in srgb,var(--pos) 9%,var(--card));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--pos) 22%,var(--line))}
    .anteprima b{font-weight:700}

    .invia{height:54px;margin-top:4px;border:none;border-radius:18px;background:var(--accento);color:var(--su-accento);
           font:inherit;font-size:15.5px;font-weight:650;cursor:pointer;box-shadow:var(--accento-ombra);transition:background .35s,opacity .25s,transform .12s}
    .invia:active:not(:disabled){transform:scale(.98)}
    .invia:disabled{opacity:.3;cursor:default;box-shadow:none}
    .invia.fatto{background:var(--pos);color:#fff;opacity:1}

    /* ---------- Elenco ---------- */
    .nav{display:flex;align-items:center;justify-content:space-between}
    .mese{font-size:16px;font-weight:650;text-transform:capitalize}
    .freccia{display:grid;place-items:center;width:34px;height:34px;border:none;border-radius:50%;cursor:pointer;color:var(--ink);
             background:var(--card);box-shadow:inset 0 0 0 1px var(--line)}
    .freccia svg{width:17px;height:17px;stroke-width:2.2}
    .freccia:disabled{opacity:.3;cursor:default}
    .totali{display:flex;justify-content:space-between;padding:0 4px;font-size:12.5px;color:var(--muted)}
    .totali b{color:var(--ink);font-weight:650}
    .lista{padding:0 6px 0 16px}
    .voce{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line)}
    .voce:first-child{border-top:none}
    .pallino{flex:none;width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 18%,transparent)}
    .icona-rimb{flex:none;width:10px;text-align:center;font-style:normal;color:var(--muted)}
    .icona-acq{flex:none;width:16px;height:16px;margin:0 -3px;color:var(--muted)}
    .titolo{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:550}
    .importi{display:flex;flex-direction:column;align-items:flex-end;flex:none}
    .importi b{font-weight:650}
    .importi small{font-size:11.5px;color:var(--muted)}
    .rimborso .titolo{color:var(--muted)}
    .x{flex:none;width:32px;height:32px;border:none;border-radius:50%;background:none;color:var(--muted);font-size:20px;line-height:1;cursor:pointer}
    .x:hover{background:color-mix(in srgb,var(--neg) 10%,transparent);color:var(--neg)}
    .vuoto{margin:0;padding:18px 10px 18px 0;font-size:13px;color:var(--muted);text-align:center}
    .nota-info{margin:0 4px;font-size:12px;color:var(--muted);line-height:1.45}

    @media (prefers-reduced-motion:reduce){.eroe,.modo .thumb,.invia{transition:none}}
  `],
})
export class InsiemeComponent {
  periodo = inject(PeriodoService);
  cat = inject(CategorieService);
  private snack = inject(MatSnackBar);
  dataBreve = dataBreve;
  nomeMese = nomeMese;

  nome = nomePartner;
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
  linkInviato = signal(false);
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
      const link = await creaInvito();
      const testo = `Dividiamo le spese su Quadra: apri il link e accedi con Google ${link}`;
      try {
        if (navigator.share) { await navigator.share({ text: testo }); this.linkInviato.set(true); return; }
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
      await navigator.clipboard?.writeText(link);
      this.linkInviato.set(true);
      this.snack.open('Link copiato: mandalo a ' + this.altro(), undefined, { duration: 3000 });
    });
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
  private stato = toSignal(from(liveQuery(statoInsieme)), { initialValue: { saldo: 0, usato: false } });
  saldo = computed(() => this.stato().saldo);
  saldoAnimato = numeroAnimato(computed(() => Math.abs(this.saldo())));

  async salda() {
    const s = this.saldo();
    if (!s) return;
    // Se l'altro mi doveva dei soldi, è lui ad avermeli dati, e viceversa
    const r: Saldo = { data: this.periodo.oggi(), importo: Math.abs(s), da: s > 0 ? 'altro' : 'io' };
    const salvato = await salvaComune(r, 'saldi');
    const ref = this.snack.open('Saldo azzerato', 'Annulla', { duration: 6000 });
    ref.onAction().subscribe(() => eliminaComune(salvato, 'saldi'));
  }

  async condividi() {
    const s = this.saldo();
    const imp = Math.abs(s).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const testo = s > 0 ? `Quadra: mi devi € ${imp} per le spese in comune.` : `Quadra: ti devo € ${imp} per le spese in comune.`;
    try {
      if (navigator.share) { await navigator.share({ text: testo }); return; }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    await navigator.clipboard?.writeText(testo);
    this.snack.open('Testo copiato', undefined, { duration: 1800 });
  }

  // ---- Nuova spesa in comune ----
  testoImporto = signal('');
  importo = computed(() => {
    const n = parseFloat(this.testoImporto().replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  });
  pagatoDa = signal<'io' | 'altro'>('io');
  categoria = signal('');
  data = signal(this.periodo.oggi());
  nota = signal('');
  divisione = signal<'meta' | 'tutta'>('meta');
  /** Pagato da me, tutto per l'altro: non è una mia spesa, va tra gli acquisti (solo saldo). */
  perAltro = computed(() => this.pagatoDa() === 'io' && this.divisione() === 'tutta');
  mia = computed(() => this.perAltro() ? 0 : quotaMia(this.importo() ?? 0, this.pagatoDa(), this.divisione()));
  /** Quanto si sposta il saldo: la parte dell'altro se pago io, la mia se paga lui. */
  debito = computed(() => this.pagatoDa() === 'io' ? (this.importo() ?? 0) - this.mia() : this.mia());
  valida = computed(() => !!this.importo() && (this.perAltro() || !!this.categoria()) && !!this.data() && this.data() <= this.periodo.oggi());
  appenaAggiunta = signal(false);

  constructor() {
    // Prima categoria disponibile, e riseleziona se quella scelta viene archiviata
    effect(() => {
      const attive = this.cat.attive();
      if (!attive.some(c => c.id === this.categoria())) this.categoria.set((this.cat.scorciatoie()[0] ?? attive[0])?.id ?? '');
    });
  }

  scriviImporto(input: HTMLInputElement) {
    let t = input.value.replace(/\./g, ',').replace(/[^\d,]/g, '');
    const v = t.indexOf(',');
    if (v >= 0) t = t.slice(0, v + 1) + t.slice(v + 1).replace(/,/g, '').slice(0, 2);
    t = t.replace(/^0+(?=\d)/, '').slice(0, 10);
    input.value = t;
    this.testoImporto.set(t);
  }

  async aggiungi() {
    const totale = this.importo();
    if (!this.valida() || !totale) return;
    const data = this.data(), nota = this.nota().trim() || undefined;
    if (this.perAltro()) {
      await salvaComune({ data, importo: totale, da: 'io', tipo: 'acquisto', nota }, 'saldi');
    } else {
      await salvaComune({
        data, categoria: this.categoria(), nota, importo: this.mia(),
        condivisa: { totale, pagatoDa: this.pagatoDa(), ...(this.divisione() === 'tutta' ? { divisione: 'tutta' as const } : {}) },
      } as Spesa, 'spese');
    }
    if (data.slice(0, 7) !== this.mese()) this.mese.set(data.slice(0, 7));
    this.testoImporto.set('');
    this.nota.set('');
    this.divisione.set('meta');   // la scelta più comune; evita di registrare per sbaglio un altro acquisto "tutto per"
    this.data.set(this.periodo.oggi());
    this.appenaAggiunta.set(true);
    setTimeout(() => this.appenaAggiunta.set(false), 1600);
  }

  // ---- Elenco del mese ----
  mese = signal(this.periodo.meseCorrente());
  private cambioMese = effect(() => { this.mese.set(this.periodo.meseCorrente()); });

  private datiMese = liveSignal(this.mese, async k => {
    const [spese, saldi] = await Promise.all([
      speseDelMese(k),
      db.saldi.where('data').between(k + '-01', k + '-31', true, true).toArray(),
    ]);
    return { spese: spese.filter(s => !!s.condivisa), saldi };
  }, { spese: [] as Spesa[], saldi: [] as Saldo[] });

  voci = computed<Voce[]>(() => {
    const { spese, saldi } = this.datiMese();
    return [
      ...spese.map(s => ({ tipo: 'spesa' as const, data: s.data, s })),
      ...saldi.map(r => ({ tipo: 'saldo' as const, data: r.data, r })),
    ].sort((a, b) => b.data.localeCompare(a.data));
  });
  totaleMese = computed(() => this.datiMese().spese.reduce((t, s) => t + s.condivisa!.totale, 0)
    + this.datiMese().saldi.filter(r => r.tipo === 'acquisto').reduce((t, r) => t + r.importo, 0));
  tuaMetaMese = computed(() => this.datiMese().spese.reduce((t, s) => t + s.importo, 0));

  vai(n: number) {
    const k = aggiungiMesi(this.mese(), n);
    if (k <= this.periodo.meseCorrente()) this.mese.set(k);
  }

  async eliminaSpesa(s: Spesa) {
    const annulla = await eliminaComune(s, 'spese');
    const ref = this.snack.open('Spesa in comune eliminata', 'Annulla', { duration: 5000 });
    ref.onAction().subscribe(annulla);
  }

  async eliminaSaldo(r: Saldo) {
    const annulla = await eliminaComune(r, 'saldi');
    const ref = this.snack.open(r.tipo === 'acquisto' ? 'Acquisto eliminato' : 'Rimborso eliminato', 'Annulla', { duration: 5000 });
    ref.onAction().subscribe(annulla);
  }
}
