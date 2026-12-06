import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DecimalPipe } from '@angular/common';
import { db, speseDelMese } from './db';
import { eliminaComune, salvaComune } from './coppia';
import { Mese, Spesa, aggiungiMesi, dataBreve, meseVuoto, nomeMese, righeCategorie } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService, liveSignal } from './periodo.service';
import { MarchioComponent } from './marchio.component';
import { numeroAnimato } from './anima';
import { nomePartner } from './utente';

interface Giorno { data: string; etichetta: string; totale: number; spese: Spesa[] }

@Component({
  selector: 'app-summary',
  standalone: true,
  imports: [DecimalPipe, MatSnackBarModule, MarchioComponent],
  template: `
    <div class="page">

      <!-- RIEPILOGO: card tinta di verde (o rosso se si è sforato il budget) -->
      <section class="card eroe fade" [style.--c]="residuo() < 0 ? 'var(--neg)' : 'var(--pos)'">
        <span class="bagliore" aria-hidden="true"></span>
        <div class="nav">
          <button type="button" class="freccia" aria-label="Mese precedente" (click)="vai(-1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" /></svg>
          </button>
          <span class="mese">{{ nomeMese() }}</span>
          <button type="button" class="freccia" aria-label="Mese successivo" [disabled]="corrente()" (click)="vai(1)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
          </button>
        </div>
        @if (!corrente()) {
          <button type="button" class="torna" (click)="periodo.meseSelezionato.set(periodo.meseCorrente())">
            Mese passato · torna al mese corrente
          </button>
        }

        <span class="label">{{ corrente() ? 'Ancora disponibili' : 'Rimasti a fine mese' }}</span>
        <span class="big num" [class.neg]="residuo() < 0">€ {{ residuoAnimato() | number: '1.2-2' }}</span>
        <div class="meter" [class.oltre]="residuo() < 0"><div [style.width.%]="usato()"></div></div>
        <span class="sub">€ {{ totale() | number: '1.2-2' }} spesi su € {{ budget() | number: '1.2-2' }} di budget</span>

        @if (alGiorno() !== null) {
          <span class="giorno">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2" /></svg>
            <span>Circa <b class="num">€ {{ alGiorno() | number: '1.2-2' }}</b> al giorno per {{ giorniRimasti() }} {{ giorniRimasti() === 1 ? 'giorno' : 'giorni' }}</span>
          </span>
        }
      </section>

      <!-- ENTRATE E BUDGET DEL MESE: riga compatta che si apre per modificare -->
      <section class="card impostazioni fade" style="animation-delay:.04s" [class.aperta]="impAperte()" [class.invito]="mancaEntrate()">
        <button type="button" class="imp-testa" [attr.aria-expanded]="impAperte()" (click)="impAperte.set(!impAperte())">
          <span class="imp-icona" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M15 5v4M4 12h3M11 12h9M9 10v4M4 17h11M19 17h1M17 15v4" /></svg>
          </span>
          <span class="testo">
            <span class="imp-titolo">Entrate e budget di {{ soloMese() }}</span>
            @if (mancaEntrate()) {
              <small>Imposta le entrate per calcolare il budget</small>
            } @else {
              <small class="num">Entrate € {{ mese().entrate | number: '1.0-0' }} · Fisse € {{ mese().speseFisse | number: '1.0-0' }} · Risparmio € {{ mese().risparmio | number: '1.0-0' }}</small>
            }
          </span>
          <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.5 6 6 6-6" /></svg>
        </button>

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

      <!-- PER CATEGORIA -->
      <section class="card categorie fade" style="animation-delay:.08s">
        <div class="testa-cat">
          <span class="label">Per categoria</span>
          <b class="num">€ {{ totale() | number: '1.2-2' }}</b>
        </div>
        <div class="segmenti" role="img" [attr.aria-label]="descrizioneSegmenti()">
          @for (r of righe(); track r.c.id) {
            @if (r.tot > 0) { <span [style.flex-grow]="r.tot" [style.background]="r.c.colore"></span> }
          }
          @if (totale() === 0) { <span class="barra-vuota"></span> }
        </div>
        <div class="leggenda">
          @for (r of righe(); track r.c.id) {
            <div class="voce-leg" [class.zero]="r.tot === 0" [style.--c]="r.c.colore">
              <span class="n"><i class="dot"></i>{{ r.c.nome }}</span>
              <small class="num">€ {{ r.tot | number: '1.2-2' }} · {{ perc(r.tot) | number: '1.0-0' }}%</small>
            </div>
          }
        </div>
      </section>

      <!-- SPESE DEL MESE, raggruppate per giorno -->
      <section class="blocco fade" style="animation-delay:.12s">
        <span class="label">Spese del mese · {{ spese().length }}</span>
        @for (g of giorni(); track g.data) {
          <div class="card lista spese">
            <div class="giornata"><span>{{ g.etichetta }}</span><span class="num">€ {{ g.totale | number: '1.2-2' }}</span></div>
            @for (s of g.spese; track s.id) {
              <!-- Riga: toccando si apre la modifica; la X accanto elimina subito (con "Annulla" nel messaggio) -->
              <div class="riga-spesa">
              <button type="button" class="spesa" [class.aperta]="bozza()?.id === s.id" [style.--c]="cat.colore(s.categoria)"
                      [attr.aria-expanded]="bozza()?.id === s.id" (click)="apriSpesa(s)">
                <i class="pallino"></i>
                <span class="testo">
                  <span class="titolo">{{ s.nota || cat.get(s.categoria)?.nome || 'Spesa' }}</span>
                  @if (s.nota || s.rata || s.condivisa) {
                    <small>@if (s.rata) { <i class="rata">Rata {{ s.rata.n }}/{{ s.rata.di }}</i> }@if (s.condivisa) { <i class="rata">{{ s.daAltro ? 'Aggiunta da ' + altro() : s.condivisa.divisione === 'tutta' ? 'Pagata da ' + altro() : 'In comune' }}</i> }{{ s.nota ? cat.get(s.categoria)?.nome : '' }}</small>
                  }
                </span>
                <span class="num imp">€ {{ s.importo | number: '1.2-2' }}</span>
              </button>
              <button type="button" class="x" [attr.aria-label]="'Elimina ' + (s.nota || cat.get(s.categoria)?.nome || 'spesa')"
                      title="Elimina" (click)="eliminaSpesa(s)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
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
                      <label class="largo"><span class="label">Categoria</span>
                        <select [value]="b.categoria" (change)="aggiorna('categoria', $any($event.target).value)">
                          @for (c of categorieScelta(b.categoria); track c.id) {
                            <option [value]="c.id" [selected]="c.id === b.categoria">{{ c.nome }}</option>
                          }
                        </select></label>
                      <label class="largo"><span class="label">Nota</span>
                        <input type="text" [value]="b.nota ?? ''" placeholder="Facoltativa" (input)="aggiorna('nota', $any($event.target).value)" /></label>
                    </div>
                    <div class="azioni">
                      <button type="button" class="elimina" (click)="eliminaSpesa(s)">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9 7V4.5h6V7" /></svg>
                        Elimina
                      </button>
                      @if (s.rata) {
                        <button type="button" class="elimina tutte" (click)="eliminaRate(s)">Tutte le rate</button>
                      }
                      <span class="spazio"></span>
                      <button type="button" class="annulla" (click)="bozza.set(null)">Annulla</button>
                      <button type="button" class="salva" [disabled]="!valida(b)" (click)="salvaSpesa(b)">Salva</button>
                    </div>
                  </div>
                }
              }
            }
          </div>
        } @empty {
          <div class="card vuoto">
            <app-marchio class="segno-vuoto" aria-hidden="true" />
            Nessuna spesa registrata in questo mese.
          </div>
        }
      </section>

    </div>`,
  styles: [`
    .page{gap:18px}
    .card{background:var(--card);border-radius:22px;box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .blocco{display:flex;flex-direction:column;gap:10px}
    .blocco > .label{padding-left:4px}
    .neg{color:var(--neg)}
    svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}

    /* ---------- Riepilogo ---------- */
    .eroe{position:relative;overflow:hidden;isolation:isolate;padding:14px 18px 18px;display:flex;flex-direction:column;gap:8px;
          background:color-mix(in srgb,var(--c) 7%,var(--card));
          box-shadow:0 0 0 1px color-mix(in srgb,var(--c) 20%,var(--line)),0 10px 28px -18px color-mix(in srgb,var(--c) 60%,transparent);
          transition:background .45s,box-shadow .45s}
    .bagliore{position:absolute;z-index:-1;width:240px;height:240px;right:-80px;top:-100px;border-radius:50%;
              background:var(--c);opacity:.15;filter:blur(42px);transition:background .45s}
    .nav{display:flex;align-items:center;justify-content:space-between;margin:0 -8px 6px}
    .mese{font-size:17px;font-weight:650;letter-spacing:-.01em;text-transform:capitalize}
    .freccia{display:grid;place-items:center;width:36px;height:36px;border:none;border-radius:50%;cursor:pointer;color:var(--ink);
             background:color-mix(in srgb,var(--card) 70%,transparent);box-shadow:inset 0 0 0 1px var(--line);transition:transform .12s,opacity .2s}
    .freccia svg{width:18px;height:18px;stroke-width:2.2}
    .freccia:active:not(:disabled){transform:scale(.9)}
    .freccia:disabled{opacity:.25;cursor:default}
    .torna{align-self:flex-start;margin:-4px 0 4px;border:none;border-radius:999px;padding:5px 11px;font:inherit;font-size:12px;font-weight:550;
           cursor:pointer;color:var(--ink);background:color-mix(in srgb,var(--c) 14%,transparent)}
    .big{font-size:46px;font-weight:650;letter-spacing:-.04em;line-height:1.05}
    .meter{height:8px;border-radius:999px;background:color-mix(in srgb,var(--ink) 9%,transparent);overflow:hidden;margin-top:6px}
    .meter > div{height:100%;border-radius:inherit;background:var(--ink);transition:width .8s cubic-bezier(.2,.8,.3,1)}
    .meter.oltre > div{background:var(--neg)}
    .sub{font-size:13px;color:var(--muted)}
    .giorno{display:flex;align-items:center;gap:8px;margin-top:6px;padding:10px 12px;border-radius:14px;font-size:13px;color:var(--muted);
            background:color-mix(in srgb,var(--card) 65%,transparent);box-shadow:inset 0 0 0 1px var(--line)}
    .giorno svg{width:17px;height:17px;flex:none}
    .giorno b{color:var(--ink);font-weight:650}

    /* ---------- Liste ---------- */
    .lista{padding:4px 16px}
    .pallino{flex:none;width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 18%,transparent)}
    .n{display:flex;align-items:center;gap:12px;flex:1;min-width:0}
    .imp{font-weight:600}
    .categorie{padding:16px 18px;display:flex;flex-direction:column;gap:12px}
    .testa-cat{display:flex;justify-content:space-between;align-items:baseline}
    .testa-cat b{font-size:14px;font-weight:650}
    .segmenti{display:flex;gap:2px;height:8px}
    .segmenti span{flex-basis:0;min-width:4px;border-radius:999px;transition:flex-grow .6s cubic-bezier(.2,.8,.3,1)}
    .segmenti .barra-vuota{flex:1;background:var(--track)}
    .leggenda{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px}
    .voce-leg{display:flex;flex-direction:column;gap:1px;min-width:0;font-size:13px}
    .voce-leg .n{gap:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
    .voce-leg .dot{width:8px;height:8px;margin-right:7px;vertical-align:1px}
    .voce-leg small{padding-left:15px;font-size:12px;color:var(--muted)}
    .voce-leg.zero{opacity:.5}

    /* ---------- Spese ---------- */
    .spese{padding-top:2px}
    .giornata{display:flex;justify-content:space-between;padding:12px 0 6px;font-size:12px;font-weight:600;color:var(--muted);letter-spacing:.02em}
    .riga-spesa{display:flex;align-items:center;gap:6px;border-top:1px solid var(--line)}
    .giornata + .riga-spesa{border-top:none}
    .spesa{display:flex;flex:1;align-items:center;gap:12px;min-width:0;padding:12px 0;border:none;
           background:none;font:inherit;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    /* X per eliminare al volo: discreta, rossa solo quando la si tocca */
    .x{display:grid;place-items:center;flex:none;width:32px;height:32px;margin-right:-6px;padding:0;border:none;border-radius:50%;
       background:none;color:var(--muted);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .15s,color .15s,transform .12s}
    .x svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
    .x:hover,.x:active{color:var(--neg);background:color-mix(in srgb,var(--neg) 12%,transparent)}
    .x:active{transform:scale(.9)}
    .spesa:active{opacity:.6}
    .spesa .testo{flex:1}
    .testo{display:flex;flex-direction:column;min-width:0}
    .titolo{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .testo small{color:var(--muted);font-size:12px}
    .modifica{margin:0 -8px 12px;padding:14px 12px;border-radius:16px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line);
              display:flex;flex-direction:column;gap:14px;animation:fade .25s ease-out}
    .campi{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .campi label{display:flex;flex-direction:column;gap:5px;min-width:0}
    .campi .largo{grid-column:1/-1}
    .campi input,.campi select{font:inherit;color:var(--ink);background:var(--card);border:none;border-radius:12px;padding:10px 12px;
                               box-shadow:0 0 0 1px var(--line);min-width:0;width:100%;box-sizing:border-box;transition:box-shadow .2s}
    .campi input:focus,.campi select:focus{outline:none;box-shadow:0 0 0 1.5px var(--ink)}
    .azioni{display:flex;align-items:center;gap:8px}
    .spazio{flex:1}
    .azioni button{border:none;border-radius:999px;padding:9px 14px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;transition:transform .12s,opacity .2s}
    .azioni button:active:not(:disabled){transform:scale(.95)}
    .elimina{display:flex;align-items:center;gap:6px;color:var(--neg);background:color-mix(in srgb,var(--neg) 10%,transparent)}
    .elimina svg{width:15px;height:15px}
    .annulla{color:var(--muted);background:none}
    .tutte{padding:9px 11px !important;background:none !important}
    .rata{font-style:normal;font-weight:600;font-size:10.5px;padding:1px 6px;border-radius:999px;margin-right:6px;
          color:var(--ink);background:var(--track)}
    .salva{color:var(--su-accento);background:var(--accento);padding:9px 20px !important}
    .salva:disabled{opacity:.3;cursor:default}
    .vuoto{display:flex;flex-direction:column;align-items:center;gap:10px;padding:28px 16px;font-size:14px;color:var(--muted);text-align:center}
    .segno-vuoto{font-size:40px;opacity:.35}

    /* ---------- Entrate e budget del mese ---------- */
    .impostazioni{overflow:hidden;transition:box-shadow .25s}
    .impostazioni.aperta{box-shadow:0 0 0 1.5px var(--ink),0 10px 24px -16px var(--ombra)}
    .impostazioni.invito:not(.aperta){box-shadow:0 0 0 1.5px color-mix(in srgb,var(--accento) 55%,var(--line)),0 8px 20px -14px var(--accento)}
    .imp-testa{display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;border:none;background:none;
               font:inherit;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .imp-testa .testo{flex:1}
    .imp-titolo{font-weight:600}
    .imp-testa small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .invito .imp-testa small{color:color-mix(in oklab,var(--accento) 60%,var(--ink))}
    .imp-icona{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:12px;background:var(--track)}
    .imp-icona svg{width:18px;height:18px}
    .invito .imp-icona{color:var(--su-accento);background:var(--accento)}
    .chev{width:18px;height:18px;flex:none;color:var(--muted);transition:transform .25s}
    .aperta .chev{transform:rotate(180deg)}
    .imp-corpo{margin:0 12px 12px;padding:2px 12px;border-radius:16px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line);
               animation:fade .25s ease-out}
    .voce,.risultato{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line)}
    .voce{cursor:text}
    .voce:first-child{border-top:none}
    .voce .testo,.risultato .testo{flex:1}
    .segno{display:grid;place-items:center;flex:none;width:24px;height:24px;border-radius:50%;font-size:14px;font-weight:700;line-height:1;
           color:var(--c,var(--ink));background:color-mix(in srgb,var(--c,var(--ink)) 13%,transparent)}
    .risultato{border-top:1.5px dashed var(--line)}
    .risultato .segno{color:var(--on-ink);background:var(--ink)}
    .risultato b{font-size:17px;font-weight:700;letter-spacing:-.02em}
    .euro{display:flex;align-items:center;gap:6px;flex:none;padding:8px 12px;border-radius:12px;background:var(--card);
          box-shadow:0 0 0 1px var(--line);color:var(--muted);transition:box-shadow .2s}
    .euro:focus-within{box-shadow:0 0 0 1.5px var(--ink)}
    .euro input{width:72px;border:none;outline:none;background:transparent;font:inherit;font-weight:600;color:var(--ink);text-align:right;padding:0}
    .euro input::placeholder{color:var(--muted)}

    @media (prefers-reduced-motion:reduce){.eroe,.bagliore,.meter > div,.barra > div{transition:none}.modifica{animation:none}}
  `],
})
export class SummaryComponent {
  periodo = inject(PeriodoService);
  cat = inject(CategorieService);
  private snack = inject(MatSnackBar);
  chiave = this.periodo.meseSelezionato;
  altro = computed(() => nomePartner() || 'Partner');
  corrente = computed(() => this.chiave() >= this.periodo.meseCorrente());
  nomeMese = computed(() => nomeMese(this.chiave()));

  campi = [
    { k: 'entrate', label: 'Entrate', aiuto: 'Stipendio e altro', segno: '+', colore: 'var(--pos)' },
    { k: 'speseFisse', label: 'Spese fisse', aiuto: 'Affitto, bollette…', segno: '−', colore: 'var(--neg)' },
    { k: 'risparmio', label: 'Risparmio', aiuto: 'Da mettere da parte', segno: '−', colore: 'var(--neg)' },
  ] as const;
  soloMese = computed(() => this.nomeMese().split(' ')[0]);

  spese = liveSignal(this.chiave, speseDelMese, [] as Spesa[]);
  mese = liveSignal(this.chiave, async k => (await db.mesi.get(k)) ?? meseVuoto(k), meseVuoto(this.chiave()));

  totale = computed(() => this.spese().reduce((s, x) => s + x.importo, 0));
  budget = computed(() => this.mese().entrate - this.mese().speseFisse - this.mese().risparmio);
  residuo = computed(() => this.budget() - this.totale());
  residuoAnimato = numeroAnimato(this.residuo);

  /** Il riquadro "Entrate e budget" si apre da solo se il mese non ha ancora le entrate (non si richiude da solo). */
  private salvato = liveSignal(this.chiave, async k => ({ k, m: await db.mesi.get(k) }), null as { k: string; m?: Mese } | null);
  mancaEntrate = computed(() => {
    const s = this.salvato();   // null finché il database non ha risposto
    return !!s && s.k === this.chiave() && !s.m?.entrate;
  });
  impAperte = signal(false);
  private chiudiCambiandoMese = effect(() => { this.chiave(); untracked(() => this.impAperte.set(false)); });
  private apriSeVuoto = effect(() => { if (this.mancaEntrate()) this.impAperte.set(true); });
  righe = computed(() => righeCategorie(this.cat.tutte(), this.spese()));
  perc = (tot: number) => this.totale() > 0 ? (tot / this.totale()) * 100 : 0;
  descrizioneSegmenti = computed(() => this.totale() === 0
    ? 'Nessuna spesa in questo mese'
    : 'Ripartizione delle spese: ' + this.righe().filter(r => r.tot > 0)
        .map(r => `${r.c.nome} ${Math.round(this.perc(r.tot))}%`).join(', '));
  usato = computed(() => this.budget() > 0 ? Math.min(100, (this.totale() / this.budget()) * 100) : (this.totale() > 0 ? 100 : 0));

  /** Giorni rimasti nel mese corrente, oggi compreso. */
  giorniRimasti = computed(() => {
    const oggi = new Date(this.periodo.oggi() + 'T12:00');
    const ultimo = new Date(oggi.getFullYear(), oggi.getMonth() + 1, 0).getDate();
    return ultimo - oggi.getDate() + 1;
  });
  /** Quanto si può spendere al giorno da qui a fine mese (solo mese corrente, se c'è ancora budget). */
  alGiorno = computed(() => this.corrente() && this.residuo() > 0 ? this.residuo() / this.giorniRimasti() : null);

  // ---- Elenco e modifica delle singole spese ----
  giorni = computed<Giorno[]>(() => {
    const ordinate = [...this.spese()].sort((a, b) => b.data.localeCompare(a.data) || (b.id ?? 0) - (a.id ?? 0));
    const ieri = new Date(this.periodo.oggi() + 'T12:00');
    ieri.setDate(ieri.getDate() - 1);
    const chiaveIeri = ieri.toLocaleDateString('sv-SE');
    const gruppi: Giorno[] = [];
    for (const s of ordinate) {
      let g = gruppi[gruppi.length - 1];
      if (g?.data !== s.data) {
        const etichetta = s.data === this.periodo.oggi() ? 'Oggi' : s.data === chiaveIeri ? 'Ieri' : dataBreve(s.data);
        g = { data: s.data, etichetta, totale: 0, spese: [] };
        gruppi.push(g);
      }
      g.spese.push(s);
      g.totale += s.importo;
    }
    return gruppi;
  });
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
    const spesa = { ...b, importo: Number(b.importo), nota: b.nota?.trim() || undefined };
    // Spesa in comune: passa dalla condivisione (data e nota cambiano anche per l'altra persona, la categoria solo per me)
    if (spesa.condivisa) await salvaComune(spesa, 'spese');
    else await db.spese.put(spesa);
    this.bozza.set(null);
    const altroMese = b.data.slice(0, 7) !== this.chiave();
    this.snack.open(altroMese ? `Spesa spostata a ${nomeMese(b.data.slice(0, 7))}` : 'Spesa aggiornata', undefined, { duration: 2000 });
  }

  async eliminaSpesa(s: Spesa) {
    const annulla = s.condivisa ? await eliminaComune(s, 'spese') : (await db.spese.delete(s.id!), () => { db.spese.put(s); });
    this.bozza.set(null);
    const ref = this.snack.open('Spesa eliminata', 'Annulla', { duration: 5000 });
    ref.onAction().subscribe(annulla);
  }

  /** Elimina tutte le rate dello stesso acquisto (anche quelle dei mesi passati e futuri). */
  async eliminaRate(s: Spesa) {
    const tutte = await db.spese.filter(x => x.rata?.gruppo === s.rata!.gruppo).toArray();
    await db.spese.bulkDelete(tutte.map(x => x.id!));
    this.bozza.set(null);
    const ref = this.snack.open(`${tutte.length} rate eliminate`, 'Annulla', { duration: 6000 });
    ref.onAction().subscribe(() => db.spese.bulkPut(tutte));
  }

  vai(n: number) {
    this.bozza.set(null);
    const k = aggiungiMesi(this.chiave(), n);
    if (k <= this.periodo.meseCorrente()) this.chiave.set(k);
  }

  async imposta(campo: 'entrate' | 'speseFisse' | 'risparmio', ev: Event) {
    const n = Math.max(0, Number((ev.target as HTMLInputElement).value) || 0);
    // Rilegge dal database: se si è appena cambiato mese, mese() potrebbe essere ancora quello vecchio
    const k = this.chiave();
    const attuale = (await db.mesi.get(k)) ?? meseVuoto(k);
    await db.mesi.put({ ...attuale, [campo]: n });
  }
}
