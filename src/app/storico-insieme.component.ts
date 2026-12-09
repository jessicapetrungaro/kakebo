import { Component, computed, inject, linkedSignal, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { saldi, spese } from './dati';
import { aggiungiMesi, nomeMese } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService } from './periodo.service';
import { MarchioComponent } from './marchio.component';
import { numeroAnimato } from './anima';
import { SceltaStoricoComponent } from './scelta-storico.component';
import { modalita, nomePartner } from './utente';
import { MeseInsieme, mesiInsieme, totaliInsieme } from './storico-insieme';

/** Mesi mostrati nel grafico dell'andamento. */
const MESI_GRAFICO = 6;

/**
 * Storico in modalità Solo Insieme: quanto avete speso insieme mese per mese, chi ha pagato quanto,
 * il saldo a fine mese e le categorie. Il dettaglio delle voci resta in Insieme (bottone "Apri in Insieme").
 */
@Component({
  selector: 'app-storico-insieme',
  standalone: true,
  imports: [DecimalPipe, MarchioComponent, SceltaStoricoComponent],
  template: `
    <div class="page">
      <!-- Senza spese in comune la card non c'è: lo switch Personale/Insieme resta comunque, per tornare indietro -->
      @if (!mesi().length && modalita() === 'completa') { <app-scelta-storico class="da-solo" /> }
      @if (mesi().length) {
        <!-- RIEPILOGO DI TUTTI I MESI -->
        <section class="card eroe fade" style="--c:var(--accento)">
          <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
          <div class="testa-eroe"><span class="label">Speso con {{ altro() }}</span><app-scelta-storico /></div>
          <span class="big num">€ {{ totaleAnim() | number: '1.2-2' }}</span>
          <span class="sub">in {{ mesi().length }} {{ mesi().length === 1 ? 'mese' : 'mesi' }}
            @if (mesi().length > 1) { · in media € {{ totali().media | number: '1.0-0' }} al mese }</span>
          <div class="pagati">
            <div class="barra" role="img" [attr.aria-label]="'Hai pagato € ' + (totali().pagatoIo | number: '1.2-2') + ', ' + altro() + ' € ' + (totali().pagatoAltro | number: '1.2-2')">
              <i class="io" [style.flex-grow]="totali().pagatoIo"></i>
              <i class="lui" [style.flex-grow]="totali().pagatoAltro"></i>
            </div>
            <div class="chi num" aria-hidden="true">
              <span><i class="io"></i>Tu <b>€ {{ totali().pagatoIo | number: '1.2-2' }}</b></span>
              <span>{{ altro() }} <b>€ {{ totali().pagatoAltro | number: '1.2-2' }}</b><i class="lui"></i></span>
            </div>
          </div>
        </section>

        <!-- ANDAMENTO: speso insieme negli ultimi mesi; toccando una barra si legge la cifra -->
        @if (grafico().length > 1) {
          <section class="card andamento fade" style="animation-delay:.05s">
            <div class="testa-graf">
              <span class="label">Andamento</span>
              @if (scelto(); as s) {
                <span class="valore"><span class="m">{{ nomeMese(s.chiave) }}</span> <b class="num">€ {{ s.totale | number: '1.2-2' }}</b></span>
              }
            </div>
            <div class="colonne" role="list">
              @for (m of grafico(); track m.chiave) {
                <button type="button" class="colonna" role="listitem" [class.on]="scelto()?.chiave === m.chiave"
                        [attr.aria-label]="nomeMese(m.chiave) + ': € ' + (m.totale | number: '1.2-2')" (click)="sceltoGrafico.set(m.chiave)">
                  <span class="area"><i [style.height.%]="altezza(m)"></i></span>
                  <span class="mm">{{ meseBreve(m.chiave) }}</span>
                </button>
              }
            </div>
          </section>
        }

        <!-- CATEGORIE DI TUTTI I MESI -->
        @if (categorieTotali().length) {
          <section class="card cats fade" style="animation-delay:.1s">
            <span class="label">Su cosa spendete di più</span>
            <div class="segmenti" aria-hidden="true">
              @for (r of categorieTotali(); track r.id) { <span [style.flex-grow]="r.tot" [style.background]="r.colore"></span> }
            </div>
            @for (r of categorieTotali(); track r.id) {
              <div class="r cat" [style.--c]="r.colore">
                <span class="n"><i class="pallino"></i>{{ r.nome }}</span>
                <span class="num">€ {{ r.tot | number: '1.2-2' }} <small>{{ r.quota | number: '1.0-0' }}%</small></span>
              </div>
            }
          </section>
        }
      }

      <!-- MESI -->
      <section class="blocco">
        <span class="label">Per mese</span>
        @for (m of mesi(); track m.chiave; let i = $index) {
          <div class="card mese fade" [class.aperto]="aperto() === m.chiave" [style.animation-delay]="0.12 + i * 0.04 + 's'">
            <button type="button" class="testa" [attr.aria-expanded]="aperto() === m.chiave" (click)="apri(m.chiave)">
              <div class="top">
                <span class="nome">{{ nomeMese(m.chiave) }}
                  @if (m.chiave === periodo.meseCorrente()) { <span class="ora">in corso</span> }
                </span>
                <b class="num tot">€ {{ m.totale | number: '1.2-2' }}</b>
                <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.5 6 6 6-6" /></svg>
              </div>
              <div class="dett">
                <span>Tu <b class="num">€ {{ m.pagatoIo | number: '1.2-2' }}</b> · {{ altro() }} <b class="num">€ {{ m.pagatoAltro | number: '1.2-2' }}</b></span>
                <span class="stato" [class.pari]="!m.saldoFine" [class.meno]="m.saldoFine < 0">{{ statoSaldo(m) }}</span>
              </div>
            </button>

            @if (aperto() === m.chiave) {
              <div class="espanso">
                <div class="r"><span>La tua parte</span><span class="num">€ {{ m.tuaParte | number: '1.2-2' }}</span></div>
                @if (m.acquisti) {
                  <div class="r"><span>Acquisti fatti per uno dei due</span><span class="num">€ {{ m.acquisti | number: '1.2-2' }}</span></div>
                }
                <div class="r"><span>Rimborsi nel mese</span><span class="num">€ {{ m.rimborsato | number: '1.2-2' }}</span></div>
                <div class="r">
                  <span>{{ m.chiave === periodo.meseCorrente() ? 'Saldo a oggi' : 'Saldo a fine mese' }}</span>
                  <span class="num">{{ testoSaldo(m) }}</span>
                </div>
                @if (categorieMese(m); as cats) {
                  @if (cats.length) {
                    <div class="segmenti" aria-hidden="true">
                      @for (r of cats; track r.id) { <span [style.flex-grow]="r.tot" [style.background]="r.colore"></span> }
                    </div>
                    @for (r of cats; track r.id) {
                      <div class="r cat" [style.--c]="r.colore">
                        <span class="n"><i class="pallino"></i>{{ r.nome }}</span>
                        <span class="num">€ {{ r.tot | number: '1.2-2' }}</span>
                      </div>
                    }
                  }
                }
                <button type="button" class="vai" (click)="apriMese.emit(m.chiave)">
                  Vedi le spese in Insieme
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
                </button>
              </div>
            }
          </div>
        } @empty {
          <div class="card vuoto">
            <app-marchio class="segno-vuoto" aria-hidden="true" />
            Ancora nessuna spesa con {{ altro() }}. Qui vedrai quanto spendete insieme, mese per mese.
          </div>
        }
      </section>
    </div>`,
  styles: [`
    .page{gap:18px}
    .card{background:var(--card);border-radius:22px;box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .blocco{display:flex;flex-direction:column;gap:10px}
    .blocco > .label{padding-left:4px}
    svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}

    /* Riepilogo: come la card del saldo in Insieme */
    .eroe{position:relative;overflow:hidden;isolation:isolate;padding:18px;display:flex;flex-direction:column;gap:8px}
    .testa-eroe{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:28px;margin:-4px -4px 0 0}
    .da-solo{align-self:flex-end}
    .big{font-size:2.5rem;font-weight:650;letter-spacing:-.04em;line-height:1.05}
    .sub{font-size:0.8125rem;color:var(--muted)}
    .pagati{display:flex;flex-direction:column;gap:8px;margin-top:8px}
    .barra{display:flex;gap:3px;height:10px}
    .barra i{flex:1 1 0;min-width:6px;border-radius:999px;transition:flex-grow .5s cubic-bezier(.3,.7,.3,1)}
    .io{background:var(--accento)}
    .lui{background:color-mix(in srgb,var(--ink) 22%,transparent)}
    .chi{display:flex;justify-content:space-between;gap:8px;font-size:0.8125rem;color:var(--muted)}
    .chi span{display:flex;align-items:center;gap:5px;min-width:0;white-space:nowrap}
    .chi b{color:var(--ink);font-weight:650}
    .chi i{flex:none;width:8px;height:8px;border-radius:50%}

    /* Andamento: una sola serie, barre sottili con la testa arrotondata */
    .andamento{padding:14px 16px 10px;display:flex;flex-direction:column;gap:10px}
    .testa-graf{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-height:1.25rem}
    .valore{font-size:0.8125rem;color:var(--muted)}
    .valore .m{text-transform:capitalize}
    .valore b{color:var(--ink);font-weight:650}
    .colonne{display:flex;gap:2px;height:7.5rem}
    .colonna{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;padding:0;border:none;background:none;
             font:inherit;color:var(--muted);cursor:pointer;-webkit-tap-highlight-color:transparent}
    .area{flex:1;width:100%;display:flex;align-items:flex-end;justify-content:center;border-bottom:1px solid var(--line)}
    .area i{width:min(60%,28px);min-height:3px;border-radius:4px 4px 0 0;background:color-mix(in srgb,var(--accento) 45%,transparent);
            transition:height .6s cubic-bezier(.2,.8,.3,1),background .2s}
    .on .area i{background:var(--accento)}
    .mm{font-size:0.6875rem;text-transform:capitalize}
    .on .mm{color:var(--ink);font-weight:650}

    /* Categorie */
    .cats{padding:14px 16px 8px;font-size:0.8125rem}
    .segmenti{display:flex;gap:2px;height:6px;margin:8px 0 4px}
    .segmenti span{flex-basis:0;min-width:4px;border-radius:999px}
    .r{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;color:var(--muted)}
    .r .num{color:var(--ink);font-weight:550;white-space:nowrap}
    .r small{color:var(--muted);font-weight:500;margin-left:4px}
    .r.cat{color:var(--ink)}
    .n{display:flex;align-items:center;gap:10px;min-width:0}
    .pallino{flex:none;width:8px;height:8px;border-radius:50%;background:var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 18%,transparent)}

    /* Mesi: come nello Storico */
    .mese{overflow:hidden;transition:box-shadow .25s}
    .mese.aperto{box-shadow:0 0 0 1.5px var(--ink),0 10px 24px -16px var(--ombra)}
    .testa{display:flex;flex-direction:column;gap:8px;width:100%;padding:15px 16px;border:none;background:none;
           font:inherit;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .top{display:flex;align-items:center;gap:10px}
    .nome{flex:1;min-width:0;font-weight:650;text-transform:capitalize;display:flex;align-items:center;gap:8px}
    .ora{font-size:0.625rem;font-weight:650;letter-spacing:.06em;text-transform:uppercase;padding:3px 7px;border-radius:999px;
         color:var(--muted);background:var(--track)}
    .tot{font-weight:650;white-space:nowrap}
    .chev{width:18px;height:18px;flex:none;color:var(--muted);transition:transform .25s}
    .aperto .chev{transform:rotate(180deg)}
    .dett{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.75rem;color:var(--muted)}
    .dett b{color:var(--ink);font-weight:600}
    .stato{flex:none;font-size:0.6875rem;font-weight:650;padding:2px 8px;border-radius:999px;white-space:nowrap;
           color:var(--pos);background:color-mix(in srgb,var(--pos) 12%,transparent)}
    .stato.meno{color:var(--neg);background:color-mix(in srgb,var(--neg) 12%,transparent)}
    .stato.pari{color:var(--muted);background:var(--track)}
    .espanso{margin:0 12px 12px;padding:6px 12px 12px;border-radius:16px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line);
             font-size:0.8125rem;animation:fade .3s ease-out}
    .vai{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:10px;padding:11px;border:none;border-radius:14px;
         font:inherit;font-size:0.8125rem;font-weight:600;cursor:pointer;color:var(--on-ink);background:var(--ink);transition:transform .12s}
    .vai:active{transform:scale(.98)}
    .vai svg{width:16px;height:16px;stroke-width:2.2}
    .vuoto{display:flex;flex-direction:column;align-items:center;gap:10px;padding:28px 16px;font-size:0.875rem;color:var(--muted);text-align:center}
    .segno-vuoto{font-size:40px;opacity:.35}

    @media (prefers-reduced-motion:reduce){.chev,.barra i,.area i{transition:none}.espanso{animation:none}}
  `],
})
export class StoricoInsiemeComponent {
  private cat = inject(CategorieService);
  periodo = inject(PeriodoService);
  /** Apre Insieme sul mese scelto. */
  apriMese = output<string>();
  nomeMese = nomeMese;
  modalita = modalita;
  altro = computed(() => nomePartner() || 'Partner');
  aperto = signal<string | null>(null);

  mesi = computed(() => mesiInsieme(spese(), saldi(), this.periodo.oggi()));
  totali = computed(() => totaliInsieme(this.mesi()));
  totaleAnim = numeroAnimato(computed(() => this.totali().totale));

  /** Ultimi mesi in ordine di tempo, con anche i mesi vuoti in mezzo (altrimenti l'andamento inganna). */
  grafico = computed<MeseInsieme[]>(() => {
    const per = new Map(this.mesi().map(m => [m.chiave, m]));
    const ultimo = this.mesi()[0]?.chiave;
    if (!ultimo) return [];
    const primo = this.mesi()[this.mesi().length - 1].chiave;
    const out: MeseInsieme[] = [];
    for (let i = MESI_GRAFICO - 1; i >= 0; i--) {
      const k = aggiungiMesi(ultimo, -i);
      if (k < primo) continue;
      out.push(per.get(k) ?? { chiave: k, totale: 0, pagatoIo: 0, pagatoAltro: 0, tuaParte: 0, acquisti: 0, rimborsato: 0, saldoFine: 0, categorie: [], voci: 0 });
    }
    return out;
  });
  private massimo = computed(() => Math.max(...this.grafico().map(m => m.totale), 0));
  altezza = (m: MeseInsieme) => (this.massimo() ? (m.totale / this.massimo()) * 100 : 0);
  /** Barra scelta: all'inizio l'ultimo mese; torna lì quando cambiano i dati. */
  sceltoGrafico = linkedSignal(() => this.grafico().at(-1)?.chiave ?? null);
  scelto = computed(() => this.grafico().find(m => m.chiave === this.sceltoGrafico()));
  meseBreve = (k: string) => new Date(k + '-15T12:00').toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');

  private conNomi = (righe: { id: string; tot: number }[]) => righe.filter(r => r.tot > 0).map(r => {
    const c = this.cat.get(r.id);
    return { ...r, nome: c?.nome ?? r.id, colore: c?.colore ?? 'var(--muted)' };
  });
  categorieTotali = computed(() => {
    const tot = this.totali().categorie.reduce((t, r) => t + r.tot, 0);
    return this.conNomi(this.totali().categorie).map(r => ({ ...r, quota: tot ? (r.tot / tot) * 100 : 0 }));
  });
  categorieMese = (m: MeseInsieme) => this.conNomi(m.categorie);

  private euro = (n: number) => '€ ' + Math.abs(n).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  /** Saldo a fine mese: breve sulla riga del mese, col nome nel dettaglio. Per il mese in corso al presente. */
  statoSaldo = (m: MeseInsieme) => this.frase(m, false);
  testoSaldo = (m: MeseInsieme) => this.frase(m, true);
  private frase(m: MeseInsieme, conNome: boolean) {
    if (!m.saldoFine) return 'In pari';
    const ora = m.chiave === this.periodo.meseCorrente();
    const cifra = this.euro(m.saldoFine);
    if (m.saldoFine > 0) return (conNome ? this.altro() + ' ti ' : 'Ti ') + (ora ? 'deve ' : 'doveva ') + cifra;
    return (ora ? 'Devi ' : 'Dovevi ') + (conNome ? 'a ' + this.altro() + ' ' : '') + cifra;
  }

  apri(chiave: string) { this.aperto.set(this.aperto() === chiave ? null : chiave); }
}
