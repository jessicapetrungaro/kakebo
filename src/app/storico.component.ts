import { Component, computed, inject, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { eliminaConRate } from './elimina-rata.component';
import { mesi, spese } from './dati';
import { Spesa, nomeMese, righeCategorie } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService } from './periodo.service';
import { MarchioComponent } from './marchio.component';
import { numeroAnimato } from './anima';
import { SceltaStoricoComponent } from './scelta-storico.component';
import { NeveComponent } from './neve.component';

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
  imports: [DecimalPipe, MatSnackBarModule, MarchioComponent, SceltaStoricoComponent, NeveComponent],
  template: `
    <div class="page">

      <!-- RIEPILOGO GENERALE -->
      <section class="card eroe fade" [style.--c]="totale().saldo < 0 ? 'var(--neg)' : 'var(--pos)'">
        <div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
        <app-neve />
        <div class="testa-eroe"><span class="label">Ricavo di tutti i mesi</span><app-scelta-storico /></div>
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
        @if (rateFuture().length) {
          <!-- Un acquisto per riga: quante rate mancano, fino a quando e quanto resta da pagare -->
          <div class="future">
            <span class="testa-rate">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" /></svg>
              <span class="label">Rate ancora da pagare</span>
              <b class="num">€ {{ totaleRate() | number: '1.2-2' }}</b>
            </span>
            @for (r of rateFuture(); track r.gruppo) {
              <span class="acquisto">
                <span class="t">
                  <span class="cosa">{{ r.nome }}@if (r.comune) {<small> · in comune</small>}</span>
                  <!-- Un pallino per rata: pieno = già passata, vuoto = da pagare -->
                  <span class="avanzamento">
                    <span class="pallini" aria-hidden="true">@for (p of r.pallini; track $index) {<i [class.pagata]="p"></i>}</span>
                    <span class="nascosto">{{ r.di - r.mancano }} {{ r.di - r.mancano === 1 ? 'rata pagata' : 'rate pagate' }} su {{ r.di }},</span>
                    fino a {{ r.fine }}
                  </span>
                </span>
                <b class="num">€ {{ r.residuo | number: '1.2-2' }}</b>
                <button type="button" class="togli" (click)="eliminaRate(r.prossima)" [attr.aria-label]="'Elimina le rate di ' + r.nome">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
                </button>
              </span>
            }
          </div>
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
    /* Come la card della Home: aurora coi colori del tema e contorno neutro */
    .eroe{position:relative;overflow:hidden;isolation:isolate;padding:18px;display:flex;flex-direction:column;gap:8px;
          background:var(--card);
          box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    /* Titolo della card con lo switch Personale/Insieme a destra (solo in Insieme e Mese) */
    .testa-eroe{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:28px;margin:-4px -4px 0 0}
    .big{font-size:2.875rem;font-weight:650;letter-spacing:-.04em;line-height:1.05}
    .sub{font-size:0.8125rem;color:var(--muted)}
    .tessere{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
    .tessera{display:flex;align-items:center;gap:10px;padding:12px;border-radius:16px;min-width:0;
             background:color-mix(in srgb,var(--card) 65%,transparent);box-shadow:inset 0 0 0 1px var(--line)}
    .t{display:flex;flex-direction:column;gap:1px;min-width:0}
    .t b{font-size:0.9375rem;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .badge{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%}
    .badge svg{width:16px;height:16px;stroke-width:2.2}
    .badge.su{color:var(--pos);background:color-mix(in srgb,var(--pos) 14%,transparent)}
    .badge.giu{color:var(--neg);background:color-mix(in srgb,var(--neg) 14%,transparent)}

    .future{display:flex;flex-direction:column;gap:8px;margin-top:2px;padding:10px 12px;border-radius:14px;font-size:0.75rem;color:var(--muted);
            background:color-mix(in srgb,var(--card) 65%,transparent);box-shadow:inset 0 0 0 1px var(--line)}
    .future b{color:var(--ink);font-weight:650;font-size:0.8125rem;white-space:nowrap}
    .testa-rate,.acquisto{display:flex;align-items:center;gap:8px}
    .testa-rate .label{flex:1}
    .testa-rate svg{width:16px;height:16px;flex:none}
    .togli{display:grid;place-items:center;flex:none;width:30px;height:30px;margin-right:-6px;border:none;border-radius:50%;
           background:none;color:var(--muted);cursor:pointer}
    .togli svg{width:16px;height:16px}
    .acquisto .t{flex:1}
    .acquisto{justify-content:space-between;padding-top:8px;border-top:1px solid var(--line)}
    .avanzamento{display:flex;align-items:center;gap:8px}
    /* Solo per i lettori di schermo: i pallini detti a parole */
    .nascosto{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    .pallini{display:flex;gap:3px}
    .pallini i{width:7px;height:7px;border-radius:50%;background:var(--track)}
    .pallini i.pagata{background:var(--accento)}
    .cosa small{font-size:inherit;font-weight:400;color:var(--muted)}
    .cosa{color:var(--ink);font-size:0.8125rem;font-weight:550;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

    /* ---------- Mesi ---------- */
    .mese{overflow:hidden;transition:box-shadow .25s}
    .mese.aperto{box-shadow:0 0 0 1.5px var(--ink),0 10px 24px -16px var(--ombra)}
    .testa{display:flex;flex-direction:column;gap:10px;width:100%;padding:15px 16px;border:none;background:none;
           font:inherit;color:var(--ink);text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .top{display:flex;align-items:center;gap:10px}
    .nome{flex:1;min-width:0;font-weight:650;text-transform:capitalize;display:flex;align-items:center;gap:8px}
    .ora{font-size:0.625rem;font-weight:650;letter-spacing:.06em;text-transform:uppercase;padding:3px 7px;border-radius:999px;
         color:var(--muted);background:var(--track)}
    .saldo{font-size:0.8125rem;font-weight:650;padding:4px 10px;border-radius:999px;white-space:nowrap;
           color:var(--pos);background:color-mix(in srgb,var(--pos) 12%,transparent)}
    .saldo.meno{color:var(--neg);background:color-mix(in srgb,var(--neg) 12%,transparent)}
    .chev{width:18px;height:18px;flex:none;color:var(--muted);transition:transform .25s}
    .aperto .chev{transform:rotate(180deg)}
    .meter{height:6px;border-radius:999px;background:var(--track);overflow:hidden}
    .meter > div{height:100%;border-radius:inherit;background:var(--ink);transition:width .8s cubic-bezier(.2,.8,.3,1)}
    .meter.oltre > div{background:var(--neg)}
    .dett{display:flex;justify-content:space-between;font-size:0.75rem;color:var(--muted)}
    .dett b{color:var(--ink);font-weight:600}

    .espanso{margin:0 12px 12px;padding:6px 12px 12px;border-radius:16px;background:var(--field);box-shadow:inset 0 0 0 1px var(--line);
             font-size:0.8125rem;animation:fade .3s ease-out}
    .r{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;color:var(--muted)}
    .r .num{color:var(--ink);font-weight:550}
    .r.cat{color:var(--ink)}
    .obiettivo{display:flex;align-items:center;gap:8px}
    .stato{font-size:0.6875rem;font-weight:650;padding:2px 8px;border-radius:999px;color:var(--neg);background:color-mix(in srgb,var(--neg) 12%,transparent)}
    .stato.ok{color:var(--pos);background:color-mix(in srgb,var(--pos) 12%,transparent)}
    .segmenti{display:flex;gap:2px;height:6px;margin:8px 0 4px}
    .segmenti span{flex-basis:0;min-width:4px;border-radius:999px}
    .n{display:flex;align-items:center;gap:10px;min-width:0}
    .pallino{flex:none;width:8px;height:8px;border-radius:50%;background:var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 18%,transparent)}
    .modifica{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;margin-top:10px;padding:11px;border:none;border-radius:14px;
              font:inherit;font-size:0.8125rem;font-weight:600;cursor:pointer;color:var(--on-ink);background:var(--ink);transition:transform .12s}
    .modifica:active{transform:scale(.98)}
    .modifica svg{width:16px;height:16px}
    .vuoto{display:flex;flex-direction:column;align-items:center;gap:10px;padding:28px 16px;font-size:0.875rem;color:var(--muted);text-align:center}
    .segno-vuoto{font-size:40px;opacity:.35}

    @media (prefers-reduced-motion:reduce){.chev,.meter > div{transition:none}.espanso{animation:none}}
  `],
})
export class StoricoComponent {
  private cat = inject(CategorieService);
  private snack = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  periodo = inject(PeriodoService);
  modifica = output<void>();
  aperto = signal<string | null>(null);
  abs = Math.abs;

  private dati = computed(() => ({ mesi: mesi(), spese: spese() }));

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

  /**
   * Acquisti a rate con rate nei mesi dopo quello corrente: prima quello che finisce prima.
   * Nome e categoria vengono dalla prima rata, perché nel Mese una modifica cambia solo la rata modificata
   * (le successive possono essere rimaste come al momento dell'inserimento).
   */
  rateFuture = computed(() => {
    const corrente = this.periodo.meseCorrente();
    const gruppi = new Map<string, Spesa[]>();
    for (const s of this.dati().spese) {
      if (s.rata) gruppi.set(s.rata.gruppo, [...(gruppi.get(s.rata.gruppo) ?? []), s]);
    }
    return [...gruppi]
      .map(([gruppo, tutte]) => ({ gruppo, tutte, future: tutte.filter(s => s.data.slice(0, 7) > corrente) }))
      .filter(g => g.future.length)
      .map(({ gruppo, tutte, future }) => {
        const prima = tutte.reduce((a, b) => (b.rata!.n < a.rata!.n ? b : a));
        const ultima = future.reduce((a, b) => (b.data > a.data ? b : a));
        const prossima = future.reduce((a, b) => (b.rata!.n < a.rata!.n ? b : a));
        const nota = prima.nota || tutte.find(s => s.nota)?.nota;
        const comune = !!prima.condivisa;
        // Senza nota il nome è la categoria, ma non per le spese del partner: lì può essere solo quella di ripiego
        const categoria = prima.daAltro ? '' : this.cat.get(prima.categoria)?.nome ?? '';
        return {
          gruppo,
          nome: nota || categoria || (comune ? 'Spesa in comune a rate' : 'Spesa a rate'),
          comune,
          mancano: future.length,
          di: ultima.rata!.di,
          // L'anno solo se non è quello in corso
          fine: ultima.data.slice(0, 4) === corrente.slice(0, 4) ? nomeMese(ultima.data.slice(0, 7)).split(' ')[0] : nomeMese(ultima.data.slice(0, 7)),
          pallini: Array.from({ length: ultima.rata!.di }, (_, i) => i + 1 < prossima.rata!.n),
          dataFine: ultima.data,
          residuo: future.reduce((t, x) => t + x.importo, 0),
          prossima,
        };
      })
      .sort((a, b) => a.dataFine.localeCompare(b.dataFine));
  });
  /**
   * Elimina le rate future di un acquisto, partendo dalla prossima: i mesi futuri non si aprono nel Mese, quindi si fa da qui.
   * Il dialog chiede se togliere solo la prossima o anche le successive; le rate già passate restano.
   */
  async eliminaRate(prossima: Spesa) {
    const fatto = await eliminaConRate(this.dialog, prossima, 'spese');
    if (!fatto) return;
    const testo = fatto.quante > 1 ? `${fatto.quante} rate eliminate` : `Rata ${prossima.rata!.n}/${prossima.rata!.di} eliminata`;
    this.snack.open(testo, 'Annulla', { duration: 5000 }).onAction().subscribe(fatto.annulla);
  }

  totaleRate = computed(() => this.rateFuture().reduce((t, r) => t + r.residuo, 0));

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
