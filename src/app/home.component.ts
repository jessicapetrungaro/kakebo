import { Component, computed, inject, linkedSignal, output, signal } from '@angular/core';
import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { from } from 'rxjs';
import { liveQuery } from 'dexie';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { db } from './db';
import { Mese, Spesa, oggi, righeCategorie } from './models';
import { CategorieService } from './categorie.service';

const CHIAVE_NOME = 'kakebo-nome';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [DecimalPipe, MatFormFieldModule, MatInputModule, MatButtonModule, CdkDropList, CdkDrag, CdkDragHandle],
  template: `
    <div class="page">
      <section class="hero">
        <span class="label fade">{{ dataOggi }}</span>

        <div class="testa">
          <h1 class="fade" style="animation-delay:.15s">
            @if (nome()) { {{ saluto }},<br /><em>{{ nome() }}</em> } @else { Benvenuto. }
          </h1>

          <div class="io fade" style="animation-delay:.3s">
            <div>
              <span class="label">Entrate</span>
              <span class="val num">€ {{ entrate() | number: '1.2-2' }}</span>
            </div>
            <div class="sep"></div>
            <div>
              <span class="label">Uscite</span>
              <span class="val num">€ {{ uscite() | number: '1.2-2' }}</span>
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
        <span class="label">{{ nomeMese }}</span>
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
  private chiave = oggi().slice(0, 7);
  private cat = inject(CategorieService);

  dataOggi = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  nomeMese = new Date().toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  saluto = new Date().getHours() < 18 ? 'Buongiorno' : 'Buonasera';

  nome = signal(localStorage.getItem(CHIAVE_NOME) ?? '');

  private vuoto: Mese = { chiave: this.chiave, entrate: 0, speseFisse: 0, risparmio: 0 };
  spese = toSignal(
    from(liveQuery(() => db.spese.where('data').between(this.chiave + '-01', this.chiave + '-31', true, true).toArray())),
    { initialValue: [] as Spesa[] });
  mese = toSignal(
    from(liveQuery(async () => (await db.mesi.get(this.chiave)) ?? this.vuoto)),
    { initialValue: this.vuoto });

  variabili = computed(() => this.spese().reduce((s, x) => s + x.importo, 0));
  entrate = computed(() => this.mese().entrate);
  uscite = computed(() => this.mese().speseFisse + this.variabili());
  saldo = computed(() => this.entrate() - this.uscite());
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
