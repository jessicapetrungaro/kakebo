import { Component, computed, inject, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { db } from './db';
import { Mese, Spesa, nomeMese, righeCategorie } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService } from './periodo.service';
import { MarchioComponent } from './marchio.component';
import { numeroAnimato } from './anima';

interface RigaMese {
  chiave: string;
  nome: string;
  entrate: number;
  fisse: number;
  variabili: number;
  uscite: number;
  saldo: number;
  risparmio: number;
  spese: Spesa[];
}

@Component({
  selector: 'app-storico',
  standalone: true,
  imports: [DecimalPipe, MarchioComponent],
  template: `
    <div class="page">

      <!-- RIEPILOGO GENERALE -->
      <section class="card eroe fade" [style.--c]="totale().saldo < 0 ? 'var(--neg)' : 'var(--pos)'">
        <span class="bagliore" aria-hidden="true"></span>
        <span class="label">Saldo di tutti i mesi</span>
        <span class="big num" [class.neg]="totale().saldo < 0">€ {{ saldoAnimato() | number: '1.2-2' }}</span>
        <span class="sub">
          su {{ mesi().length }} {{ mesi().length === 1 ? 'mese registrato' : 'mesi registrati' }}
          @if (conObiettivo() > 0) { · risparmio raggiunto {{ raggiunti() }} su {{ conObiettivo() }} }
        </span>
        <div class="tessere">
          <div class="tessera">
            <span class="badge su" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 18V6M7 11l5-5 5 5" /></svg>
            </span>
            <span class="t"><span class="label">Entrate</span><b class="num">€ {{ totale().entrate | number: '1.2-2' }}</b></span>
          </div>
          <div class="tessera">
            <span class="badge giu" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 6v12M7 13l5 5 5-5" /></svg>
            </span>
            <span class="t"><span class="label">Uscite</span><b class="num">€ {{ totale().uscite | number: '1.2-2' }}</b></span>
          </div>
        </div>
        @if (rateFuture().numero) {
          <span class="future">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" /></svg>
            <span>Rate da pagare nei prossimi mesi: <b class="num">€ {{ rateFuture().totale | number: '1.2-2' }}</b>
              ({{ rateFuture().numero }} {{ rateFuture().numero === 1 ? 'rata' : 'rate' }})</span>
          </span>
        }
      </section>

      <!-- MESI -->
      <section class="blocco">
        <span class="label">Per mese</span>
        @for (m of mesi(); track m.chiave; let i = $index) {
          <div class="card mese fade" [class.aperto]="aperto() === m.chiave" [style.animation-delay]="0.05 + i * 0.04 + 's'">
            <button type="button" class="testa" [attr.aria-expanded]="aperto() === m.chiave" (click)="apri(m.chiave)">
              <div class="top">
                <span class="nome">{{ m.nome }}
                  @if (m.chiave === periodo.meseCorrente()) { <span class="ora">in corso</span> }
                </span>
                <span class="saldo num" [class.meno]="m.saldo < 0">{{ m.saldo >= 0 ? '+' : '−' }} € {{ abs(m.saldo) | number: '1.2-2' }}</span>
                <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.5 6 6 6-6" /></svg>
              </div>
              <div class="meter" [class.oltre]="m.uscite > m.entrate"><div [style.width.%]="usato(m)"></div></div>
              <div class="dett">
                <span>Entrate <b class="num">€ {{ m.entrate | number: '1.2-2' }}</b></span>
                <span>Uscite <b class="num">€ {{ m.uscite | number: '1.2-2' }}</b></span>
              </div>
            </button>

            @if (aperto() === m.chiave) {
              <div class="espanso">
                <div class="r"><span>Spese fisse</span><span class="num">€ {{ m.fisse | number: '1.2-2' }}</span></div>
                <div class="r"><span>Spese variabili</span><span class="num">€ {{ m.variabili | number: '1.2-2' }}</span></div>
                <div class="r">
                  <span>Obiettivo risparmio</span>
                  <span class="obiettivo">
                    @if (m.risparmio > 0) {
                      <span class="stato" [class.ok]="m.saldo >= m.risparmio">{{ m.saldo >= m.risparmio ? '✓ raggiunto' : 'non raggiunto' }}</span>
                    }
                    <span class="num">€ {{ m.risparmio | number: '1.2-2' }}</span>
                  </span>
                </div>

                @if (categorie(m); as cats) {
                  @if (cats.length) {
                    <div class="segmenti" aria-hidden="true">
                      @for (r of cats; track r.c.id) {
                        <span [style.flex-grow]="r.tot" [style.background]="r.c.colore"></span>
                      }
                    </div>
                    @for (r of cats; track r.c.id) {
                      <div class="r cat" [style.--c]="r.c.colore">
                        <span class="n"><i class="pallino"></i>{{ r.c.nome }}</span>
                        <span class="num">€ {{ r.tot | number: '1.2-2' }}</span>
                      </div>
                    }
                  }
                }
                <button type="button" class="modifica" (click)="modificaMese(m.chiave)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17zM14 7l3 3" /></svg>
                  Apri e modifica il mese
                </button>
              </div>
            }
          </div>
        } @empty {
          <div class="card vuoto">
            <app-marchio class="segno-vuoto" aria-hidden="true" />
            Nessun mese registrato. Inizia aggiungendo una spesa o le entrate del mese.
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
    .eroe{position:relative;overflow:hidden;isolation:isolate;padding:18px;display:flex;flex-direction:column;gap:8px;
          background:color-mix(in srgb,var(--c) 7%,var(--card));
          box-shadow:0 0 0 1px color-mix(in srgb,var(--c) 20%,var(--line)),0 10px 28px -18px color-mix(in srgb,var(--c) 60%,transparent)}
    .bagliore{position:absolute;z-index:-1;width:240px;height:240px;right:-80px;top:-100px;border-radius:50%;
              background:var(--c);opacity:.15;filter:blur(42px)}
    .big{font-size:46px;font-weight:650;letter-spacing:-.04em;line-height:1.05}
    .sub{font-size:13px;color:var(--muted)}
    .tessere{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
    .tessera{display:flex;align-items:center;gap:10px;padding:12px;border-radius:16px;min-width:0;
             background:color-mix(in srgb,var(--card) 65%,transparent);box-shadow:inset 0 0 0 1px var(--line)}
    .t{display:flex;flex-direction:column;gap:1px;min-width:0}
    .t b{font-size:15px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .badge{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%}
    .badge svg{width:16px;height:16px;stroke-width:2.2}
    .badge.su{color:var(--pos);background:color-mix(in srgb,var(--pos) 14%,transparent)}
    .badge.giu{color:var(--neg);background:color-mix(in srgb,var(--neg) 14%,transparent)}

    .future{display:flex;align-items:center;gap:8px;margin-top:2px;padding:10px 12px;border-radius:14px;font-size:13px;color:var(--muted);
            background:color-mix(in srgb,var(--card) 65%,transparent);box-shadow:inset 0 0 0 1px var(--line)}
    .future svg{width:17px;height:17px;flex:none}
    .future b{color:var(--ink);font-weight:650}

    /* ---------- Mesi ---------- */
    .mese{overflow:hidden;transition:box-shadow .25s}
    .mese.aperto{box-shadow:0 0 0 1.5px var(--ink),0 10px 24px -16px var(--ombra)}
    .testa{display:flex;flex-direction:column;gap:10px;width:100%;padding:15px 16px;border:none;background:none;
           font:inherit;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .top{display:flex;align-items:center;gap:10px}
    .nome{flex:1;min-width:0;font-weight:650;text-transform:capitalize;display:flex;align-items:center;gap:8px}
    .ora{font-size:10px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;padding:3px 7px;border-radius:999px;
         color:var(--muted);background:var(--track)}
    .saldo{font-size:13px;font-weight:650;padding:4px 10px;border-radius:999px;white-space:nowrap;
           color:var(--pos);background:color-mix(in srgb,var(--pos) 12%,transparent)}
    .saldo.meno{color:var(--neg);background:color-mix(in srgb,var(--neg) 12%,transparent)}
    .chev{width:18px;height:18px;flex:none;color:var(--muted);transition:transform .25s}
    .aperto .chev{transform:rotate(180deg)}
    .meter{height:6px;border-radius:999px;background:var(--track);overflow:hidden}
    .meter > div{height:100%;border-radius:inherit;background:var(--ink);transition:width .8s cubic-bezier(.2,.8,.3,1)}
    .meter.oltre > div{background:var(--neg)}
    .dett{display:flex;justify-content:space-between;font-size:12px;color:var(--muted)}
    .dett b{color:var(--ink);font-weight:600}

    .espanso{margin:0 12px 12px;padding:6px 12px 12px;border-radius:16px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line);
             font-size:13px;animation:fade .3s ease-out}
    .r{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;color:var(--muted)}
    .r .num{color:var(--ink);font-weight:550}
    .r.cat{color:var(--ink)}
    .obiettivo{display:flex;align-items:center;gap:8px}
    .stato{font-size:11px;font-weight:650;padding:2px 8px;border-radius:999px;color:var(--neg);background:color-mix(in srgb,var(--neg) 12%,transparent)}
    .stato.ok{color:var(--pos);background:color-mix(in srgb,var(--pos) 12%,transparent)}
    .segmenti{display:flex;gap:2px;height:6px;margin:8px 0 4px}
    .segmenti span{flex-basis:0;min-width:4px;border-radius:999px}
    .n{display:flex;align-items:center;gap:10px;min-width:0}
    .pallino{flex:none;width:8px;height:8px;border-radius:50%;background:var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 18%,transparent)}
    .modifica{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;margin-top:10px;padding:11px;border:none;border-radius:14px;
              font:inherit;font-size:13px;font-weight:600;cursor:pointer;color:var(--on-ink);background:var(--ink);transition:transform .12s}
    .modifica:active{transform:scale(.98)}
    .modifica svg{width:16px;height:16px}
    .vuoto{display:flex;flex-direction:column;align-items:center;gap:10px;padding:28px 16px;font-size:14px;color:var(--muted);text-align:center}
    .segno-vuoto{font-size:40px;opacity:.35}

    @media (prefers-reduced-motion:reduce){.chev,.meter > div{transition:none}.espanso{animation:none}}
  `],
})
export class StoricoComponent {
  private cat = inject(CategorieService);
  periodo = inject(PeriodoService);
  modifica = output<void>();
  aperto = signal<string | null>(null);
  abs = Math.abs;

  private dati = toSignal(from(liveQuery(async () => {
    const [mesi, spese] = await Promise.all([db.mesi.toArray(), db.spese.toArray()]);
    return { mesi, spese };
  })), { initialValue: { mesi: [] as Mese[], spese: [] as Spesa[] } });

  /** Un mese compare se ha entrate/impostazioni salvate o almeno una spesa. Dal più recente. */
  mesi = computed<RigaMese[]>(() => {
    const { mesi, spese } = this.dati();
    const perChiave = new Map(mesi.map(m => [m.chiave, m]));
    const spesePerMese = new Map<string, Spesa[]>();
    for (const s of spese) {
      const k = s.data.slice(0, 7);
      spesePerMese.set(k, [...(spesePerMese.get(k) ?? []), s]);
    }
    // Solo fino al mese corrente: i mesi futuri con sole rate non sono ancora storia
    const corrente = this.periodo.meseCorrente();
    const chiavi = [...new Set([...perChiave.keys(), ...spesePerMese.keys()])].filter(k => k <= corrente).sort().reverse();
    return chiavi.map(chiave => {
      const m = perChiave.get(chiave);
      const sp = spesePerMese.get(chiave) ?? [];
      const entrate = m?.entrate ?? 0;
      const fisse = m?.speseFisse ?? 0;
      const variabili = sp.reduce((s, x) => s + x.importo, 0);
      const uscite = fisse + variabili;
      return {
        chiave, entrate, fisse, variabili, uscite,
        nome: nomeMese(chiave),
        saldo: entrate - uscite,
        risparmio: m?.risparmio ?? 0,
        spese: sp,
      };
    });
  });

  totale = computed(() => {
    const entrate = this.mesi().reduce((s, m) => s + m.entrate, 0);
    const uscite = this.mesi().reduce((s, m) => s + m.uscite, 0);
    return { entrate, uscite, saldo: entrate - uscite };
  });
  saldoAnimato = numeroAnimato(computed(() => this.totale().saldo));

  /** Rate già registrate per i mesi dopo quello corrente. */
  rateFuture = computed(() => {
    const corrente = this.periodo.meseCorrente();
    const future = this.dati().spese.filter(s => s.rata && s.data.slice(0, 7) > corrente);
    return { totale: future.reduce((s, x) => s + x.importo, 0), numero: future.length };
  });

  /** Mesi passati (non quello in corso) con un obiettivo di risparmio, e quanti l'hanno raggiunto. */
  private conclusiConObiettivo = computed(() =>
    this.mesi().filter(m => m.risparmio > 0 && m.chiave < this.periodo.meseCorrente()));
  conObiettivo = computed(() => this.conclusiConObiettivo().length);
  raggiunti = computed(() => this.conclusiConObiettivo().filter(m => m.saldo >= m.risparmio).length);

  usato = (m: RigaMese) => m.entrate > 0 ? Math.min(100, (m.uscite / m.entrate) * 100) : (m.uscite > 0 ? 100 : 0);
  categorie = (m: RigaMese) => righeCategorie(this.cat.tutte(), m.spese).filter(r => r.tot > 0);
  apri(chiave: string) { this.aperto.set(this.aperto() === chiave ? null : chiave); }

  /** Apre il mese nella pagina Mese, dove si possono cambiare entrate, spese fisse e risparmio. */
  modificaMese(chiave: string) {
    this.periodo.meseSelezionato.set(chiave);
    this.modifica.emit();
  }
}
