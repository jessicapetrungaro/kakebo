import { Component, computed, inject, signal } from '@angular/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DecimalPipe } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { db, speseDelMese } from './db';
import { Spesa, aggiungiMesi, dataBreve, meseVuoto, nomeMese, righeCategorie } from './models';
import { CategorieService } from './categorie.service';
import { PeriodoService, liveSignal } from './periodo.service';

@Component({
  selector: 'app-summary',
  standalone: true,
  imports: [DecimalPipe, MatFormFieldModule, MatInputModule, MatButtonModule, MatSnackBarModule],
  template: `
    <div class="page">
      <section class="testa">
        <div class="nav">
          <button type="button" class="freccia" aria-label="Mese precedente" (click)="vai(-1)">‹</button>
          <span class="label">{{ nomeMese() }}</span>
          <button type="button" class="freccia" aria-label="Mese successivo" [disabled]="corrente()" (click)="vai(1)">›</button>
        </div>
        @if (!corrente()) {
          <button type="button" class="torna" (click)="periodo.meseSelezionato.set(periodo.meseCorrente())">Mese passato · torna al mese corrente</button>
        }
        <span class="big num" [class.neg]="residuo() < 0">€ {{ residuo() | number: '1.2-2' }}</span>
        <span class="sub">{{ corrente() ? 'ancora disponibili' : 'rimasti' }} su € {{ budget() | number: '1.2-2' }} di budget</span>
        <div class="track"><div [style.width.%]="usato()" [style.--c]="residuo() < 0 ? 'var(--neg)' : 'var(--ink)'"></div></div>
      </section>

      <section class="section">
        <span class="label">Per categoria</span>
        <div class="list">
          @for (r of righe(); track r.c.id) {
            <div class="row cat" [style.--c]="r.c.colore">
              <div class="top">
                <span class="nomecat"><i class="dot"></i>{{ r.c.nome }}</span>
                <span class="num">€ {{ r.tot | number: '1.2-2' }}</span>
              </div>
              <div class="track"><div [style.width.%]="perc(r.tot)"></div></div>
            </div>
          }
          <div class="row"><b>Totale speso</b><b class="num">€ {{ totale() | number: '1.2-2' }}</b></div>
        </div>
      </section>

      <section class="section">
        <span class="label">Spese del mese · {{ elenco().length }}</span>
        <div class="list">
          @for (s of elenco(); track s.id) {
            <button type="button" class="row spesa" [style.--c]="cat.colore(s.categoria)"
                    [attr.aria-expanded]="bozza()?.id === s.id" (click)="apriSpesa(s)">
              <span class="desc"><i class="dot"></i>
                <span class="testo">
                  <span class="titolo">{{ s.nota || cat.get(s.categoria)?.nome || 'Spesa' }}</span>
                  <small>{{ dataBreve(s.data) }}@if (s.nota) { · {{ cat.get(s.categoria)?.nome }} }</small>
                </span>
              </span>
              <span class="num">€ {{ s.importo | number: '1.2-2' }}</span>
            </button>

            @if (bozza(); as b) {
              @if (b.id === s.id) {
                <div class="modifica">
                  <div class="campi">
                    <label><span class="label">Importo</span>
                      <input type="number" inputmode="decimal" step="0.01" class="num" [value]="b.importo"
                             (input)="aggiorna('importo', +$any($event.target).value)" /></label>
                    <label><span class="label">Data</span>
                      <input type="date" [value]="b.data" [max]="periodo.oggi()" (input)="aggiorna('data', $any($event.target).value)" /></label>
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
                    <button type="button" class="elimina" (click)="eliminaSpesa(s)">Elimina</button>
                    <span class="spazio"></span>
                    <button type="button" class="annulla" (click)="bozza.set(null)">Annulla</button>
                    <button mat-flat-button type="button" class="btn-ink salva" [disabled]="!valida(b)" (click)="salvaSpesa(b)">Salva</button>
                  </div>
                </div>
              }
            }
          } @empty {
            <div class="row vuoto">Nessuna spesa registrata in questo mese.</div>
          }
        </div>
      </section>

      <section class="section">
        <span class="label">Impostazioni di {{ nomeMese() }}</span>
        @for (f of campi; track f.k) {
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ f.label }} (€)</mat-label>
            <input matInput type="number" inputmode="decimal" [value]="mese()[f.k]" (change)="imposta(f.k, $event)" />
          </mat-form-field>
        }
      </section>

      <button mat-stroked-button class="bk" (click)="esporta()">Esporta backup</button>
    </div>`,
  styles: [`
    .testa{display:flex;flex-direction:column;gap:8px;padding-bottom:4px}
    .nav{display:flex;align-items:center;gap:6px;margin-left:-8px}
    .nav .label{text-transform:capitalize;letter-spacing:.04em;font-size:13px;min-width:120px;text-align:center}
    .freccia{background:none;border:none;font:inherit;font-size:22px;line-height:1;color:var(--ink);width:32px;height:32px;border-radius:8px;cursor:pointer}
    .freccia:hover:not(:disabled){background:var(--line)}
    .freccia:disabled{opacity:.2;cursor:default}
    .torna{align-self:flex-start;background:none;border:none;padding:0;color:var(--muted);font:inherit;font-size:12px;cursor:pointer;border-bottom:1px solid var(--line)}
    .big{font-size:40px;font-weight:300;letter-spacing:-.02em}
    .sub{color:var(--muted);font-size:13px}
    .testa .track{margin-top:6px}
    .neg{color:var(--neg)}
    .cat{flex-direction:column;align-items:stretch;gap:9px}
    .cat .top{display:flex;justify-content:space-between}
    .nomecat{display:flex;align-items:center}
    .row b{font-weight:600}
    .spesa{width:100%;background:none;border-left:none;border-right:none;border-top:none;font:inherit;color:var(--ink);text-align:left;cursor:pointer;gap:12px}
    .desc{display:flex;align-items:center;min-width:0}
    .testo{display:flex;flex-direction:column;min-width:0}
    .titolo{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .testo small{color:var(--muted);font-size:12px}
    .modifica{padding:12px 0 16px;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:14px;animation:fade .25s ease-out}
    .campi{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .campi label{display:flex;flex-direction:column;gap:4px;min-width:0}
    .campi .largo{grid-column:1/-1}
    .campi input,.campi select{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:9px 10px;min-width:0;width:100%;box-sizing:border-box}
    .campi input:focus,.campi select:focus{outline:none;border-color:var(--ink)}
    .azioni{display:flex;align-items:center;gap:12px}
    .spazio{flex:1}
    .elimina,.annulla{background:none;border:none;padding:0;font:inherit;font-size:13px;cursor:pointer}
    .elimina{color:var(--neg)}
    .annulla{color:var(--muted)}
    .salva{height:40px !important}
    .vuoto{color:var(--muted)}
    .section mat-form-field{width:100%}
    .bk{--mat-button-outlined-label-text-color:var(--ink);--mat-button-outlined-outline-color:var(--line);--mat-button-outlined-container-shape:12px;height:46px}
  `],
})
export class SummaryComponent {
  periodo = inject(PeriodoService);
  cat = inject(CategorieService);
  private snack = inject(MatSnackBar);
  chiave = this.periodo.meseSelezionato;
  corrente = computed(() => this.chiave() >= this.periodo.meseCorrente());
  nomeMese = computed(() => nomeMese(this.chiave()));

  campi = [
    { k: 'entrate', label: 'Entrate' },
    { k: 'speseFisse', label: 'Spese fisse' },
    { k: 'risparmio', label: 'Obiettivo di risparmio' },
  ] as const;

  spese = liveSignal(this.chiave, speseDelMese, [] as Spesa[]);
  mese = liveSignal(this.chiave, async k => (await db.mesi.get(k)) ?? meseVuoto(k), meseVuoto(this.chiave()));

  totale = computed(() => this.spese().reduce((s, x) => s + x.importo, 0));
  budget = computed(() => this.mese().entrate - this.mese().speseFisse - this.mese().risparmio);
  residuo = computed(() => this.budget() - this.totale());
  righe = computed(() => righeCategorie(this.cat.tutte(), this.spese()));
  perc = (tot: number) => this.totale() > 0 ? (tot / this.totale()) * 100 : 0;
  usato = computed(() => this.budget() > 0 ? Math.min(100, (this.totale() / this.budget()) * 100) : 0);

  // ---- Elenco e modifica delle singole spese ----
  dataBreve = dataBreve;
  elenco = computed(() => [...this.spese()].sort((a, b) => b.data.localeCompare(a.data) || (b.id ?? 0) - (a.id ?? 0)));
  bozza = signal<Spesa | null>(null);

  apriSpesa(s: Spesa) { this.bozza.set(this.bozza()?.id === s.id ? null : { ...s }); }
  aggiorna<K extends keyof Spesa>(campo: K, valore: Spesa[K]) {
    const b = this.bozza();
    if (b) this.bozza.set({ ...b, [campo]: valore });
  }
  valida = (b: Spesa) => b.importo > 0 && !!b.data && b.data <= this.periodo.oggi() && !!b.categoria;
  /** Le categorie attive, più quella della spesa se nel frattempo è stata archiviata. */
  categorieScelta = (id: string) => {
    const attive = this.cat.attive();
    const propria = this.cat.get(id);
    return propria && !attive.includes(propria) ? [...attive, propria] : attive;
  };

  async salvaSpesa(b: Spesa) {
    if (!this.valida(b)) return;
    await db.spese.put({ ...b, importo: Number(b.importo), nota: b.nota?.trim() || undefined });
    this.bozza.set(null);
    const altroMese = b.data.slice(0, 7) !== this.chiave();
    this.snack.open(altroMese ? `Spesa spostata a ${nomeMese(b.data.slice(0, 7))}` : 'Spesa aggiornata', undefined, { duration: 2000 });
  }

  async eliminaSpesa(s: Spesa) {
    await db.spese.delete(s.id!);
    this.bozza.set(null);
    const ref = this.snack.open('Spesa eliminata', 'Annulla', { duration: 5000 });
    ref.onAction().subscribe(() => db.spese.put(s));
  }

  vai(n: number) {
    this.bozza.set(null);
    const k = aggiungiMesi(this.chiave(), n);
    if (k <= this.periodo.meseCorrente()) this.chiave.set(k);
  }

  async imposta(campo: 'entrate' | 'speseFisse' | 'risparmio', ev: Event) {
    const n = Number((ev.target as HTMLInputElement).value) || 0;
    // Rilegge dal database: se si è appena cambiato mese, mese() potrebbe essere ancora quello vecchio
    const k = this.chiave();
    const attuale = (await db.mesi.get(k)) ?? meseVuoto(k);
    await db.mesi.put({ ...attuale, [campo]: n });
  }

  async esporta() {
    const dati = { spese: await db.spese.toArray(), mesi: await db.mesi.toArray(), categorie: await db.categorie.toArray() };
    const file = new File([JSON.stringify(dati, null, 2)], 'kakebo-backup.json', { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  }
}
