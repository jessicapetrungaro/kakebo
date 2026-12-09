import { Component, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { account } from './account';
import { rivediModalita } from './admin';
import { numeroNovita, segnaInsiemeVisto } from './novita-insieme';
import type { Prova } from './prova-avvisi';
import { MODALITA, Modalita, modalita, salvaModalita } from './utente';

/** Pannello Prove in Impostazioni, solo per gli admin (vedi admin.ts): scorciatoie per provare l'app sul telefono. */
@Component({
  selector: 'app-prove',
  standalone: true,
  template: `
    <section class="gruppo">
      <span class="label">Prove (admin)</span>
      <div class="card">
        <div class="riga colonna">
          <span class="testo"><b>Modalità</b><small>Cambia il menu subito, anche sull'account</small></span>
          <div class="scelte">
            @for (m of modalitaTutte; track m) {
              <button type="button" [class.on]="modalita() === m" [attr.aria-pressed]="modalita() === m"
                      (click)="salvaModalita(m)">{{ nomi[m] }}</button>
            }
          </div>
        </div>
        <button type="button" class="riga azione" (click)="rivediModalita.set(true)">
          <span class="testo"><b>Rivedi la scelta iniziale</b><small>La schermata "Come vuoi usare Quadra?"</small></span>
          <span class="chevron" aria-hidden="true">›</span>
        </button>
        <div class="riga colonna">
          <span class="testo"><b>Novità di Insieme finte</b>
            <small>Come se le aggiungesse il partner: badge, evidenza, snackbar. Niente su Firestore.</small></span>
          <div class="scelte">
            @for (p of prove; track p.label) {
              <button type="button" (click)="fingi(p.v)">{{ p.label }}</button>
            }
          </div>
        </div>
        <button type="button" class="riga azione" [disabled]="!numeroNovita()" (click)="segnaInsiemeVisto()">
          <span class="testo"><b>Segna le novità come viste</b><small>{{ numeroNovita() }} da vedere</small></span>
        </button>
        <button type="button" class="riga azione" (click)="copiaUid()">
          <span class="testo"><b>uid dell'account</b><small class="uid">{{ account()?.uid }}</small></span>
          <span class="chevron" aria-hidden="true">⧉</span>
        </button>
      </div>
    </section>`,
  styles: [`
    .gruppo{display:flex;flex-direction:column;gap:8px}
    .gruppo > .label{padding-left:4px}
    .card{background:var(--card);border-radius:20px;overflow:hidden;box-shadow:0 0 0 1px var(--line),0 4px 14px -10px var(--ombra)}
    .riga{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 16px;width:100%;box-sizing:border-box;
          background:none;border:none;border-top:1px solid var(--line);font:inherit;color:var(--ink);text-align:left}
    .riga:first-child{border-top:none}
    .riga.colonna{flex-direction:column;align-items:stretch;gap:10px}
    .testo{display:flex;flex-direction:column;gap:2px;min-width:0}
    .testo b{font-weight:550}
    .testo small{font-size:0.75rem;color:var(--muted)}
    .uid{font-family:ui-monospace,monospace;overflow-wrap:anywhere}
    .azione{cursor:pointer;transition:background .15s}
    .azione:hover:not(:disabled),.azione:active:not(:disabled){background:color-mix(in srgb,var(--ink) 4%,transparent)}
    .azione:disabled{cursor:default;opacity:.5}
    .chevron{color:var(--muted);font-size:1.125rem;line-height:1}
    .scelte{display:flex;flex-wrap:wrap;gap:8px}
    .scelte button{padding:8px 14px;border-radius:999px;border:1px solid var(--line);background:none;font:inherit;font-size:0.875rem;
                   color:var(--ink);cursor:pointer;-webkit-tap-highlight-color:transparent}
    .scelte button.on{background:var(--accento);border-color:var(--accento);color:var(--su-accento)}
    @media (prefers-reduced-motion:reduce){.azione{transition:none}}
  `],
})
export class ProveComponent {
  private snack = inject(MatSnackBar);
  account = account;
  modalita = modalita;
  salvaModalita = salvaModalita;
  rivediModalita = rivediModalita;
  numeroNovita = numeroNovita;
  segnaInsiemeVisto = segnaInsiemeVisto;

  readonly modalitaTutte = MODALITA;
  readonly nomi: Record<Modalita, string> = { completa: 'Insieme e Mese', insieme: 'Solo Insieme', mese: 'Solo Mese' };
  readonly prove: { v: Prova; label: string }[] = [
    { v: 'spesa', label: 'Una spesa' }, { v: 3, label: 'Tre spese' }, { v: 'rimborso', label: 'Rimborso' }, { v: 'rate', label: '3 rate' },
  ];

  /** Le prove sono caricate solo quando servono, per non appesantire l'app di chi non è admin. */
  async fingi(p: Prova) {
    const { prova } = await import('./prova-avvisi');
    prova(p);
  }

  async copiaUid() {
    const uid = account()?.uid;
    if (!uid) return;
    try { await navigator.clipboard.writeText(uid); this.snack.open('uid copiato', undefined, { duration: 2000 }); }
    catch { this.snack.open('Copia non riuscita', undefined, { duration: 2000 }); }
  }
}
