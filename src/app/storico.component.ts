import { Component, computed, inject, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { db } from './db';
import { Mese, Spesa, nomeMese, righeCategorie } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService } from './periodo.service';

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
  imports: [DecimalPipe],
  template: `
    <div class="page">
      <section class="testa">
        <span class="label">Tutti i mesi</span>
        <span class="big num" [class.neg]="totale().saldo < 0">€ {{ totale().saldo | number: '1.2-2' }}</span>
        <span class="sub">saldo complessivo su {{ mesi().length }} {{ mesi().length === 1 ? 'mese' : 'mesi' }}</span>
        <div class="tot">
          <div><span class="label">Entrate</span><span class="num">€ {{ totale().entrate | number: '1.2-2' }}</span></div>
          <div><span class="label">Uscite</span><span class="num">€ {{ totale().uscite | number: '1.2-2' }}</span></div>
        </div>
      </section>

      <section class="section">
        <span class="label">Per mese</span>
        <div class="list">
          @for (m of mesi(); track m.chiave) {
            <button type="button" class="row mese" [class.aperto]="aperto() === m.chiave"
                    [attr.aria-expanded]="aperto() === m.chiave" (click)="apri(m.chiave)">
              <div class="top">
                <span class="nome">{{ m.nome }}</span>
                <b class="num" [class.neg]="m.saldo < 0">{{ m.saldo >= 0 ? '+' : '' }}€ {{ m.saldo | number: '1.2-2' }}</b>
              </div>
              <div class="track" [style.--c]="m.uscite > m.entrate ? 'var(--neg)' : 'var(--ink)'">
                <div [style.width.%]="usato(m)"></div>
              </div>
              <div class="dett">
                <span>Entrate <span class="num">€ {{ m.entrate | number: '1.2-2' }}</span></span>
                <span>Uscite <span class="num">€ {{ m.uscite | number: '1.2-2' }}</span></span>
              </div>
            </button>

            @if (aperto() === m.chiave) {
              <div class="espanso">
                <div class="r"><span>Spese fisse</span><span class="num">€ {{ m.fisse | number: '1.2-2' }}</span></div>
                <div class="r"><span>Spese variabili</span><span class="num">€ {{ m.variabili | number: '1.2-2' }}</span></div>
                <div class="r">
                  <span>Obiettivo risparmio</span>
                  <span class="num">€ {{ m.risparmio | number: '1.2-2' }}
                    @if (m.risparmio > 0) {
                      <small [class.ok]="m.saldo >= m.risparmio" [class.neg]="m.saldo < m.risparmio">
                        {{ m.saldo >= m.risparmio ? '· raggiunto' : '· non raggiunto' }}
                      </small>
                    }
                  </span>
                </div>
                @for (r of categorie(m); track r.c.id) {
                  <div class="r cat" [style.--c]="r.c.colore">
                    <span class="n"><i class="dot"></i>{{ r.c.nome }}</span>
                    <span class="num">€ {{ r.tot | number: '1.2-2' }}</span>
                  </div>
                }
                <button type="button" class="modifica" (click)="modificaMese(m.chiave)">Modifica impostazioni del mese</button>
              </div>
            }
          } @empty {
            <div class="row vuoto">Nessun mese registrato. Inizia aggiungendo una spesa o le entrate del mese.</div>
          }
        </div>
      </section>
    </div>`,
  styles: [`
    .testa{display:flex;flex-direction:column;gap:8px}
    .big{font-size:40px;font-weight:300;letter-spacing:-.02em}
    .sub{color:var(--muted);font-size:13px}
    .tot{display:flex;gap:28px;margin-top:8px}
    .tot > div{display:flex;flex-direction:column;gap:2px}
    .tot .num{font-size:17px;font-weight:500}
    .neg{color:var(--neg)}
    .ok{color:var(--pos)}
    .mese{flex-direction:column;align-items:stretch;gap:9px;width:100%;background:none;border-left:none;border-right:none;border-top:none;
          font:inherit;color:var(--ink);text-align:left;cursor:pointer}
    .mese .top{display:flex;justify-content:space-between}
    .mese .nome{text-transform:capitalize;font-weight:500}
    .mese b{font-weight:600}
    .dett{display:flex;justify-content:space-between;font-size:12px;color:var(--muted)}
    .dett .num{color:var(--ink)}
    .espanso{padding:2px 0 10px 14px;border-bottom:1px solid var(--line);font-size:13px;animation:fade .3s ease-out}
    .r{display:flex;justify-content:space-between;padding:6px 0;color:var(--muted)}
    .r .num{color:var(--ink)}
    .r small{font-size:11px}
    .r.cat{color:var(--ink)}
    .n{display:flex;align-items:center}
    .vuoto{color:var(--muted)}
    .modifica{margin-top:8px;background:none;border:none;padding:0;color:var(--ink);font:inherit;font-size:12px;cursor:pointer;border-bottom:1px solid var(--line)}
  `],
})
export class StoricoComponent {
  private cat = inject(CategorieService);
  private periodo = inject(PeriodoService);
  modifica = output<void>();
  aperto = signal<string | null>(null);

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
    const chiavi = [...new Set([...perChiave.keys(), ...spesePerMese.keys()])].sort().reverse();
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

  usato = (m: RigaMese) => m.entrate > 0 ? Math.min(100, (m.uscite / m.entrate) * 100) : (m.uscite > 0 ? 100 : 0);
  categorie = (m: RigaMese) => righeCategorie(this.cat.tutte(), m.spese).filter(r => r.tot > 0);
  apri(chiave: string) { this.aperto.set(this.aperto() === chiave ? null : chiave); }

  /** Apre il mese nella pagina Mese, dove si possono cambiare entrate, spese fisse e risparmio. */
  modificaMese(chiave: string) {
    this.periodo.meseSelezionato.set(chiave);
    this.modifica.emit();
  }
}
