import { Component, computed, inject, linkedSignal, output, signal } from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { db, speseDelMese } from './db';
import { Spesa, meseVuoto, nomeMese, righeCategorie } from './models';
import { PeriodoService, liveSignal } from './periodo.service';
import { CategorieService } from './categorie.service';

const CHIAVE_NOME = 'kakebo-nome';
const CHIAVE_PERIODO = 'kakebo-periodo';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [DecimalPipe, MatFormFieldModule, MatInputModule, MatButtonModule, CdkDropList, CdkDrag, CdkDragHandle],
  template: `
    <div class="page">
      <section class="hero">
        <span class="label fade">{{ dataOggi() }}</span>

        <div class="testa">
          <h1 class="fade" style="animation-delay:.15s">
            @if (nome()) { {{ periodo.saluto() }},<br /><em>{{ nome() }}</em> } @else { Benvenuto. }
          </h1>

          <div class="io fade" style="animation-delay:.3s">
            <div class="switch" role="group" aria-label="Periodo di entrate e uscite">
              <button type="button" [class.on]="vista() === 'mese'" [attr.aria-pressed]="vista() === 'mese'" (click)="scegliPeriodo('mese')">Mese</button>
              <button type="button" [class.on]="vista() === 'totale'" [attr.aria-pressed]="vista() === 'totale'" (click)="scegliPeriodo('totale')">Totale</button>
            </div>
            <div>
              <span class="label">Entrate</span>
              <span class="val num">€ {{ ioEntrate() | number: '1.2-2' }}</span>
            </div>
            <div class="sep"></div>
            <div>
              <span class="label">Uscite</span>
              <span class="val num">€ {{ ioUscite() | number: '1.2-2' }}</span>
            </div>
          </div>
        </div>

        @if (!nome()) {
          <div class="nome fade" style="animation-delay:.3s">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>Come ti chiami?</mat-label>
              <input matInput #n (keyup.enter)="salvaNome(n.value)" />
            </mat-form-field>
            <button mat-flat-button class="btn-ink" (click)="salvaNome(n.value)">Continua</button>
          </div>
        } @else {
          <button class="link fade" style="animation-delay:.4s" type="button" (click)="cambiaNome()">Cambia nome</button>
        }
      </section>

      <button mat-flat-button class="btn-ink fade" style="animation-delay:.4s" type="button" (click)="aggiungi.emit()">
        Aggiungi spesa
      </button>

      <section class="section fade" style="animation-delay:.45s">
        <span class="label">{{ nomeMese() }}</span>
        <div class="list">
          <div class="row"><span>Saldo</span><b class="num" [class.neg]="saldo() < 0">€ {{ saldo() | number: '1.2-2' }}</b></div>
          <div class="row"><span>Spese fisse</span><span class="num">€ {{ mese().speseFisse | number: '1.2-2' }}</span></div>
          <div class="row"><span>Spese variabili</span><span class="num">€ {{ variabili() | number: '1.2-2' }}</span></div>
          <div class="row"><span>Obiettivo risparmio</span><span class="num">€ {{ mese().risparmio | number: '1.2-2' }}</span></div>
          <div class="row"><span>Budget residuo</span><b class="num" [class.neg]="residuo() < 0">€ {{ residuo() | number: '1.2-2' }}</b></div>
        </div>
      </section>

      <section class="section fade" style="animation-delay:.55s">
        <span class="label">Per categoria</span>
        <div class="list" cdkDropList cdkDropListLockAxis="y" (cdkDropListDropped)="sposta($event)">
          @for (r of righe(); track r.c.id) {
            <div class="row cat" [style.--c]="r.c.colore" cdkDrag cdkDragBoundary=".list">
              <div class="top">
                <span class="nomecat">
                  <span class="maniglia" cdkDragHandle aria-label="Trascina per riordinare"></span>
                  <i class="dot"></i>{{ r.c.nome }}
                </span>
                <span class="num">€ {{ r.tot | number: '1.2-2' }}</span>
              </div>
              <div class="track"><div [style.width.%]="perc(r.tot)"></div></div>
            </div>
          }
        </div>
      </section>
    </div>`,
  styles: [`
    .hero{display:flex;flex-direction:column;gap:10px;padding-top:8px}
    .hero .label{text-transform:capitalize;letter-spacing:.04em;font-size:13px}
    h1{margin:0;font-size:34px;line-height:1.15;font-weight:300;letter-spacing:-.02em}
    h1 em{font-style:normal;font-weight:600}
    .link{align-self:flex-start;background:none;border:none;padding:0;color:var(--muted);font:inherit;font-size:12px;cursor:pointer;border-bottom:1px solid var(--line)}
    .nome{display:flex;gap:10px;align-items:center;margin-top:6px}
    .nome mat-form-field{flex:1}
    .testa{display:flex;justify-content:space-between;align-items:center;gap:16px}
    .testa h1{flex:1;min-width:0;overflow-wrap:anywhere}
    .io{display:flex;flex-direction:column;align-items:flex-end;gap:8px;flex:none;text-align:right}
    .io > div:not(.sep){display:flex;flex-direction:column;gap:2px}
    .switch{display:flex;background:var(--line);border-radius:8px;padding:2px;gap:2px}
    .switch button{border:none;background:transparent;font:inherit;font-size:11px;font-weight:500;color:var(--muted);
                   padding:4px 9px;border-radius:6px;cursor:pointer;transition:background .2s,color .2s}
    .switch button.on{background:var(--card);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.08)}
    .io .label{font-size:11px;text-transform:uppercase;letter-spacing:.12em}
    .sep{width:100%;height:1px;background:var(--line)}
    .val{font-size:21px;font-weight:500;letter-spacing:-.01em}
    .neg{color:var(--neg)}
    .row b{font-weight:600}
    .cat{display:flex;flex-direction:column;align-items:stretch;gap:9px;background:var(--card)}
    .maniglia{width:10px;height:16px;margin:0 10px 0 -4px;cursor:grab;touch-action:none;flex:none;opacity:.45;
              background:radial-gradient(circle,var(--muted) 1.2px,transparent 1.6px) 0 0/5px 5.33px}
    .maniglia:active{cursor:grabbing}
    .cat.cdk-drag-preview{padding:13px 16px;border-radius:12px;border:1px solid var(--line);box-shadow:0 10px 30px rgba(0,0,0,.1);box-sizing:border-box}
    .cat.cdk-drag-placeholder{opacity:.25}
    .cdk-drop-list-dragging .cat:not(.cdk-drag-placeholder),.cat.cdk-drag-animating{transition:transform .25s cubic-bezier(0,0,.2,1)}
    .cat .top{display:flex;justify-content:space-between}
    .nomecat{display:flex;align-items:center}
  `],
})
export class HomeComponent {
  aggiungi = output<void>();
  private cat = inject(CategorieService);
  periodo = inject(PeriodoService);
  private chiave = this.periodo.meseCorrente;

  dataOggi = computed(() => new Date(this.periodo.oggi() + 'T12:00')
    .toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  nomeMese = computed(() => nomeMese(this.chiave()));

  nome = signal(localStorage.getItem(CHIAVE_NOME) ?? '');

  spese = liveSignal(this.chiave, speseDelMese, [] as Spesa[]);
  mese = liveSignal(this.chiave, async k => (await db.mesi.get(k)) ?? meseVuoto(k), meseVuoto(this.chiave()));

  variabili = computed(() => this.spese().reduce((s, x) => s + x.importo, 0));
  entrate = computed(() => this.mese().entrate);
  uscite = computed(() => this.mese().speseFisse + this.variabili());
  saldo = computed(() => this.entrate() - this.uscite());

  // Switch Mese/Totale per entrate e uscite in alto; il totale somma tutti i mesi registrati
  vista = signal<'mese' | 'totale'>(localStorage.getItem(CHIAVE_PERIODO) === 'totale' ? 'totale' : 'mese');
  private totali = toSignal(from(liveQuery(async () => {
    const [mesi, spese] = await Promise.all([db.mesi.toArray(), db.spese.toArray()]);
    return {
      entrate: mesi.reduce((s, m) => s + m.entrate, 0),
      uscite: mesi.reduce((s, m) => s + m.speseFisse, 0) + spese.reduce((s, x) => s + x.importo, 0),
    };
  })), { initialValue: { entrate: 0, uscite: 0 } });
  ioEntrate = computed(() => this.vista() === 'mese' ? this.entrate() : this.totali().entrate);
  ioUscite = computed(() => this.vista() === 'mese' ? this.uscite() : this.totali().uscite);

  scegliPeriodo(p: 'mese' | 'totale') {
    this.vista.set(p);
    localStorage.setItem(CHIAVE_PERIODO, p);
  }
  residuo = computed(() => this.entrate() - this.mese().speseFisse - this.mese().risparmio - this.variabili());
  // linkedSignal: si aggiorna dai dati, ma lo spostiamo subito al drop per evitare scatti
  righe = linkedSignal(() => righeCategorie(this.cat.tutte(), this.spese()));

  sposta(ev: CdkDragDrop<unknown>) {
    if (ev.previousIndex === ev.currentIndex) return;
    const lista = [...this.righe()];
    moveItemInArray(lista, ev.previousIndex, ev.currentIndex);
    this.righe.set(lista);
    this.cat.riordina(lista.map(r => r.c.id));
  }
  perc = (tot: number) => this.variabili() > 0 ? (tot / this.variabili()) * 100 : 0;

  salvaNome(v: string) {
    const n = v.trim();
    if (!n) return;
    localStorage.setItem(CHIAVE_NOME, n);
    this.nome.set(n);
  }

  cambiaNome() {
    localStorage.removeItem(CHIAVE_NOME);
    this.nome.set('');
  }
}
